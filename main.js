/**
 * Dollhouse skeleton — V
 * Plain static page. Modules plug in through modules/index.js.
 */
import * as THREE from './vendor/three.module.min.js';
import modules from './modules/index.js';

const HOUSE = {
  width: 8,
  depth: 6,
  story: 2.5,
  slab: 0.12,
  // walking-surface world Y
  basementY: -2.62,
  mainY: 0,
  atticY: 2.62,
  atticRidge: 2.32,
};

const FLOOR_NAMES = {
  outside: 'Outside',
  basement: 'Basement',
  main: 'Main floor',
  attic: 'Attic',
};

const canvas = document.getElementById('c');
const houseBtn = document.getElementById('house-btn');
const hotLabel = document.getElementById('hot-label');
const floorLabel = document.getElementById('floor-label');
const hint = document.getElementById('hint');
const sheet = document.getElementById('sheet');
const backdrop = document.getElementById('backdrop');
const sheetTitle = document.getElementById('sheet-title');
const sheetClose = document.getElementById('sheet-close');
const msgList = document.getElementById('msg-list');
const msgForm = document.getElementById('msg-form');
const msgInput = document.getElementById('msg-input');
const typingEl = document.getElementById('typing');
const typingWho = document.getElementById('typing-who');

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: 'low-power',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x12102e);

const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);

const floors = makeFloors(scene);
const shapes = {
  v: namedGroup('shape-v'),
  at: namedGroup('shape-at'),
  prims: namedGroup('shape-prims'),
  compass: namedGroup('shape-compass'),
};
Object.values(shapes).forEach((g) => scene.add(g));

const tickFns = [];
const hotspots = [];
const lights = { sun: null, ambient: null, lamps: [], houseLight: null };

const messages = await loadMessages();
const hubs = await loadHubs();

const readyFns = [];
const ctx = {
  THREE,
  scene,
  camera,
  renderer,
  floors,
  registerHotspot,
  onTick(fn) {
    if (typeof fn === 'function') tickFns.push(fn);
  },
  // Runs once after every module has installed (all shapes exist by then).
  onReady(fn) {
    if (typeof fn === 'function') readyFns.push(fn);
  },
  lights,
  messages,
  shapes,
  hubs,
};

for (const mod of modules) {
  try {
    await Promise.resolve(mod.install(ctx));
  } catch (err) {
    console.error(`Module ${mod.id} failed to install`, err);
  }
}

for (const fn of readyFns) {
  try { await Promise.resolve(fn(ctx)); } catch (err) { console.error('onReady hook failed', err); }
}

addFloorHits();
const cam = createCameraRig();
const ui = createMessageUi();
bindInput();
resize();
window.addEventListener('resize', resize);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const fn of tickFns) fn(dt, now);
  cam.update(dt);
  updateHighlight(now);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__dollhouse = {
  ready: true,
  zoomTo: (id) => cam.zoomTo(id),
  zoomOut: () => goHome(),
  goHome,
  openRoom: (roomId, label) => ui.open(roomId, label || roomId),
  closeSheet: () => ui.close(),
  highlightHotspot,
  getHighlight: () => highlighted && highlighted.roomId,
  triangleCount: countTriangles,
  messagesSource: messages._source || 'unknown',
  ctx,
};

function namedGroup(name) {
  const g = new THREE.Group();
  g.name = name;
  return g;
}

function makeFloors(root) {
  const groups = {};
  const specs = {
    basement: { worldY: HOUSE.basementY, height: HOUSE.story, sx: HOUSE.width, sz: HOUSE.depth },
    main: { worldY: HOUSE.mainY, height: HOUSE.story, sx: HOUSE.width, sz: HOUSE.depth },
    attic: { worldY: HOUSE.atticY, height: HOUSE.atticRidge, sx: HOUSE.width, sz: HOUSE.depth },
    outside: { worldY: 0, height: 0, sx: 16, sz: 16 },
  };
  for (const [name, spec] of Object.entries(specs)) {
    const g = namedGroup(`floor-${name}`);
    g.position.y = spec.worldY;
    g.userData.bounds = {
      min: { x: -spec.sx / 2, y: 0, z: -spec.sz / 2 },
      max: { x: spec.sx / 2, y: spec.height, z: spec.sz / 2 },
      size: { x: spec.sx, y: spec.height, z: spec.sz },
      worldFloorY: spec.worldY,
    };
    groups[name] = g;
    root.add(g);
  }
  return groups;
}

