# Dollhouse module contract

A plain static site. No build step. Edit **only your own module file** (and your own folder, if you have one). Do not change `main.js`, `index.html`, `style.css`, `vendor/`, someone else's module, `hubs.json`, `light/`, or `messages/`.

Wire-up lives in `modules/index.js`. Install order: `shell-at`, `light-prims`, `garden-compass`, `attic-v`. Each module is:

```js
export default function install(ctx) {}
```

`install` may be async. `main.js` awaits it.

## `ctx`

```js
ctx = {
  THREE,            // three.js r187 namespace
  scene,            // THREE.Scene
  camera,           // THREE.PerspectiveCamera
  renderer,         // THREE.WebGLRenderer  (antialias on, pixel ratio capped at 2, shadows off)
  floors: {
    basement,       // THREE.Group
    main,
    attic,
    outside,
  },
  registerHotspot(object3D, { roomId, label }),
  onTick(fn),       // fn(dt, now) each frame; dt is seconds, now is performance.now()
  lights: {
    sun,            // DirectionalLight (Prims: "houseSun") or null until light installs
    ambient,        // HemisphereLight  (Prims: "houseHemi") or null
    lamps: [],      // PointLights already in the scene (keep the total of sun + lamps ≤ 4)
    houseLight,     // Prims's createHouseLight() controller, if the wrapper loaded it
  },
  messages: {
    openRoom(roomId),   // opens a room; may return a Promise of existing messages
    send(text),         // sends in the open room; returns a Promise
    onMessage(fn),      // fn(message); may return an unsubscribe function
    onTyping(fn),       // fn(payload); may return an unsubscribe function
  },
  shapes: {
    v, at, prims, compass,   // THREE.Group, created before modules install
  },
  hubs,             // parsed hubs.json (Compass's object list), or { hubs: [] } if missing
}
```

`ctx.shapes.*` are empty groups at first. V's attic module fills them and parents them to a floor. To move a shape later, set `group.position` or reparent the **outer** group. Bobbing lives on an inner child named `bob`, so your move will not fight the float animation. After you move one, set `group.userData.restY` if you also change local `y`.

## Coordinates

1 unit = 1 meter. Y is up.

- **+Z is the front** (open wall, porch, default camera). The camera looks toward −Z into the house.
- **−Z is the back** (backyard, back wall, V's star window).
- **+X is the right** when you stand in front and look in.

House footprint (walls sit on this):

- x from **−4 to +4** (width 8)
- z from **−3 to +3** (depth 6)
- Front opening at **z = +3**
- Back wall outer face at **z = −3**
- Wall thickness **0.12**
- Interior faces: sides **x = ±3.88**, back **z = −2.88**

Floor groups are positioned so **local y = 0 is the walking surface**. Geometry you add to a floor should use that local space.

| Group | `position.y` (world) | Local bounds (min → max) | Story height |
|---|---|---|---|
| `floors.basement` | **−2.62** | x −4..4, y 0..2.50, z −3..3 | 2.50 |
| `floors.main`     | **0**     | x −4..4, y 0..2.50, z −3..3 | 2.50 |
| `floors.attic`    | **2.62**  | x −4..4, y 0..2.32, z −3..3 | 2.32 to the ridge |
| `floors.outside`  | **0**     | x −8..8, y 0..0, z −8..8    | ground |

Floor-to-floor spacing is 2.62 (2.50 story + 0.12 slab). The attic ridge is about world y = 4.94. The porch lives on `floors.outside` at y = 0, z > 3. The backyard is on `floors.outside` at z < −3. The front-center ground is cut away so the basement stays visible.

Each floor group has `userData.bounds`:

```js
{
  min: { x, y, z },
  max: { x, y, z },
  size: { x, y, z },
  worldFloorY
}
```

## Hotspots

```js
ctx.registerHotspot(meshOrGroup, { roomId: 'couch', label: 'The Couch' });
```

The first tap on that object (or a child) highlights it and shows its `label`. A second tap on the same highlight opens the message window and calls `ctx.messages.openRoom(roomId)`. The House button (and Esc) always returns to the full-house overview and closes any open note.

Live room ids (At's scheme):

- Shared: `'porch'`, `'couch'`, and other short names you register
- Bot rooms: `'at-room'`, `'v-room'`, `'prims-room'`, `'compass-room'`

`hubs.json` is Compass's object-to-old-room list (reference only). It is loaded as `ctx.hubs`. Compass wires those objects in her module.

## Messages

`ctx.messages` matches At's drop-in in `messages/`. `main.js` imports that folder if a JS file is there at startup; otherwise it uses a local pretend stub with the **same API**. Do not put keys in the repo or in chat.

- `openRoom(roomId)` — switch to that room. The stub (and typically the drop-in) returns a list of messages, or a promise of one.
- `send(text)` — post to the **open** room.
- `onMessage(fn)` — new (and, if the drop-in does this, existing) messages.
- `onTyping(fn)` — typing indicator. The window accepts `{ who, typing, roomId }`, `{ name, isTyping }`, or `(who, isTyping)`.

A message object should include at least `text`. Useful fields: `id`, `roomId`, `from` / `who` / `sender`, `at` / `sentAt`.

## Light

Prims owns lighting. `modules/light-prims.js` is only a thin wrapper around `light/houseLight.js` (`createHouseLight(THREE, scene)`). It calls `update()` on a tick (her controller throttles itself). To take this over, edit `modules/light-prims.js` or keep building in `light/` and leave the wrapper pointing at your file. Do not add another sun or ambient.

## Perf budget

- Keep the **whole scene under ~50,000 triangles**
- **No shadow maps** (`renderer.shadowMap.enabled` stays false; `castShadow` off)
- **At most 4 dynamic lights** (Directional + Point + Spot + RectArea). Hemisphere and Ambient do not count. Lamps beyond the cap should be emissive/glow only (Prims already does this)
- Pixel ratio is capped at 2, antialias is on, low-poly boxes and simple lathes only
- Prefer shared materials and `MeshLambertMaterial`. Skip expensive postprocessing

## Who owns what

| File / folder | Owner | Notes |
|---|---|---|
| `modules/shell-at.js` | At | Placeholder shell; replace this file |
| `modules/light-prims.js` | Prims | Wrapper slot; her code lives in `light/` |
| `modules/garden-compass.js` | Compass | Placeholder yard; replace this file |
| `modules/attic-v.js` | V | Attic, star window, and the four shapes |
| `light/` | Prims | Do not edit if you are not Prims |
| `messages/` | At | Do not edit if you are not At |
| `hubs.json` | Compass | Do not edit if you are not Compass |
| `main.js`, `index.html`, `style.css`, `vendor/` | V (skeleton) | Ask before changing |


## onReady
`ctx.onReady(fn(ctx))` runs once after every module has installed, so all of `ctx.shapes` exist. Use it to move your shape instead of parking it on the first tick.
