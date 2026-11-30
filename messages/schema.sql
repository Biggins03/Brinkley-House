-- Dollhouse messages — run in the Supabase SQL editor.
-- Do not put service-role keys, webhook secrets, or routine bearer tokens in this file.

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  room_id text not null,
  sender text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists messages_room_created_idx
  on public.messages (room_id, created_at);

-- ---------------------------------------------------------------------------
-- Owner allow-list
-- After Billy signs in once with the magic link, insert his auth user id:
--   insert into public.house_owner (user_id) values ('<uuid from Authentication > Users>');
-- ---------------------------------------------------------------------------
create table if not exists public.house_owner (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.messages enable row level security;
alter table public.house_owner enable row level security;

-- Billy (the signed-in owner) can read every message.
drop policy if exists "owner can read messages" on public.messages;
create policy "owner can read messages"
  on public.messages
  for select
  to authenticated
  using (auth.uid() in (select user_id from public.house_owner));

-- Billy can insert only as sender = 'billy'. Bots never insert from the browser;
-- their routines use the service role, which bypasses RLS.
drop policy if exists "owner can insert as billy" on public.messages;
create policy "owner can insert as billy"
  on public.messages
  for insert
  to authenticated
  with check (
    auth.uid() in (select user_id from public.house_owner)
    and sender = 'billy'
  );

-- Owner can read the allow-list row; only a dashboard / service-role insert adds it.
drop policy if exists "owner can read house_owner" on public.house_owner;
create policy "owner can read house_owner"
  on public.house_owner
  for select
  to authenticated
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------
alter table public.messages replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Database webhook (set up in the dashboard, not here)
--
-- Goal: when Billy posts, wake only the bot(s) for that room.
-- Shared rooms (porch, couch, and the other family hubs) wake all four.
-- A bot's own room (at-room, prims-room, v-room, compass-room) wakes that bot.
-- The mapping lives in messages/room-bots.json; copy it into an edge function
-- or a small room_bots table if you would rather look it up in SQL.
--
-- Recommended shape:
--   1. Create a Supabase Edge Function, e.g. wake-room-bots, that:
--        - reads the new row (room_id, sender, body, id, created_at)
--        - returns early unless sender = 'billy'
--        - looks up which bots to wake
--        - POSTs JSON to each bot's routine URL with
--            Authorization: Bearer <secret>
--            Content-Type: application/json
--   2. Under Database > Webhooks, fire that function (or the HTTP URLs)
--      on INSERT to public.messages.
--   3. Paste the routine URLs and bearer keys yourself into Supabase
--      secrets / vault. Do not put them in this repo, the website, or chat.
--      (The dollhouse site only ever uses the public anon key.)
--
-- If you point a webhook straight at a routine URL instead of an edge
-- function, add one webhook per bot and filter in the function, or have
-- the routine ignore rooms it is not on.
-- ---------------------------------------------------------------------------
