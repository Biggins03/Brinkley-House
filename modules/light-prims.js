/**
 * Prims's light slot. This file only wraps light/houseLight.js.
 * Replace this wrapper, or keep building in /light/ and leave the import as is.
 * Do not add another sun or ambient — createHouseLight already does that.
 */
import { createHouseLight } from '../light/houseLight.js';
import { buildNook } from '../light/nook.js';

export default function install(ctx) {
  const { THREE, scene, floors } = ctx;

  const houseLight = createHouseLight(THREE, scene, {
    timeZone: 'America/Chicago',
    shadows: false,
    // Sun is one dynamic light; leave room for 3 lamp PointLights (budget is 4).
    maxLampLights: 3,
  });

  const lamps = [
    houseLight.addLamp(
      { x: 0, y: floors.basement.position.y + 1.5, z: 0.2 },
      { color: 0xc8e0ff, intensity: 0.8, radius: 3.4 },
    ),
    houseLight.addLamp(
      { x: -1.4, y: floors.main.position.y + 1.5, z: 0.4 },
      { color: 0xffd4a0, intensity: 1, radius: 3.6 },
    ),
    houseLight.addLamp(
      { x: 0, y: floors.attic.position.y + 1.2, z: 0.2 },
      { color: 0xfff0d0, intensity: 0.85, radius: 3.0 },
    ),
  ];

  ctx.lights.houseLight = houseLight;
  ctx.lights.sun = scene.getObjectByName('houseSun') || null;
  ctx.lights.ambient = scene.getObjectByName('houseHemi') || null;
  ctx.lights.lamps.length = 0;
  for (const lamp of lamps) {
    if (lamp.light) ctx.lights.lamps.push(lamp.light);
  }

  // Nook lamp is added last so it stays a glow (sun + 3 PointLights = budget).
  buildNook(ctx, houseLight);

  // She says update() is cheap and throttles itself; call it from the loop.
  houseLight.update();
  ctx.onTick(() => {
    houseLight.update();
  });
}
