/**
 * Dollhouse lighting — Prims 💜
 *
 * Real-clock day/night for a painted, phone-friendly house.
 * Does not import three.js. Pass in whatever THREE V already loaded.
 *
 *   import { createHouseLight } from './light/houseLight.js';
 *   const light = createHouseLight(THREE, scene);
 *   light.update();
 */

const DEFAULT_ZONE = 'America/Chicago';
const DEFAULT_MAX_LAMPS = 4;
const DEFAULT_THROTTLE_MS = 2000;
const DEFAULT_SUN_DISTANCE = 40;

// Painted keyframes, hour 0–24 (24 mirrors 0 so the night wrap is smooth).
// Ground / "shadow" colors stay purple-blue, never gray.
const KEYFRAMES = [
  // Deep night — indigo sky, cool purple fill, lamps fully on
  {
    hour: 0,
    sky: 0x0b0a24,
    fog: 0x12102e,
    hemiSky: 0x5a4a9a,
    hemiGround: 0x1a1040,
    hemiIntensity: 0.55,
    dirColor: 0xb8c4ff,
    dirIntensity: 0.28,
    lamps: 1,
    daylight: 0.08,
  },
  // Predawn, still night
  {
    hour: 5,
    sky: 0x141232,
    fog: 0x1a1738,
    hemiSky: 0x6a5498,
    hemiGround: 0x201448,
    hemiIntensity: 0.58,
    dirColor: 0xc4b8e8,
    dirIntensity: 0.3,
    lamps: 1,
    daylight: 0.12,
  },
  // Dawn begins
  {
    hour: 6,
    sky: 0xc8899a,
    fog: 0xc48a96,
    hemiSky: 0xffc0b4,
    hemiGround: 0x6a4068,
    hemiIntensity: 0.75,
    dirColor: 0xffc8a0,
    dirIntensity: 0.7,
    lamps: 0.55,
    daylight: 0.7,
  },
  // Dawn peak — soft pink-gold
  {
    hour: 7,
    sky: 0xf0b8a8,
    fog: 0xe8b8a8,
    hemiSky: 0xffd4c0,
    hemiGround: 0x8a5870,
    hemiIntensity: 0.9,
    dirColor: 0xffd4a8,
    dirIntensity: 1.15,
    lamps: 0.12,
    daylight: 0.92,
  },
  // Morning into day
  {
    hour: 8.5,
    sky: 0xb8d4e8,
    fog: 0xc8d8e8,
    hemiSky: 0xfff0dc,
    hemiGround: 0x8a7098,
    hemiIntensity: 1.05,
    dirColor: 0xfff2dc,
    dirIntensity: 1.7,
    lamps: 0,
    daylight: 1,
  },
  // Midday — warm neutral
  {
    hour: 12.5,
    sky: 0x9ec8e4,
    fog: 0xc0d8e8,
    hemiSky: 0xfff6e8,
    hemiGround: 0xa090b8,
    hemiIntensity: 1.15,
    dirColor: 0xfff8ee,
    dirIntensity: 2.15,
    lamps: 0,
    daylight: 1,
  },
  // Late afternoon, tipping toward gold
  {
    hour: 16.5,
    sky: 0xe8c090,
    fog: 0xe0c098,
    hemiSky: 0xffe0b0,
    hemiGround: 0x8a6870,
    hemiIntensity: 1.0,
    dirColor: 0xffd090,
    dirIntensity: 1.7,
    lamps: 0,
    daylight: 1,
  },
  // Golden hour — amber
  {
    hour: 17.5,
    sky: 0xeca068,
    fog: 0xe89860,
    hemiSky: 0xffc080,
    hemiGround: 0x7a4860,
    hemiIntensity: 0.95,
    dirColor: 0xffb060,
    dirIntensity: 1.45,
    lamps: 0.08,
    daylight: 0.82,
  },
  // Still amber at 18, then falling toward dusk
  {
    hour: 18,
    sky: 0xe89458,
    fog: 0xe08a50,
    hemiSky: 0xffb870,
    hemiGround: 0x7a4460,
    hemiIntensity: 0.9,
    dirColor: 0xffa050,
    dirIntensity: 1.2,
    lamps: 0.18,
    daylight: 0.68,
  },
  // Dusk — purple-blue, lamps fading on
  {
    hour: 19,
    sky: 0x5a3a78,
    fog: 0x4a2e68,
    hemiSky: 0x8a68b0,
    hemiGround: 0x3a2058,
    hemiIntensity: 0.72,
    dirColor: 0xe8a0c0,
    dirIntensity: 0.55,
    lamps: 0.55,
    daylight: 0.28,
  },
  // Evening night — lamps on
  {
    hour: 21,
    sky: 0x1c1440,
    fog: 0x221848,
    hemiSky: 0x6a50a8,
    hemiGround: 0x241448,
    hemiIntensity: 0.58,
    dirColor: 0xc8b8ff,
    dirIntensity: 0.32,
    lamps: 1,
    daylight: 0.1,
  },
  // Wrap to midnight (same as hour 0)
  {
    hour: 24,
    sky: 0x0b0a24,
    fog: 0x12102e,
    hemiSky: 0x5a4a9a,
    hemiGround: 0x1a1040,
    hemiIntensity: 0.55,
    dirColor: 0xb8c4ff,
    dirIntensity: 0.28,
    lamps: 1,
    daylight: 0.08,
  },
];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function wrapHour(h) {
  if (!Number.isFinite(h)) return 0;
  const x = h % 24;
  return x < 0 ? x + 24 : x;
}

