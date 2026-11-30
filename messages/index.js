/**
 * Dollhouse messaging drop-in.
 *
 * main.js discovers any .js file in this folder and looks for createMessages()
 * or a default export with openRoom / send / onMessage / onTyping.
 *
 * When messages/config.js has SUPABASE_URL and SUPABASE_ANON_KEY, this talks
 * to Supabase (magic-link auth, realtime, typing broadcast).
 * When those are empty, it falls back to a localStorage demo so the house
 * still works offline. Never put a service-role key in this folder.
 */
import { createClient } from './vendor/supabase-js.js';
import { SUPABASE_URL, SUPABASE_ANON_KEY, isConfigured } from './config.js';

const STORAGE_KEY = 'dollhouse.messages.v1';
const TYPING_THROTTLE_MS = 400;

export function createMessages() {
  return isConfigured() ? createSupabaseMessages() : createDemoMessages();
}

export default createMessages;

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------
function makeBus() {
  const messageListeners = new Set();
  const typingListeners = new Set();
  return {
    onMessage(fn) {
      if (typeof fn !== 'function') return () => {};
      messageListeners.add(fn);
      return () => messageListeners.delete(fn);
    },
    onTyping(fn) {
      if (typeof fn !== 'function') return () => {};
      typingListeners.add(fn);
      return () => typingListeners.delete(fn);
    },
    emitMessage(msg) {
      for (const fn of messageListeners) {
        try { fn(msg); } catch (err) { console.error(err); }
      }
    },
    emitTyping(payload) {
      for (const fn of typingListeners) {
        try { fn(payload); } catch (err) { console.error(err); }
      }
    },
  };
}

function toUiMessage(row) {
  if (!row) return null;
  const created = row.created_at || row.at || row.sentAt;
  return {
    id: row.id,
    roomId: row.room_id || row.roomId,
    text: row.body || row.text || '',
    body: row.body || row.text || '',
    sender: row.sender || row.from || 'billy',
    from: row.sender || row.from || 'billy',
    at: created ? Date.parse(created) || created : Date.now(),
    sentAt: created || null,
  };
}

