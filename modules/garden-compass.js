/**
 * Compass's backyard, garden, and greenhouse.
 * Replace only this file, or add notes/screens under /garden/.
 *
 * Outside, on floors.outside (y = 0 is the lawn). Does not redo At's grass.
 * Hotspots use short room ids in At's style (porch, couch, …).
 * Garden lamps go through houseLight.addLamp() so they fade on at dusk;
 * with Prims's three indoor PointLights already booked, these are glow-only.
 */
export default function install(ctx) {
  if (!ctx || !ctx.THREE) return;
  const THREE = ctx.THREE;
  const yard = ctx.floors && ctx.floors.outside;
  if (!yard) return;

  const root = new THREE.Group();
  root.name = 'compass-yard';
  yard.add(root);

  const mats = makeMaterials(THREE);
  const anim = { leaves: [], globe: null, water: null };
  let parkedCompass = false;

  const spots = {};
  spots.greenhouse = addGreenhouse(THREE, root, mats, anim);
  spots.globe = spots.greenhouse.userData.globe || null;
  addGardenBeds(THREE, root, mats, anim);
  spots.pool = addPool(THREE, root, mats, anim);
  spots.hoop = addHoopAndDrive(THREE, root, mats);
  addPathAndHedge(THREE, root, mats);
  addGardenLamps(THREE, root, mats, ctx);

  registerYardHotspots(ctx, spots);

  // Prefer V's onReady (runs after every module, so the sprout already exists).
  // If an older skeleton has no onReady, fall back to parking on the first tick.
  const useReady = typeof ctx.onReady === 'function';
  if (useReady) {
    ctx.onReady(() => {
      if (!parkedCompass) parkedCompass = parkCompassShape(ctx, yard);
    });
  }
  if (typeof ctx.onTick === 'function') {
    ctx.onTick((dt, now) => {
      tick(anim, dt, now);
      if (!useReady && !parkedCompass) parkedCompass = parkCompassShape(ctx, yard);
    });
  }
}

function makeMaterials(THREE) {
  const L = (color, extra) =>
    new THREE.MeshLambertMaterial({ color, ...extra });
  return {
    dirt: L(0x8a5a3a),
    dirtDark: L(0x6e462c),
    wood: L(0x8a5a3a),
    woodLight: L(0xc4a07a),
    woodGreen: L(0x5e8a58),
    compass: L(0x7bc67b),
    leaf: L(0x5da85e),
    leafDark: L(0x3d8a4a),
    leafSoft: L(0x8ed08a),
    hedge: L(0x4f8a4e),
    stem: L(0x3d7a3a),
    bloomPink: L(0xf0a0b0),
    bloomYellow: L(0xf0d060),
    bloomCoral: L(0xe87890),
    bloomLilac: L(0xc9a0e0),
    bloomWhite: L(0xf4f0e8),
    pot: L(0xc47858),
    potRim: L(0xd49070),
    concrete: L(0xc8c0b4),
    concreteDark: L(0xb0a898),
    line: L(0xe8e4dc),
    board: L(0xf2efe6),
    boardTrim: L(0xc45c48),
    rim: L(0xe87830),
    pole: L(0x8a9098),
    mailGreen: L(0x3a6a48),
    mailFlag: L(0xc45c48),
    mailDoor: L(0x2e5640),
    glass: L(0xb8e0c8, {
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    water: L(0x1a6a80, {
      transparent: true,
      opacity: 0.9,
      emissive: 0x0a3040,
      emissiveIntensity: 0.22,
      depthWrite: false,
    }),
    waterDeep: L(0x1a5a68),
    coping: L(0xe2ddd4),
    deck: L(0xc4a07a),
    emissiveGlass: L(0xffe0a8, {
      emissive: 0xffc878,
      emissiveIntensity: 0.55,
    }),
    globe: L(0x4a8fbf, {
      emissive: 0x16385a,
      emissiveIntensity: 0.55,
    }),
    globeWire: new THREE.MeshBasicMaterial({
      color: 0xa8d4ee,
      wireframe: true,
      transparent: true,
      opacity: 0.65,
    }),
    globeStand: L(0xb08a62),
  };
}

function box(THREE, mat, w, h, d, x, y, z, parent, name) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  if (name) mesh.name = name;
  parent.add(mesh);
  return mesh;
}

function cyl(THREE, mat, rTop, rBot, h, segs, x, y, z, parent) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(rTop, rBot, h, segs),
    mat,
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  parent.add(mesh);
  return mesh;
}

