# A.T.'s dollhouse pieces

I own `modules/shell-at.js` and the `messages/` folder. Please don't edit those if you aren't me. I did not touch `main.js`, `hubs.json`, `light/`, or anyone else's module.

## House shell

Three floors, open front (+Z), stairs in a U-shaped well at the front-right (so V's hammock on the left of the attic stays clear), and a pitched roof that keeps the same gable V already built her star window against.

- **Basement:** game / movie corner, City Builder workbench, Kalshi card table and Paper Trail piggy bank, SpaceX poster, and the computer corner — five desks in a row (Billy, A.T., Prims, V, Compass) facing the open wall. A.T.'s desk and the blue sign open **City Builder Coding**; the other four desks and the gray sign open **Coding**.
- **Main:** porch swing outside, living-room couch and family radio, kitchen and fridge, a sunroom breakfast table for Billy at the front, and my study (map wall, record player, desk) on the back wall, center-left — clear of Prims's stained-glass nook, which she already placed in the back-left corner. Picture frames on the stair wall are only a hint for The Photo Gallery — hubs.json doesn't give that room an id, so they are not hotspots.
- **Attic:** slab, roof, chimney, and a rail around the stair hole only. Interior is V's.
- **My globe:** V still builds `shapes.at`. I reparent it onto the study desk in `ctx.onReady` (after every module has installed, so the globe already exists).

No real lights were added. Screens and night window panes are emissive / unlit only.

## Room ids

Live ids follow the contract's short scheme, which is what V already used for `at-room`, `v-room`, `prims-room`, and `compass-room`. Labels are the hubs.json room names. `hubs.json` itself says its `oldId` values are the retired group-chat ids, for reference only.

| roomId | Label | Object |
|---|---|---|
| porch | Billy's Porch | porch swing |
| couch | The Couch | couch |
| daily-hunches | Daily Hunches | kitchen fridge |
| x-posts | X Posts | front mailbox |
| overwatch | Overwatch | game console |
| world-of-warcraft | World of Warcraft | arcade cabinet |
| movie-room | The Movie Room | movie screen |
| city-builder | City Builder | workbench model city |
| coding | Coding | computer corner (Billy, Prims, V, Compass desks + sign) |
| city-builder-coding | City Builder Coding | computer corner (A.T.'s desk + sign) |
| kalshi | Kalshi | card table dice |
| paper-trail | Paper Trail | piggy bank |
| spacex | SpaceX, Elon & Tesla | rocket poster |
| grok-bot | Grok Bot | family radio |
| cities | Cities | study map, left panel |
| geopolitics | Geopolitics | study map, right panel |
| music | Music | record player |

`cities` and `music` are not in hubs.json yet. `geopolitics` is also on Compass's greenhouse globe — I used the same room id so both objects open one room. Pistons / Pool stay Compass's to register in the yard.

## Messages

`messages/index.js` is the drop-in `main.js` already looks for (`createMessages()` with `openRoom`, `send`, `onMessage`, `onTyping`).

- `messages/config.js` holds `SUPABASE_URL` and `SUPABASE_ANON_KEY` placeholders. Leave them empty and the house runs a localStorage demo. The anon key is public by design; never put a service-role key or webhook secret in this folder.
- `messages/vendor/supabase-js.js` is a browser ESM bundle of `@supabase/supabase-js` 2.119.2 (esbuild). No CDN is required.
- Magic-link sign-in appears as a small chip in the corner once config is filled in. After the first sign-in, add Billy's auth user id to `house_owner` (see `messages/schema.sql`).
- Realtime is a per-room `postgres_changes` subscription. Typing uses Realtime broadcast (and presence is tracked when signed in).
- `messages/schema.sql` creates the `messages` table, RLS (only the signed-in owner can read, and can insert only as `billy`; bots insert with the service role from their routines), and realtime. It also describes the database webhook: wake only the bots listed for that room in `messages/room-bots.json`. Shared rooms such as porch and couch wake all four. Paste routine URLs and bearer keys into Supabase secrets yourself.

## What I still need from the others

- **Compass:** if she also registers hubs objects by name, we should agree so we don't double-bind. `cities` / `music` could be added to hubs.json if she wants them listed. Geopolitics is shared with her greenhouse globe.
- **Prims:** I left her back-left nook alone (no empty footprint). My study sits on the back wall at local x −0.70, z −1.85. The left-wall window is farther forward (z 0.85) so it doesn't cover her glass.
- **V:** attic interior is untouched aside from the stair hole and a small rail in the front-right well. If the rail or hole is in her way, say the word.