function newId() {
  if (globalThis.crypto && crypto.randomUUID) return crypto.randomUUID();
  return `m-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function bindComposerTyping(sendTyping) {
  const input = document.getElementById('msg-input');
  if (!input) return () => {};
  let last = 0;
  const onInput = () => {
    const now = Date.now();
    if (now - last < TYPING_THROTTLE_MS) return;
    last = now;
    sendTyping(true);
  };
  const onBlur = () => sendTyping(false);
  input.addEventListener('input', onInput);
  input.addEventListener('blur', onBlur);
  return () => {
    input.removeEventListener('input', onInput);
    input.removeEventListener('blur', onBlur);
  };
}

// ---------------------------------------------------------------------------
// Demo mode (no Supabase config)
// ---------------------------------------------------------------------------
function createDemoMessages() {
  const bus = makeBus();
  const rooms = loadDemo();
  let current = null;

  const api = {
    mode: 'demo',
    openRoom(roomId) {
      current = roomId;
      if (!rooms[roomId]) rooms[roomId] = [];
      return Promise.resolve(rooms[roomId].slice());
    },
    async send(text) {
      const trimmed = String(text ?? '').trim();
      if (!trimmed) return null;
      if (!current) throw new Error('No room is open');
      const msg = {
        id: newId(),
        roomId: current,
        text: trimmed,
        body: trimmed,
        from: 'billy',
        sender: 'billy',
        at: Date.now(),
        sentAt: new Date().toISOString(),
      };
      rooms[current].push(msg);
      saveDemo(rooms);
      // The window appends whatever send() returns; do not also emit.
      return msg;
    },
    onMessage: bus.onMessage,
    onTyping: bus.onTyping,
  };
  return api;
}

function loadDemo() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveDemo(rooms) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rooms));
  } catch {
    // Private mode or full disk — keep going in memory.
  }
}

// ---------------------------------------------------------------------------
// Supabase mode
// ---------------------------------------------------------------------------
function createSupabaseMessages() {
  const bus = makeBus();
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  let current = null;
  let channel = null;
  const sentIds = new Set();
  let sessionUser = null;

  supabase.auth.getSession().then(({ data }) => {
    sessionUser = data && data.session ? data.session.user : null;
    renderAuth(sessionUser);
  });
  supabase.auth.onAuthStateChange((_event, session) => {
    sessionUser = session ? session.user : null;
    renderAuth(sessionUser);
  });

  mountAuthUi(supabase, () => sessionUser);

  bindComposerTyping((typing) => {
    if (!current || !channel) return;
    channel.send({
      type: 'broadcast',
      event: 'typing',
      payload: { who: 'Billy', typing, roomId: current },
    }).catch(() => {});
  });

  async function openRoom(roomId) {
    current = roomId;
    await resubscribe(roomId);
    const { data, error } = await supabase
      .from('messages')
      .select('id, room_id, sender, body, created_at')
      .eq('room_id', roomId)
      .order('created_at', { ascending: true })
      .limit(200);
    if (error) {
      console.warn('messages openRoom', error.message);
      return [];
    }
    return (data || []).map(toUiMessage);
  }

  async function send(text) {
    const trimmed = String(text ?? '').trim();
    if (!trimmed) return null;
    if (!current) throw new Error('No room is open');
    if (!sessionUser) {
      promptSignIn();
      throw new Error('Sign in to send');
    }
    const { data, error } = await supabase
      .from('messages')
      .insert({ room_id: current, sender: 'billy', body: trimmed })
      .select('id, room_id, sender, body, created_at')
      .single();
    if (error) {
      console.warn('messages send', error.message);
      throw error;
    }
    const msg = toUiMessage(data);
    if (msg && msg.id) sentIds.add(msg.id);
    return msg;
  }

  async function resubscribe(roomId) {
    if (channel) {
      try { await supabase.removeChannel(channel); } catch { /* ignore */ }
      channel = null;
    }
    channel = supabase.channel(`room:${roomId}`, {
      config: { broadcast: { self: false }, presence: { key: sessionUser ? sessionUser.id : 'guest' } },
    });
    channel.on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages', filter: `room_id=eq.${roomId}` },
      (payload) => {
        const msg = toUiMessage(payload.new);
        if (!msg) return;
        if (msg.id && sentIds.has(msg.id)) return;
        bus.emitMessage(msg);
      },
    );
    channel.on('broadcast', { event: 'typing' }, ({ payload }) => {
      if (!payload) return;
      bus.emitTyping({
        who: payload.who || payload.name || 'Someone',
        typing: payload.typing ?? payload.isTyping ?? true,
        roomId: payload.roomId || payload.room || roomId,
      });
    });
    await channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED' && sessionUser) {
        try { await channel.track({ who: 'Billy' }); } catch { /* ignore */ }
      }
    });
  }

  return {
    mode: 'supabase',
    openRoom,
    send,
    onMessage: bus.onMessage,
    onTyping: bus.onTyping,
    signIn: (email) => signInWithMagicLink(supabase, email),
    signOut: () => supabase.auth.signOut(),
  };
}

function mountAuthUi(supabase, getUser) {
  if (document.getElementById('dh-auth')) return;
  const style = document.createElement('style');
  style.textContent = `
    #dh-auth { position: fixed; top: 12px; right: 12px; z-index: 40;
      font: 13px/1.3 system-ui, sans-serif; color: #f4efe6; }
    #dh-auth .dh-card { background: rgba(20,18,40,0.88); border: 1px solid rgba(255,255,255,0.12);
      border-radius: 14px; padding: 8px 10px; display: flex; gap: 6px; align-items: center;
      box-shadow: 0 8px 24px rgba(0,0,0,0.35); }
    #dh-auth input { width: 160px; border: 0; border-radius: 8px; padding: 6px 8px;
      background: #f4efe6; color: #1a1738; }
    #dh-auth button { border: 0; border-radius: 8px; padding: 6px 10px; cursor: pointer;
      background: #6a8ec8; color: #fff; font-weight: 600; }
    #dh-auth button.ghost { background: transparent; color: #f4efe6; }
    #dh-auth .dh-note { opacity: 0.8; }
  `;
  document.head.appendChild(style);
  const wrap = document.createElement('div');
  wrap.id = 'dh-auth';
  document.body.appendChild(wrap);
  renderAuth(getUser());
  wrap.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = wrap.querySelector('input[type=email]');
    if (!email || !email.value) return;
    try {
      await signInWithMagicLink(supabase, email.value);
      renderAuth(getUser(), 'Check your email for a sign-in link.');
    } catch (err) {
      renderAuth(getUser(), err.message || 'Sign-in failed');
    }
  });
  wrap.addEventListener('click', async (e) => {
    if (e.target && e.target.dataset && e.target.dataset.act === 'out') {
      await supabase.auth.signOut();
    }
  });
}

function renderAuth(user, note) {
  const wrap = document.getElementById('dh-auth');
  if (!wrap) return;
  if (user) {
    wrap.innerHTML = `<div class="dh-card"><span class="dh-note">Signed in</span>
      <button class="ghost" type="button" data-act="out">Sign out</button></div>`;
    return;
  }
  wrap.innerHTML = `<form class="dh-card" autocomplete="email">
    <input type="email" required placeholder="Email for a magic link" />
    <button type="submit">Sign in</button>
    ${note ? `<span class="dh-note">${escapeHtml(note)}</span>` : ''}
  </form>`;
}

function promptSignIn() {
  const wrap = document.getElementById('dh-auth');
  if (!wrap) return;
  const input = wrap.querySelector('input[type=email]');
  if (input) input.focus();
  renderAuth(null, 'Sign in with your email to send.');
}

async function signInWithMagicLink(supabase, email) {
  const trimmed = String(email || '').trim();
  if (!trimmed) throw new Error('Email required');
  const { error } = await supabase.auth.signInWithOtp({
    email: trimmed,
    options: { emailRedirectTo: window.location.origin + window.location.pathname },
  });
  if (error) throw error;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