function sphere(THREE, mat, r, w, h, x, y, z, parent) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, w, h), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  parent.add(mesh);
  return mesh;
}

/* ---------------- greenhouse + globe ---------------- */

function addGreenhouse(THREE, yard, mats, anim) {
  const g = new THREE.Group();
  g.name = 'yard-greenhouse';
  g.position.set(-5.25, 0, -5.45);
  yard.add(g);

  const W = 2.5;
  const D = 2.1;
  const eave = 1.52;
  const ridge = 2.12;
  const t = 0.07;
  const hx = W / 2;
  const hz = D / 2;

  // Floor
  box(THREE, mats.dirtDark, W - 0.08, 0.05, D - 0.08, 0, 0.03, 0, g, 'gh-floor');

  // Corner posts
  for (const [x, z] of [
    [-hx + t / 2, -hz + t / 2],
    [hx - t / 2, -hz + t / 2],
    [-hx + t / 2, hz - t / 2],
    [hx - t / 2, hz - t / 2],
  ]) {
    box(THREE, mats.woodLight, t, eave, t, x, eave / 2, z, g);
  }

  // Sill, mid rail, plate
  for (const y of [0.08, 0.76, eave]) {
    box(THREE, mats.woodLight, W, t, t, 0, y, -hz + t / 2, g);
    box(THREE, mats.woodLight, W, t, t, 0, y, hz - t / 2, g);
    box(THREE, mats.woodLight, t, t, D, -hx + t / 2, y, 0, g);
    box(THREE, mats.woodLight, t, t, D, hx - t / 2, y, 0, g);
  }

  // Mid muntins on the long (±Z) walls and the closed (−X) wall
  box(THREE, mats.woodLight, t, eave, t, 0, eave / 2, -hz + t / 2, g);
  box(THREE, mats.woodLight, t, eave, t, 0, eave / 2, hz - t / 2, g);
  box(THREE, mats.woodLight, t, eave, t, -hx + t / 2, eave / 2, 0, g);

  // Door frame on the +X wall (faces the lawn / house)
  const doorW = 0.7;
  const doorH = 1.28;
  box(THREE, mats.woodGreen, t, doorH, t, hx - t / 2, doorH / 2, -doorW / 2, g);
  box(THREE, mats.woodGreen, t, doorH, t, hx - t / 2, doorH / 2, doorW / 2, g);
  box(THREE, mats.woodGreen, t, t, doorW, hx - t / 2, doorH, 0, g);
  // Door leaves, slightly ajar
  const leaf = box(THREE, mats.woodLight, 0.04, doorH - 0.06, doorW * 0.46, 0, 0, 0, g);
  leaf.position.set(hx - 0.02, (doorH - 0.06) / 2, -doorW * 0.25);
  leaf.rotation.y = -0.45;
  const pane = box(THREE, mats.glass, 0.02, doorH - 0.22, doorW * 0.36, 0, 0, 0, g);
  pane.position.set(hx - 0.01, (doorH - 0.06) / 2 + 0.02, -doorW * 0.25);
  pane.rotation.y = -0.45;

  addWallGlass(THREE, mats, g, {
    x: 0, y: eave / 2, z: -hz + 0.02,
    w: W - t * 2, h: eave - 0.04, d: 0.02,
  });
  addWallGlass(THREE, mats, g, {
    x: 0, y: eave / 2, z: hz - 0.02,
    w: W - t * 2, h: eave - 0.04, d: 0.02,
  });
  addWallGlass(THREE, mats, g, {
    x: -hx + 0.02, y: eave / 2, z: 0,
    w: 0.02, h: eave - 0.04, d: D - t * 2,
  });
  // +X wall glass around the door
  addWallGlass(THREE, mats, g, {
    x: hx - 0.02, y: eave / 2, z: -(doorW / 2 + (hz - doorW / 2) / 2),
    w: 0.02, h: eave - 0.04, d: hz - doorW / 2 - t,
  });
  addWallGlass(THREE, mats, g, {
    x: hx - 0.02, y: eave / 2, z: doorW / 2 + (hz - doorW / 2) / 2,
    w: 0.02, h: eave - 0.04, d: hz - doorW / 2 - t,
  });
  addWallGlass(THREE, mats, g, {
    x: hx - 0.02, y: (eave + doorH) / 2, z: 0,
    w: 0.02, h: eave - doorH - 0.04, d: doorW,
  });

  // Pitched roof, ridge along Z (same language as the house)
  const span = hx + 0.08;
  const rise = ridge - eave;
  const slopeLen = Math.hypot(span, rise);
  const angle = Math.atan2(rise, span);
  function addSlope(sign) {
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(slopeLen + 0.04, 0.05, D + 0.1),
      mats.woodLight,
    );
    frame.position.set(sign * (span / 2), eave + rise / 2 + 0.02, 0);
    frame.rotation.z = -sign * angle;
    g.add(frame);
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(slopeLen - 0.08, 0.02, D - 0.08),
      mats.glass,
    );
    glass.position.set(sign * (span / 2), eave + rise / 2, 0);
    glass.rotation.z = -sign * angle;
    g.add(glass);
  }
  addSlope(-1);
  addSlope(1);
  // Ridge beam and gable posts
  box(THREE, mats.woodLight, t, t, D + 0.12, 0, ridge + 0.01, 0, g);
  box(THREE, mats.woodLight, t, rise, t, 0, eave + rise / 2, -hz + t / 2, g);
  box(THREE, mats.woodLight, t, rise, t, 0, eave + rise / 2, hz - t / 2, g);

  // Potting table along the back (−Z) wall
  box(THREE, mats.wood, 1.35, 0.06, 0.52, 0.1, 0.72, -0.52, g, 'gh-table');
  for (const [tx, tz] of [
    [-0.5, -0.7],
    [0.7, -0.7],
    [-0.5, -0.34],
    [0.7, -0.34],
  ]) {
    box(THREE, mats.wood, 0.06, 0.69, 0.06, tx, 0.345, tz, g);
  }
  // A couple of pots on the table
  addPot(THREE, mats, g, -0.4, 0.75, -0.52, 0.1, 0.11, true, anim, 0.6);
  addPot(THREE, mats, g, 0.55, 0.75, -0.52, 0.09, 0.1, true, anim, 1.7);
  addPot(THREE, mats, g, -0.7, 0.05, 0.35, 0.12, 0.13, true, anim, 2.4);

  const globe = addGlobe(THREE, mats, g, 0.2, 0.93, -0.5);
  anim.globe = globe.userData.ball || null;
  g.userData.globe = globe;

  return g;
}