function makeHourFormatter(timeZone) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hourCycle: 'h23',
  });
}

function hourFromDate(date, formatter) {
  const parts = formatter.formatToParts(date);
  let h = 0;
  let m = 0;
  let s = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.type === 'hour') h = +p.value;
    else if (p.type === 'minute') m = +p.value;
    else if (p.type === 'second') s = +p.value;
  }
  if (h === 24) h = 0;
  return h + m / 60 + s / 3600;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpHexTo(color, hexA, hexB, t, tmpA, tmpB) {
  // setHex treats the palette as sRGB (three r152+ color management)
  tmpA.setHex(hexA);
  tmpB.setHex(hexB);
  color.lerpColors(tmpA, tmpB, t);
  return color;
}

function sampleKeyframes(hour) {
  const h = wrapHour(hour);
  let i = 0;
  while (i < KEYFRAMES.length - 1 && KEYFRAMES[i + 1].hour <= h) i++;
  const a = KEYFRAMES[i];
  const b = KEYFRAMES[i + 1] || KEYFRAMES[0];
  const span = b.hour - a.hour;
  const t = span <= 0 ? 0 : clamp((h - a.hour) / span, 0, 1);
  // Smoothstep so blends feel painted, not linear jumps
  const s = t * t * (3 - 2 * t);
  return { a, b, t: s, hour: h };
}

function placeSun(target, hour, distance) {
  let elev;
  let azim;
  if (hour >= 6 && hour < 18) {
    const t = (hour - 6) / 12;
    elev = Math.sin(t * Math.PI);
    azim = t * Math.PI;
  } else {
    const t = hour >= 18 ? (hour - 18) / 12 : (hour + 6) / 12;
    elev = Math.sin(t * Math.PI) * 0.55;
    azim = t * Math.PI + Math.PI;
  }
  const el = elev * (Math.PI / 2) * 0.92;
  const cosEl = Math.cos(el);
  // East–west along X, a little toward the open front (+Z) so rooms stay lit
  target.set(
    Math.cos(azim) * cosEl * distance,
    Math.max(2, Math.sin(el) * distance),
    Math.sin(azim) * cosEl * distance * 0.35 + distance * 0.22,
  );
}

function readVec(position) {
  if (!position) return { x: 0, y: 0, z: 0 };
  if (Array.isArray(position)) {
    return { x: +position[0] || 0, y: +position[1] || 0, z: +position[2] || 0 };
  }
  return {
    x: +position.x || 0,
    y: +position.y || 0,
    z: +position.z || 0,
  };
}