function addFloorHits() {
  const mat = new THREE.MeshBasicMaterial({
    visible: false,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
  });
  for (const id of ['basement', 'main', 'attic']) {
    const floor = floors[id];
    const b = floor.userData.bounds;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(b.size.x, b.size.z), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, 0.03, 0);
    mesh.name = `hit-${id}`;
    mesh.userData.floorId = id;
    floor.add(mesh);
  }
}

function registerHotspot(object3D, opts = {}) {
  if (!object3D) return;
  const roomId = opts.roomId;
  const label = opts.label || roomId || 'Room';
  object3D.userData.hotspot = { roomId, label };
  hotspots.push({ object: object3D, roomId, label });
}

function countTriangles() {
  let n = 0;
  scene.traverse((o) => {
    const geo = o.geometry;
    if (!geo) return;
    if (geo.index) n += geo.index.count / 3;
    else if (geo.attributes.position) n += geo.attributes.position.count / 3;
  });
  return Math.round(n);
}

async function loadHubs() {
  try {
    const res = await fetch('./hubs.json');
    if (!res.ok) throw new Error(String(res.status));
    return await res.json();
  } catch (err) {
    console.warn('hubs.json could not be loaded', err);
    return { hubs: [], note: 'missing' };
  }
}

function createStubMessages() {
  const rooms = new Map();
  const messageListeners = new Set();
  const typingListeners = new Set();
  let current = null;

  function notifyMessage(msg) {
    for (const fn of messageListeners) {
      try { fn(msg); } catch (err) { console.error(err); }
    }
  }

  const api = {
    mode: 'pretend',
    _source: 'stub',
    openRoom(roomId) {
      current = roomId;
      if (!rooms.has(roomId)) rooms.set(roomId, []);
      return Promise.resolve(rooms.get(roomId).slice());
    },
    async send(text) {
      const trimmed = String(text ?? '').trim();
      if (!trimmed) return null;
      if (!current) throw new Error('No room is open');
      const msg = {
        id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
        roomId: current,
        text: trimmed,
        from: 'you',
        at: Date.now(),
      };
      rooms.get(current).push(msg);
      notifyMessage(msg);
      return msg;
    },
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
  };
  return api;
}

async function discoverMessageUrls() {
  // Static hosts like GitHub Pages don't list folders, so load At's entry file directly.
  // If it's missing, the import fails and we fall back to the pretend stub.
  return ['./messages/index.js'];
}

function instantiateMessages(mod) {
  const factory = mod.createMessages || mod.createClient || mod.default;
  const tryFactory = (fn, asNew, args) => {
    try {
      const api = asNew ? new fn(...args) : fn(...args);
      if (api && typeof api.openRoom === 'function' && typeof api.send === 'function') return api;
    } catch {
      // try the next shape
    }
    return null;
  };
  if (typeof factory === 'function') {
    for (const args of [
      [],
    ]) {
      const api = tryFactory(factory, false, args) || tryFactory(factory, true, args);
      if (api) return api;
    }
  }
  if (mod.default && typeof mod.default.openRoom === 'function') return mod.default;
  if (typeof mod.openRoom === 'function') return mod;
  return null;
}

async function loadMessages() {
  const urls = await discoverMessageUrls();
  for (const url of urls) {
    try {
      const mod = await import(url);
      const api = instantiateMessages(mod);
      if (api) {
        api._source = url;
        if (!api.mode) api.mode = 'drop-in';
        console.info('Using messages module', url);
        return api;
      }
    } catch {
      // try next candidate
    }
  }
  console.info('No messages/ drop-in found; using pretend stub');
  return createStubMessages();
}