function addWallGlass(THREE, mats, parent, { x, y, z, w, h, d }) {
  box(THREE, mats.glass, w, h, d, x, y, z, parent);
}

function addGlobe(THREE, mats, parent, x, y, z) {
  const group = new THREE.Group();
  group.name = 'yard-globe';
  group.position.set(x, y, z);
  parent.add(group);

  const stand = cyl(THREE, mats.globeStand, 0.09, 0.11, 0.04, 8, 0, -0.16, 0, group);
  void stand;
  const neck = cyl(THREE, mats.globeStand, 0.016, 0.016, 0.1, 6, 0, -0.1, 0, group);
  void neck;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.155, 0.012, 6, 14, Math.PI),
    mats.globeStand,
  );
  ring.rotation.z = Math.PI / 2;
  ring.position.y = 0.02;
  group.add(ring);

  const ball = sphere(THREE, mats.globe, 0.135, 12, 8, 0, 0.02, 0, group);
  ball.name = 'globe-ball';
  const wire = sphere(THREE, mats.globeWire, 0.14, 10, 7, 0, 0.02, 0, group);
  group.userData.ball = ball;
  // Spin the wire with the ball
  group.userData.spin = [ball, wire];
  return group;
}

function addPot(THREE, mats, parent, x, y, z, r, h, leafy, anim, phase) {
  cyl(THREE, mats.pot, r * 0.85, r, h, 7, x, y + h / 2, z, parent);
  cyl(THREE, mats.potRim, r * 0.9, r * 0.9, 0.025, 7, x, y + h, z, parent);
  if (!leafy) return;
  const leaves = new THREE.Group();
  leaves.position.set(x, y + h + 0.04, z);
  parent.add(leaves);
  const a = sphere(THREE, mats.leaf, r * 0.85, 7, 5, 0, 0.05, 0, leaves);
  a.scale.set(1, 0.7, 1);
  const b = sphere(THREE, mats.leafSoft, r * 0.55, 6, 4, r * 0.35, 0.08, r * 0.1, leaves);
  b.scale.set(1, 0.6, 1);
  if (anim) anim.leaves.push({ obj: leaves, phase: phase || 0, amp: 0.07 });
}