function nowMs() {
  return typeof performance !== 'undefined' && performance.now
    ? performance.now()
    : Date.now();
}

function makeGlowTexture(THREE) {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  const half = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half + 0.5) / half;
      const dy = (y - half + 0.5) / half;
      const d = Math.sqrt(dx * dx + dy * dy);
      const a = Math.max(0, 1 - d);
      const s = a * a;
      const i = (y * size + x) * 4;
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
      data[i + 3] = Math.round(s * 255);
    }
  }
  const format = THREE.RGBAFormat != null ? THREE.RGBAFormat : 1023;
  const tex = new THREE.DataTexture(data, size, size, format);
  tex.needsUpdate = true;
  if ('premultiplyAlpha' in tex) tex.premultiplyAlpha = false;
  return tex;
}

function parseColor(THREE, color, fallback) {
  const c = new THREE.Color(fallback);
  if (color == null) return c;
  try {
    c.set(color);
  } catch (_e) {
    c.set(fallback);
  }
  return c;
}

/**
 * Add painted day/night light to a three.js scene.
 *
 * @param {object} THREE  the three.js namespace (r160+)
 * @param {object} scene  a THREE.Scene
 * @param {object} [opts]
 * @param {string}  [opts.timeZone='America/Chicago']
 * @param {boolean} [opts.shadows=false]          real-time shadow maps (keep off on phones)
 * @param {number}  [opts.maxLampLights=4]        PointLights; later lamps are glow only
 * @param {number}  [opts.throttleMs=2000]
 * @param {number}  [opts.fogNear=18]
 * @param {number}  [opts.fogFar=70]
 * @param {boolean} [opts.fog=true]
 * @param {boolean} [opts.background=true]
 * @param {number}  [opts.sunDistance=40]
 * @returns {{
 *   update: (date?: Date) => object,
 *   setTimeZone: (tz: string) => void,
 *   addLamp: (position: object, opts?: object) => object,
 *   setOverrideHour: (h: number|null) => void,
 *   getDaylight: () => number,
 *   dispose: () => void,
 * }}
 */