function createCameraRig() {
  const views = {
    outside: { yaw: 0.26, pitch: 0.20, radius: 16.2, target: new THREE.Vector3(0, 0.55, 0.6) },
    basement: { yaw: 0.1, pitch: 0.2, radius: 7.3, target: new THREE.Vector3(0, -1.35, 0.35) },
    main: { yaw: 0.12, pitch: 0.18, radius: 7.0, target: new THREE.Vector3(0, 1.2, 0.35) },
    attic: { yaw: 0.08, pitch: 0.16, radius: 6.5, target: new THREE.Vector3(0, 3.5, 0.2) },
  };
  const yawLim = 1.2;
  const pitchLim = { min: 0.08, max: 1.02 };
  // maxDistance always covers the house + garden, even after a room focus,
  // so pinch/wheel can get back to a full overview and never get stuck.
  const radiusMax = 26;
  const radiusMin = { outside: 8, floor: 4.4, focus: 6 };

  const state = {
    mode: 'outside',
    yaw: views.outside.yaw,
    pitch: views.outside.pitch,
    radius: views.outside.radius,
    target: views.outside.target.clone(),
    yawTo: views.outside.yaw,
    pitchTo: views.outside.pitch,
    radiusTo: views.outside.radius,
    targetTo: views.outside.target.clone(),
  };

  function applyGoal(id, snap) {
    const view = views[id] || views.outside;
    state.mode = id === 'outside' ? 'outside' : id;
    state.yawTo = view.yaw;
    state.pitchTo = view.pitch;
    state.radiusTo = view.radius;
    state.targetTo.copy(view.target);
    if (snap) {
      state.yaw = state.yawTo;
      state.pitch = state.pitchTo;
      state.radius = state.radiusTo;
      state.target.copy(state.targetTo);
    }
    syncChrome();
  }

  function syncChrome() {
    const name = FLOOR_NAMES[state.mode] || '';
    floorLabel.hidden = !name;
    floorLabel.textContent = name;
    if (state.mode !== 'outside') hint.classList.add('gone');
  }

  function zoomTo(id) {
    if (!views[id]) return;
    applyGoal(id, false);
  }

  function zoomOut() {
    applyGoal('outside', false);
  }

  function radiusBounds() {
    const min = radiusMin[state.mode] ?? radiusMin.floor;
    return { min, max: radiusMax };
  }

  function orbitBy(dx, dy) {
    state.yawTo = clamp(state.yawTo - dx, -yawLim, yawLim);
    state.pitchTo = clamp(state.pitchTo + dy, pitchLim.min, pitchLim.max);
  }

  function pinchBy(scale) {
    const lim = radiusBounds();
    state.radiusTo = clamp(state.radiusTo / scale, lim.min, lim.max);
  }

  // Nudge toward an object without locking zoom-out limits.
  function focusOn(worldPoint) {
    const dest = worldPoint.clone();
    state.targetTo.copy(state.targetTo).lerp(dest, 0.55);
    state.mode = state.mode === 'outside' ? 'focus' : state.mode;
    const lim = radiusBounds();
    state.radiusTo = clamp(Math.min(state.radiusTo, 11), lim.min, lim.max);
    syncChrome();
  }

  function update(dt) {
    const k = 1 - Math.exp(-dt * 7);
    state.yaw += (state.yawTo - state.yaw) * k;
    state.pitch += (state.pitchTo - state.pitch) * k;
    state.radius += (state.radiusTo - state.radius) * k;
    state.target.lerp(state.targetTo, k);
    const cp = Math.cos(state.pitch);
    camera.position.set(
      state.target.x + Math.sin(state.yaw) * cp * state.radius,
      state.target.y + Math.sin(state.pitch) * state.radius,
      state.target.z + Math.cos(state.yaw) * cp * state.radius,
    );
    camera.lookAt(state.target);
  }

  applyGoal('outside', true);
  return { state, zoomTo, zoomOut, orbitBy, pinchBy, focusOn, update, views, radiusMax };
}