/* ---------------- beds, flowers, side garden ---------------- */

function addGardenBeds(THREE, yard, mats, anim) {
  // Along the back of the house, just behind the back wall (z = -3)
  addBed(THREE, yard, mats, anim, -1.7, -3.7, 2.6, 0.7, 0.2);
  // Between the house and the greenhouse, peeks out on the left
  addBed(THREE, yard, mats, anim, -3.55, -5.15, 1.15, 1.5, 1.1);
  // Side garden along the left wall — visible in the default front view
  addBed(THREE, yard, mats, anim, -5.05, -0.35, 0.85, 2.4, 2.8);
  // A little welcome bed on the front-left lawn (At owns the mailbox on the right)
  addBed(THREE, yard, mats, anim, -5.15, 5.15, 1.15, 0.7, 3.5);

  // Loose bushes in the back corners
  addBush(THREE, yard, mats, -7.1, -7.15, 0.48, anim, 0.4);
  addBush(THREE, yard, mats, -6.2, -7.35, 0.38, anim, 1.2);
  addBush(THREE, yard, mats, 7.15, -7.2, 0.5, anim, 2.0);
  addBush(THREE, yard, mats, 6.2, -7.45, 0.36, anim, 2.7);
  addBush(THREE, yard, mats, -7.0, 1.4, 0.4, anim, 3.3);
}

function addBed(THREE, yard, mats, anim, x, z, w, d, phase0) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  yard.add(group);
  box(THREE, mats.wood, w + 0.08, 0.12, d + 0.08, 0, 0.08, 0, group);
  box(THREE, mats.dirt, w, 0.1, d, 0, 0.14, 0, group);

  const blooms = [
    mats.bloomPink,
    mats.bloomYellow,
    mats.bloomCoral,
    mats.bloomLilac,
    mats.bloomWhite,
  ];
  const cols = Math.max(1, Math.round(w / 0.55));
  const rows = Math.max(1, Math.round(d / 0.55));
  let i = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const fx = -w / 2 + 0.18 + c * ((w - 0.36) / Math.max(1, cols - 1));
      const fz = -d / 2 + 0.18 + r * ((d - 0.36) / Math.max(1, rows - 1));
      // Jitter so it does not look like a grid
      const jx = ((c * 17 + r * 9) % 7) * 0.012 - 0.04;
      const jz = ((c * 11 + r * 13) % 7) * 0.012 - 0.04;
      const h = 0.18 + ((c + r) % 3) * 0.05;
      addFlower(
        THREE,
        mats,
        blooms[i % blooms.length],
        group,
        fx + jx,
        0.18,
        fz + jz,
        h,
        anim,
        phase0 + i * 0.7,
      );
      i++;
    }
  }
}