export function createHouseLight(THREE, scene, opts = {}) {
  if (!THREE || !scene) {
    throw new Error('createHouseLight(THREE, scene, opts) needs THREE and a scene');
  }

  let timeZone = opts.timeZone || DEFAULT_ZONE;
  let formatter = makeHourFormatter(timeZone);
  let overrideHour = null;
  const shadows = !!opts.shadows;
  const maxLampLights = opts.maxLampLights == null ? DEFAULT_MAX_LAMPS : Math.max(0, opts.maxLampLights | 0);
  const throttleMs = opts.throttleMs == null ? DEFAULT_THROTTLE_MS : Math.max(0, +opts.throttleMs);
  const sunDistance = opts.sunDistance == null ? DEFAULT_SUN_DISTANCE : +opts.sunDistance;
  const useFog = opts.fog !== false;
  const useBackground = opts.background !== false;
  const fogNear = opts.fogNear == null ? 18 : +opts.fogNear;
  const fogFar = opts.fogFar == null ? 70 : +opts.fogFar;

  const prevBackground = scene.background;
  const prevFog = scene.fog;

  const tmpA = new THREE.Color();
  const tmpB = new THREE.Color();
  const skyColor = new THREE.Color(KEYFRAMES[0].sky);
  const fogColor = new THREE.Color(KEYFRAMES[0].fog);
  const hemiSky = new THREE.Color(KEYFRAMES[0].hemiSky);
  const hemiGround = new THREE.Color(KEYFRAMES[0].hemiGround);
  const dirColor = new THREE.Color(KEYFRAMES[0].dirColor);

  if (useBackground) scene.background = skyColor;

  const fog = new THREE.Fog(fogColor, fogNear, fogFar);
  if (useFog) scene.fog = fog;

  const hemi = new THREE.HemisphereLight(hemiSky, hemiGround, KEYFRAMES[0].hemiIntensity);
  hemi.name = 'houseHemi';
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(dirColor, KEYFRAMES[0].dirIntensity);
  sun.name = 'houseSun';
  sun.position.set(0, sunDistance, sunDistance * 0.22);
  sun.castShadow = shadows;
  if (shadows && sun.shadow) {
    sun.shadow.mapSize.set(512, 512);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 90;
    const extent = 18;
    sun.shadow.camera.left = -extent;
    sun.shadow.camera.right = extent;
    sun.shadow.camera.top = extent;
    sun.shadow.camera.bottom = -extent;
  }
  scene.add(sun);

  const glowTexture = makeGlowTexture(THREE);
  const lamps = [];
  let pointLightCount = 0;
  let lastApplyMs = -Infinity;
  let lastAppliedHour = null;
  let lampFactor = KEYFRAMES[0].lamps;
  let daylightFactor = KEYFRAMES[0].daylight != null ? KEYFRAMES[0].daylight : 0.08;
  let disposed = false;

  function applyPalette(hour) {
    const { a, b, t } = sampleKeyframes(hour);
    lerpHexTo(skyColor, a.sky, b.sky, t, tmpA, tmpB);
    lerpHexTo(fogColor, a.fog, b.fog, t, tmpA, tmpB);
    lerpHexTo(hemiSky, a.hemiSky, b.hemiSky, t, tmpA, tmpB);
    lerpHexTo(hemiGround, a.hemiGround, b.hemiGround, t, tmpA, tmpB);
    lerpHexTo(dirColor, a.dirColor, b.dirColor, t, tmpA, tmpB);

    if (useBackground) scene.background = skyColor;
    if (useFog) {
      fog.color.copy(fogColor);
      scene.fog = fog;
    }

    hemi.color.copy(hemiSky);
    hemi.groundColor.copy(hemiGround);
    hemi.intensity = lerp(a.hemiIntensity, b.hemiIntensity, t);

    sun.color.copy(dirColor);
    sun.intensity = lerp(a.dirIntensity, b.dirIntensity, t);
    placeSun(sun.position, hour, sunDistance);

    lampFactor = lerp(a.lamps, b.lamps, t);
    const da = a.daylight != null ? a.daylight : 0.08 + 0.92 * (1 - a.lamps);
    const db = b.daylight != null ? b.daylight : 0.08 + 0.92 * (1 - b.lamps);
    daylightFactor = lerp(da, db, t);
    for (let i = 0; i < lamps.length; i++) syncLamp(lamps[i]);

    lastAppliedHour = hour;
    lastApplyMs = nowMs();
  }

  function currentHour(date) {
    if (overrideHour != null) return wrapHour(overrideHour);
    return hourFromDate(date instanceof Date ? date : new Date(), formatter);
  }

  function syncLamp(lamp) {
    const on = lampFactor * lamp.intensity;
    if (lamp.light) {
      lamp.light.intensity = lamp.baseIntensity * on;
      lamp.light.visible = on > 0.01;
    }
    if (lamp.glow) {
      lamp.glow.material.opacity = clamp(0.15 + on * 0.85, 0, 1) * (on > 0.02 ? 1 : on / 0.02);
      lamp.glow.visible = on > 0.01;
    }
  }

  function update(date) {
    if (disposed) return { hour: lastAppliedHour, lampFactor, daylight: daylightFactor, skipped: true };
    const hour = currentHour(date == null ? new Date() : date);
    const forced = overrideHour != null;
    const elapsed = nowMs() - lastApplyMs;
    const sameHour =
      lastAppliedHour != null && Math.abs(hour - lastAppliedHour) < 0.008;
    if (!forced && sameHour && elapsed < throttleMs) {
      return { hour, lampFactor, daylight: daylightFactor, skipped: true };
    }
    applyPalette(hour);
    return { hour, lampFactor, daylight: daylightFactor, skipped: false };
  }

  function setTimeZone(tz) {
    timeZone = tz || DEFAULT_ZONE;
    formatter = makeHourFormatter(timeZone);
    lastAppliedHour = null;
  }

  function setOverrideHour(h) {
    overrideHour = h == null || h === '' ? null : wrapHour(+h);
    lastAppliedHour = null;
  }

  /** 0..1 how strong the sun/dawn is. Stained-glass floor pools use this. */
  function getDaylight() {
    return daylightFactor;
  }

  function addLamp(position, lampOpts) {
    if (disposed) throw new Error('houseLight has been disposed');
    const o = lampOpts || {};
    const pos = readVec(position);
    const color = parseColor(THREE, o.color, 0xffd8a0);
    const intensity = o.intensity == null ? 1 : Math.max(0, +o.intensity);
    const radius = o.radius == null ? 4 : Math.max(0.1, +o.radius);

    const usePoint = pointLightCount < maxLampLights;
    let light = null;
    if (usePoint) {
      // Physical units (three r155+): a modest candela value, faded by lampFactor
      const baseIntensity = 6 * intensity;
      light = new THREE.PointLight(color, baseIntensity * lampFactor, radius * 2.6, 2);
      light.position.set(pos.x, pos.y, pos.z);
      light.castShadow = false;
      light.name = 'houseLamp';
      scene.add(light);
      pointLightCount++;
    }

    const mat = new THREE.SpriteMaterial({
      map: glowTexture,
      color: color,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 1,
    });
    const glow = new THREE.Sprite(mat);
    glow.position.set(pos.x, pos.y, pos.z);
    const scale = Math.max(0.6, radius * 0.55);
    glow.scale.set(scale, scale, scale);
    glow.name = 'houseLampGlow';
    scene.add(glow);

    const handle = {
      light,
      glow,
      intensity,
      baseIntensity: light ? 6 * intensity : 0,
      radius,
      get position() {
        return glow.position;
      },
      setPosition(x, y, z) {
        const p = arguments.length === 1 ? readVec(x) : { x: x, y: y, z: z };
        glow.position.set(p.x, p.y, p.z);
        if (light) light.position.set(p.x, p.y, p.z);
        return handle;
      },
      setColor(c) {
        const next = parseColor(THREE, c, 0xffd8a0);
        mat.color.copy(next);
        if (light) light.color.copy(next);
        return handle;
      },
      setIntensity(v) {
        handle.intensity = Math.max(0, +v);
        if (light) handle.baseIntensity = 6 * handle.intensity;
        syncLamp(handle);
        return handle;
      },
      dispose() {
        const idx = lamps.indexOf(handle);
        if (idx >= 0) lamps.splice(idx, 1);
        if (light) {
          scene.remove(light);
          light.dispose && light.dispose();
          pointLightCount = Math.max(0, pointLightCount - 1);
          handle.light = null;
        }
        scene.remove(glow);
        mat.dispose();
        handle.glow = null;
      },
    };
    lamps.push(handle);
    syncLamp(handle);
    return handle;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    while (lamps.length) {
      const lamp = lamps.pop();
      if (lamp.light) {
        scene.remove(lamp.light);
        lamp.light.dispose && lamp.light.dispose();
      }
      if (lamp.glow) {
        scene.remove(lamp.glow);
        lamp.glow.material && lamp.glow.material.dispose();
      }
    }
    pointLightCount = 0;
    scene.remove(hemi);
    scene.remove(sun);
    hemi.dispose && hemi.dispose();
    sun.dispose && sun.dispose();
    glowTexture.dispose && glowTexture.dispose();
    if (useBackground) scene.background = prevBackground;
    if (useFog) scene.fog = prevFog;
  }

  // First paint immediately so the scene is not unlit before the first loop tick
  applyPalette(currentHour(new Date()));

  return {
    update,
    setTimeZone,
    addLamp,
    setOverrideHour,
    getDaylight,
    dispose,
  };
}

export default createHouseLight;