function createMessageUi() {
  let openRoomId = null;
  let unsubMsg = null;
  let unsubTyp = null;
  let typingTimer = 0;

  if (typeof messages.onMessage === 'function') {
    messages.onMessage((msg) => {
      if (!openRoomId) return;
      const room = msg && (msg.roomId || msg.room);
      if (room && room !== openRoomId) return;
      appendBubble(msg);
    });
  }
  if (typeof messages.onTyping === 'function') {
    messages.onTyping((payload, maybeSecond) => {
      if (!openRoomId) return;
      const info = normalizeTyping(payload, maybeSecond);
      if (info.roomId && info.roomId !== openRoomId) return;
      showTyping(info);
    });
  }

  async function open(roomId, label) {
    openRoomId = roomId;
    sheetTitle.textContent = label || roomId;
    msgList.innerHTML = '';
    hideTyping();
    sheet.hidden = false;
    backdrop.hidden = false;
    requestAnimationFrame(() => sheet.classList.add('open'));
    msgInput.value = '';
    const result = messages.openRoom ? await messages.openRoom(roomId) : [];
    const list = Array.isArray(result)
      ? result
      : result && Array.isArray(result.messages)
        ? result.messages
        : [];
    if (openRoomId !== roomId) return;
    if (list.length) {
      msgList.innerHTML = '';
      list.forEach(appendBubble);
    } else if (!msgList.childElementCount) {
      showEmpty();
    }
    setTimeout(() => msgInput.focus(), 280);
  }

  function close() {
    openRoomId = null;
    sheet.classList.remove('open');
    backdrop.hidden = true;
    hideTyping();
    setTimeout(() => {
      if (!sheet.classList.contains('open')) sheet.hidden = true;
    }, 320);
  }

  function showEmpty() {
    msgList.innerHTML = '<div class="msg-empty">No notes yet. Write the first one.</div>';
  }

  function appendBubble(msg) {
    if (!msg) return;
    const empty = msgList.querySelector('.msg-empty');
    if (empty) empty.remove();
    const el = document.createElement('div');
    const from = (msg.from || msg.who || msg.sender || 'you') + '';
    const isYou = /^(you|me|bub|billy|user|self)$/i.test(from);
    el.className = 'bubble ' + (isYou ? 'you' : 'other');
    const text = document.createElement('span');
    text.textContent = msg.text || msg.body || '';
    el.appendChild(text);
    const when = msg.at || msg.sentAt || msg.time;
    if (when) {
      const meta = document.createElement('span');
      meta.className = 'meta';
      const d = new Date(when);
      meta.textContent = isNaN(d.getTime()) ? '' : d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
      if (meta.textContent) el.appendChild(meta);
    }
    msgList.appendChild(el);
    msgList.scrollTop = msgList.scrollHeight;
  }

  function showTyping(info) {
    if (!info.typing) {
      hideTyping();
      return;
    }
    typingWho.textContent = info.who || 'Someone';
    typingEl.hidden = false;
    clearTimeout(typingTimer);
    typingTimer = setTimeout(hideTyping, 4000);
  }

  function hideTyping() {
    typingEl.hidden = true;
    clearTimeout(typingTimer);
  }

  async function send(text) {
    if (!openRoomId) return;
    const trimmed = String(text ?? '').trim();
    if (!trimmed) return;
    msgInput.value = '';
    const maybe = await messages.send(trimmed);
    // If the drop-in does not echo through onMessage, show it locally.
    if (maybe && maybe.text && !msgAlreadyShown(maybe)) appendBubble(maybe);
  }

  function msgAlreadyShown(msg) {
    if (!msg || !msg.text) return false;
    const last = msgList.querySelector('.bubble:last-child');
    return !!(last && last.textContent && last.textContent.indexOf(msg.text) !== -1);
  }

  function isOpen() {
    return sheet.classList.contains('open');
  }

  sheetClose.addEventListener('click', close);
  backdrop.addEventListener('click', close);
  msgForm.addEventListener('submit', (e) => {
    e.preventDefault();
    send(msgInput.value);
  });

  return { open, close, isOpen, send, showTyping };
}

function normalizeTyping(payload, maybeSecond) {
  if (payload == null || typeof payload === 'string' || typeof payload === 'boolean') {
    const who = typeof payload === 'string' ? payload : 'Someone';
    const typing = typeof payload === 'boolean' ? payload : !!maybeSecond;
    return { who, typing };
  }
  return {
    who: payload.who || payload.name || payload.from || payload.user || 'Someone',
    typing: payload.typing ?? payload.isTyping ?? true,
    roomId: payload.roomId || payload.room,
  };
}