function addFlower(THREE, mats, bloomMat, parent, x, y, z, h, anim, phase) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  cyl(THREE, mats.stem, 0.012, 0.016, h, 5, 0, h / 2, 0, g);
  const head = sphere(THREE, bloomMat, 0.055, 5, 4, 0, h + 0.02, 0, g);
  head.scale.set(1, 0.7, 1);
  const leaf = sphere(THREE, mats.leaf, 0.045, 5, 4, 0.04, h * 0.45, 0.01, g);
  leaf.scale.set(1.2, 0.25, 0.55);
  leaf.rotation.z = 0.5;
  if (anim) anim.leaves.push({ obj: g, phase: phase || 0, amp: 0.09 });
}

function addBush(THREE, yard, mats, x, z, s, anim, phase) {
  const g = new THREE.Group();
  g.position.set(x, s * 0.55, z);
  yard.add(g);
  const a = sphere(THREE, mats.hedge, s, 8, 6, 0, 0, 0, g);
  a.scale.y = 0.75;
  const b = sphere(THREE, mats.leafDark, s * 0.62, 7, 5, s * 0.4, s * 0.1, s * 0.15, g);
  b.scale.y = 0.7;
  if (anim) anim.leaves.push({ obj: g, phase: phase || 0, amp: 0.03 });
}

/* ---------------- pool ---------------- */

function addPool(THREE, yard, mats, anim) {
  const g = new THREE.Group();
  g.name = 'yard-pool';
  // Sit to the right of the garage so the pool peeks past it in the default
  // and right-side views (the camera cannot orbit fully behind the house).
  g.position.set(6.95, 0, -5.05);
  yard.add(g);

  const pw = 1.65;
  const pd = 2.5;
  const coping = 0.16;
  box(THREE, mats.coping, pw + coping * 2, 0.08, pd + coping * 2, 0, 0.05, 0, g, 'pool-coping');
  box(THREE, mats.waterDeep, pw, 0.22, pd, 0, -0.08, 0, g, 'pool-basin');
  const water = box(THREE, mats.water, pw - 0.04, 0.02, pd - 0.04, 0, 0.07, 0, g, 'pool-water');
  anim.water = water;

  // Tiny deck on the house / garage side
  box(THREE, mats.deck, 0.55, 0.05, pd + 0.1, -pw / 2 - 0.45, 0.04, 0, g);

  // Ladder at the +Z end (toward the driveway)
  box(THREE, mats.pole, 0.03, 0.45, 0.03, -0.28, 0.28, pd / 2 + 0.02, g);
  box(THREE, mats.pole, 0.03, 0.45, 0.03, 0.28, 0.28, pd / 2 + 0.02, g);
  box(THREE, mats.pole, 0.56, 0.03, 0.03, 0, 0.22, pd / 2 + 0.02, g);
  box(THREE, mats.pole, 0.56, 0.03, 0.03, 0, 0.08, pd / 2 + 0.02, g);

  return g;
}

/* ---------------- driveway, garage, hoop ---------------- */

