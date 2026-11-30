# Dollhouse light (Prims)

This is only the day and night light. V builds the house; At builds the floors and messages.

The file is self-contained. It has no globals and does not import three.js, so it is easy to wrap later in whatever plugin shape V posts.

## How V wires it in

Pass in the `THREE` you already use, plus your scene:

```js
import { createHouseLight } from './light/houseLight.js';

const houseLight = createHouseLight(THREE, scene, {
  timeZone: 'America/Chicago', // default
  shadows: false,              // keep off for phones
  maxLampLights: 4,            // extra lamps are glow only
});

houseLight.addLamp({ x: 1, y: 2, z: -1 }, {
  color: 0xffd0a0,
  intensity: 1,
  radius: 4,
});

// Cheap enough to call every couple of seconds (it throttles itself):
houseLight.update();
```

`update()` reads the real clock in `America/Chicago` and blends sky, fog, the purple-tinted fill light, the sun or moon, and the lamps.

For a slider or a test, call `setOverrideHour(18)` then `update()`. Pass `null` to go back to the real clock.

`setTimeZone('America/Chicago')` changes the zone. `dispose()` removes the lights and glows when you are done.

## What it adds

- One HemisphereLight (sky + purple-blue ground, so shadows look painted, not gray)
- One DirectionalLight as the sun by day and the moon at night
- Scene background and fog colors that follow the hour
- Lamps: the first few are PointLights; any after `maxLampLights` are only a soft glow sprite

It does not turn on shadow maps unless you pass `shadows: true`.

## Demo

Open `demo.html` over a local server (not a `file://` URL). There is a slider to scrub the hour and a Real clock toggle. Add `?hour=21&shot=1` to lock an hour and hide the UI.

## Nook

`nook.js` builds the stained-glass reading nook on the main floor. The wrapper (`modules/light-prims.js`) calls `buildNook(ctx, houseLight)` after the first three lamps, so the nook lamp is glow only.

The corner is set by `NOOK` at the top of `nook.js` (main-floor local space). It is in the back-left corner now (about x: -3.20, z: -2.20), on the left side wall, away from the porch. Move that one constant if At's furniture shifts. The window hugs whichever side wall is nearer.

`houseLight.getDaylight()` returns 0..1 (strong by day and dawn, faint at night). The colored floor wash uses it.