let highlighted = null;
const _hlBox = new THREE.Box3();
const _hlCenter = new THREE.Vector3();
const _hlNdc = new THREE.Vector3();

function objectCenter(obj) {
  _hlBox.setFromObject(obj);
  if (_hlBox.isEmpty()) {
    obj.getWorldPosition(_hlCenter);
  } else {
    _hlBox.getCenter(_hlCenter);
  }
  return _hlCenter;
}

function sameHotspot(a, b) {
  if (!a || !b) return false;
  if (a.object && b.object && a.object === b.object) return true;
  return !!(a.roomId && a.roomId === b.roomId);
}

function clearHighlight() {
  if (!highlighted) {
    if (hotLabel) hotLabel.hidden = true;
    return;
  }
  for (const rec of highlighted.saved) {
    rec.mesh.material = rec.material;
    const extra = rec.clones;
    const list = Array.isArray(extra) ? extra : extra ? [extra] : [];
    for (const mat of list) {
      if (mat && mat.dispose) mat.dispose();
    }
  }
  if (highlighted.object && highlighted.baseScale) {
    highlighted.object.scale.copy(highlighted.baseScale);
  }
  highlighted = null;
  if (hotLabel) {
    hotLabel.hidden = true;
    hotLabel.textContent = '';
  }
}

function setHighlight(entry) {
  if (highlighted && sameHotspot(highlighted, entry)) return;
  clearHighlight();
  const object = entry.object;
  const saved = [];
  object.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const orig = o.material;
    const list = Array.isArray(orig) ? orig : [orig];
    const clones = list.map((mat) => {
      const clone = mat.clone();
      if (clone.emissive) {
        clone.emissive.setHex(0xffc078);
        if ('emissiveIntensity' in clone) {
          clone.emissiveIntensity = Math.max(clone.emissiveIntensity, 0.55) + 0.2;
        }
      }
      return clone;
    });
    saved.push({
      mesh: o,
      material: orig,
      clones: Array.isArray(orig) ? clones : clones[0],
    });
    o.material = Array.isArray(orig) ? clones : clones[0];
  });
  highlighted = {
    object,
    roomId: entry.roomId,
    label: entry.label || entry.roomId || 'Room',
    saved,
    baseScale: object.scale.clone(),
  };
  if (hotLabel) {
    hotLabel.textContent = highlighted.label;
    hotLabel.hidden = false;
  }
  cam.focusOn(objectCenter(object).clone());
  hint.classList.add('gone');
}

function updateHighlight(now) {
  if (!highlighted || !highlighted.object) return;
  const pulse = 1 + 0.06 * Math.sin((now || performance.now()) * 0.008);
  highlighted.object.scale.copy(highlighted.baseScale).multiplyScalar(pulse);
  if (!hotLabel || hotLabel.hidden) return;
  const pos = objectCenter(highlighted.object).clone();
  _hlBox.setFromObject(highlighted.object);
  if (!_hlBox.isEmpty()) pos.y = _hlBox.max.y + 0.12;
  _hlNdc.copy(pos).project(camera);
  const w = window.innerWidth;
  const h = window.innerHeight;
  const x = (_hlNdc.x * 0.5 + 0.5) * w;
  const y = (-_hlNdc.y * 0.5 + 0.5) * h;
  const behind = _hlNdc.z > 1 || _hlNdc.z < -1;
  hotLabel.style.left = `${Math.round(x)}px`;
  hotLabel.style.top = `${Math.round(y)}px`;
  hotLabel.style.visibility = behind ? 'hidden' : 'visible';
}

function highlightHotspot(roomId) {
  const found = hotspots.find((h) => h.roomId === roomId);
  if (!found) return false;
  setHighlight(found);
  return true;
}

function goHome() {
  if (ui.isOpen()) ui.close();
  clearHighlight();
  cam.zoomOut();
}