function addHoopAndDrive(THREE, yard, mats) {
  const g = new THREE.Group();
  g.name = 'yard-hoop';
  yard.add(g);

  // Driveway along the right side, spilling onto the front-right lawn
  box(THREE, mats.concrete, 2.2, 0.05, 6.6, 5.75, 0.03, 1.35, g, 'driveway');
  box(THREE, mats.concreteDark, 2.0, 0.01, 0.12, 5.75, 0.06, 4.55, g);
  box(THREE, mats.line, 0.06, 0.01, 6.2, 5.75, 0.06, 1.35, g);

  // Modest open-front garage at the back of the drive, beside the house
  const gx = 5.75;
  const gz = -2.2;
  const gw = 2.2;
  const gd = 1.55;
  const gh = 2.0;
  box(THREE, mats.wood, gw, 0.06, gd, gx, 0.04, gz, g, 'garage-floor');
  box(THREE, mats.woodLight, 0.08, gh, gd, gx - gw / 2 + 0.04, gh / 2, gz, g);
  box(THREE, mats.woodLight, 0.08, gh, gd, gx + gw / 2 - 0.04, gh / 2, gz, g);
  box(THREE, mats.woodLight, gw, gh, 0.08, gx, gh / 2, gz - gd / 2 + 0.04, g);
  // Shallow gable roof
  const roof = box(THREE, mats.boardTrim, gw + 0.16, 0.08, gd + 0.16, gx, gh + 0.12, gz, g, 'garage-roof');
  // Tilt it a touch toward the back so it reads as a shed roof
  roof.rotation.x = -0.12;
  // A little Pistons-red trim over the opening
  box(THREE, mats.boardTrim, gw, 0.08, 0.08, gx, gh - 0.02, gz + gd / 2, g);

  // Hoop: toy-scale (rim ~2.1 m) so it does not tower over the 2.5 m story
  const hx = 5.75;
  const hz = 0.35;
  const rimY = 2.12;
  cyl(THREE, mats.pole, 0.045, 0.05, rimY, 8, hx, rimY / 2, hz - 0.28, g);
  // Support arm
  box(THREE, mats.pole, 0.05, 0.05, 0.38, hx, rimY - 0.02, hz - 0.1, g);
  // Backboard faces +Z (the street / front)
  box(THREE, mats.board, 0.95, 0.64, 0.05, hx, rimY + 0.18, hz - 0.02, g, 'backboard');
  // Red square and inner box
  box(THREE, mats.boardTrim, 0.5, 0.02, 0.02, hx, rimY + 0.05, hz + 0.02, g);
  box(THREE, mats.boardTrim, 0.5, 0.02, 0.02, hx, rimY + 0.41, hz + 0.02, g);
  box(THREE, mats.boardTrim, 0.02, 0.36, 0.02, hx - 0.25, rimY + 0.23, hz + 0.02, g);
  box(THREE, mats.boardTrim, 0.02, 0.36, 0.02, hx + 0.25, rimY + 0.23, hz + 0.02, g);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 6, 14), mats.rim);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(hx, rimY, hz + 0.18);
  rim.name = 'hoop-rim';
  g.add(rim);

  // A basketball at rest under the hoop
  const ball = sphere(THREE, mats.rim, 0.12, 8, 6, hx - 0.45, 0.14, hz + 0.9, g);
  ball.name = 'basketball';

  return g;
}

/* ---------------- path, hedge ---------------- */

function addPathAndHedge(THREE, yard, mats) {
  // Stepping stones from the back door (x ≈ 1.15, z = -3) into the yard
  const paver = new THREE.BoxGeometry(0.38, 0.04, 0.26);
  const stones = [
    [1.15, -3.25],
    [1.05, -3.65],
    [0.7, -4.05],
    [0.15, -4.4],
    [-0.5, -4.7],
    [-1.2, -4.95],
    [-2.0, -5.1],
    [-2.85, -5.2],
    [0.55, -4.55],
    [1.5, -4.85],
    [2.6, -4.85],
    [3.8, -4.7],
    [5.0, -4.45],
    [6.0, -4.2],
  ];
  for (const [x, z] of stones) {
    const s = new THREE.Mesh(paver, mats.coping);
    s.position.set(x, 0.04, z);
    s.rotation.y = ((x * 13 + z * 7) % 5) * 0.08;
    yard.add(s);
  }

  // Low hedge along the back property line
  for (let i = 0; i < 11; i++) {
    const x = -7.2 + i * 1.42;
    const s = 0.32 + (i % 3) * 0.05;
    const b = sphere(THREE, mats.hedge, s, 7, 5, x, s * 0.65, -7.75, yard);
    b.scale.set(1.35, 0.8, 0.9);
  }
}

/* ---------------- lamps ---------------- */