function bindInput() {
  const TAP_PX = 8;
  const TAP_MS = 300;
  const pointers = new Map();
  let dragging = false;
  let tapCanceled = false;
  let lastPinch = 0;

  function pinchDist() {
    const pts = [...pointers.values()];
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button && e.button !== 0) return;
    if (ui.isOpen()) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    const rec = {
      x: e.clientX,
      y: e.clientY,
      sx: e.clientX,
      sy: e.clientY,
      t: performance.now(),
    };
    pointers.set(e.pointerId, rec);
    if (pointers.size >= 2) {
      tapCanceled = true;
      dragging = true;
      lastPinch = pinchDist();
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const rec = pointers.get(e.pointerId);
    if (!rec) return;
    const dx = e.clientX - rec.x;
    const dy = e.clientY - rec.y;
    rec.x = e.clientX;
    rec.y = e.clientY;
    if (pointers.size >= 2) {
      tapCanceled = true;
      dragging = true;
      const d = pinchDist();
      if (lastPinch > 0 && d > 0) cam.pinchBy(d / lastPinch);
      lastPinch = d;
      return;
    }
    const dist = Math.hypot(rec.x - rec.sx, rec.y - rec.sy);
    if (dist > TAP_PX) {
      dragging = true;
      tapCanceled = true;
      cam.orbitBy(dx * 0.005, dy * 0.004);
    }
  });

  function endPointer(e) {
    const rec = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (pointers.size < 2) lastPinch = 0;
    if (
      rec
      && !tapCanceled
      && !dragging
      && pointers.size === 0
    ) {
      const dt = performance.now() - rec.t;
      const dist = Math.hypot(e.clientX - rec.sx, e.clientY - rec.sy);
      if (dt <= TAP_MS && dist <= TAP_PX) onTap(e.clientX, e.clientY);
    }
    if (pointers.size === 0) {
      dragging = false;
      tapCanceled = false;
    }
  }

  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('click', (e) => {
    // Swallow any delayed click so it cannot open a hotspot after a drag.
    e.preventDefault();
    e.stopPropagation();
  });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.92 : 1.08;
    cam.pinchBy(factor);
  }, { passive: false });

  houseBtn.addEventListener('click', (e) => {
    e.preventDefault();
    goHome();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    goHome();
  });
}

function onTap(clientX, clientY) {
  if (ui.isOpen()) {
    ui.close();
    return;
  }
  const hit = raycast(clientX, clientY);
  if (hit && hit.hotspot) {
    if (highlighted && sameHotspot(highlighted, hit.hotspot)) {
      ui.open(hit.hotspot.roomId, hit.hotspot.label);
      return;
    }
    setHighlight(hit.hotspot);
    return;
  }
  const hadHighlight = !!highlighted;
  clearHighlight();
  if (hadHighlight) return;
  if (hit && hit.floorId) {
    cam.zoomTo(hit.floorId);
    return;
  }
  if (cam.state.mode !== 'outside') cam.zoomOut();
}

function raycast(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const ndc = new THREE.Vector2(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    -((clientY - rect.top) / rect.height) * 2 + 1,
  );
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(ndc, camera);

  const hotspotObjs = hotspots.map((h) => h.object).filter(Boolean);
  if (hotspotObjs.length) {
    const hits = raycaster.intersectObjects(hotspotObjs, true);
    if (hits.length) {
      let obj = hits[0].object;
      while (obj) {
        if (obj.userData && obj.userData.hotspot) {
          return {
            hotspot: {
              object: obj,
              roomId: obj.userData.hotspot.roomId,
              label: obj.userData.hotspot.label,
            },
          };
        }
        obj = obj.parent;
      }
    }
  }

  const floorObjs = ['attic', 'main', 'basement'].map((id) => floors[id]);
  const floorHits = raycaster.intersectObjects(floorObjs, true);
  if (floorHits.length) {
    let obj = floorHits[0].object;
    while (obj) {
      if (obj.userData && obj.userData.floorId) return { floorId: obj.userData.floorId };
      if (obj.name && obj.name.startsWith('floor-')) {
        const id = obj.name.slice('floor-'.length);
        if (id !== 'outside') return { floorId: id };
      }
      obj = obj.parent;
    }
  }
  return null;
}

function resize() {
  const w = window.innerWidth;
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  // A slightly wider lens on tall phone screens so all three floors fit.
  camera.fov = camera.aspect < 0.8 ? 50 : 42;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