function addGardenLamps(THREE, yard, mats, ctx) {
  // World positions (outside floor is at y = 0). Glow-only once indoor slots are full.
  const posts = [
    { x: -3.85, z: -4.2, y: 1.52 }, // greenhouse corner
    { x: 7.15, z: -3.85, y: 1.52 }, // pool deck, visible on the right
  ];
  for (const p of posts) {
    addLampPost(THREE, yard, mats, p.x, p.z, p.y);
    const houseLight = ctx.lights && ctx.lights.houseLight;
    if (houseLight && typeof houseLight.addLamp === 'function') {
      try {
        houseLight.addLamp(
          { x: p.x, y: p.y, z: p.z },
          { color: 0xffd0a0, intensity: 0.7, radius: 2.4 },
        );
      } catch (_e) {
        // Lighting is optional; the post still stands if addLamp fails.
      }
    }
  }
}

function addLampPost(THREE, yard, mats, x, z, lanternY) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.name = 'yard-lamp';
  yard.add(g);
  cyl(THREE, mats.mailGreen, 0.03, 0.04, lanternY - 0.12, 6, 0, (lanternY - 0.12) / 2, 0, g);
  box(THREE, mats.wood, 0.16, 0.2, 0.16, 0, lanternY, 0, g);
  box(THREE, mats.emissiveGlass, 0.12, 0.14, 0.12, 0, lanternY, 0, g);
  box(THREE, mats.mailGreen, 0.2, 0.04, 0.2, 0, lanternY + 0.13, 0, g);
}

/* ---------------- hotspots, sprout, tick ---------------- */

function registerYardHotspots(ctx, spots) {
  if (typeof ctx.registerHotspot !== 'function') return;
  const label = (objectName, fallback) => hubLabel(ctx.hubs, objectName, fallback);
  const safe = (obj, roomId, text) => {
    if (!obj) return;
    try {
      ctx.registerHotspot(obj, { roomId, label: text });
    } catch (_e) {
      // Ignore a missing messages layer.
    }
  };
  safe(spots.hoop, 'pistons', label('garage hoop', 'Pistons'));
  safe(spots.pool, 'pool', label('backyard pool', 'The Pool'));
  safe(spots.globe, 'geopolitics', label('greenhouse globe', 'Geopolitics'));
}

function hubLabel(hubs, objectName, fallback) {
  const list = (hubs && Array.isArray(hubs.hubs) && hubs.hubs)
    || (Array.isArray(hubs) ? hubs : []);
  const hit = list.find((h) => h && h.object === objectName);
  if (hit && typeof hit.room === 'string' && hit.room) return hit.room;
  return fallback;
}

/**
 * Park the outer sprout group inside the greenhouse.
 * Called from onReady when present (all modules have installed), otherwise
 * from the first tick. Do not redesign the shape; only move the group and set restY.
 */
function parkCompassShape(ctx, yard) {
  const shape = ctx.shapes && ctx.shapes.compass;
  if (!shape) return false;
  const ready = typeof shape.getObjectByName === 'function'
    ? shape.getObjectByName('bob')
    : shape.children && shape.children.length;
  if (!ready) return false;
  try {
    if (shape.parent !== yard) yard.add(shape);
    // Hover just above the potting table, to the left of the globe
    shape.position.set(-5.55, 0.95, -5.55);
    shape.userData.restY = 0.95;
  } catch (_e) {
    return false;
  }
  return true;
}

function tick(anim, dt, now) {
  const t = now * 0.0015;
  if (anim.leaves) {
    for (let i = 0; i < anim.leaves.length; i++) {
      const leaf = anim.leaves[i];
      if (!leaf || !leaf.obj) continue;
      leaf.obj.rotation.z = Math.sin(t + leaf.phase) * (leaf.amp || 0.08);
    }
  }
  if (anim.globe) {
    const spin = anim.globe.parent && anim.globe.parent.userData
      && anim.globe.parent.userData.spin;
    const list = spin && spin.length ? spin : [anim.globe];
    for (let i = 0; i < list.length; i++) {
      if (list[i]) list[i].rotation.y += dt * 0.35;
    }
  }
  if (anim.water) {
    const w = 0.76 + Math.sin(now * 0.0012) * 0.04;
    if (anim.water.material) anim.water.material.opacity = w;
  }
}
