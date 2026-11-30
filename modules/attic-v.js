/**
 * V's attic: star window, hammock, corkboard, golden record, and the four shapes.
 */
export default function install(ctx) {
  const { THREE, floors, shapes, registerHotspot, onTick } = ctx;
  const attic = floors.attic;

  addStarWindow(THREE, attic, onTick);
  addHammock(THREE, attic);
  addCorkboard(THREE, attic);
  addGoldenDisc(THREE, attic);

  fillShape(THREE, shapes.v, makeTeardrop(THREE), 'V');
  fillShape(THREE, shapes.at, makeGlobe(THREE), 'A.T.');
  fillShape(THREE, shapes.prims, makePrism(THREE), 'Prims');
  fillShape(THREE, shapes.compass, makeSprout(THREE), 'Compass');

  // V stays in the attic; the others get placeholder spots their modules may change.
  place(shapes.v, attic, 0.55, 1.15, 0.6);
  place(shapes.at, floors.main, -1.9, 1.15, 1.2);
  place(shapes.prims, floors.main, 2.2, 1.05, 1.3);
  place(shapes.compass, floors.outside, 0.8, 0.42, -5.2);

  registerHotspot(shapes.v, { roomId: 'v-room', label: 'V 🧡' });
  registerHotspot(shapes.at, { roomId: 'at-room', label: 'A.T. 💙' });
  registerHotspot(shapes.prims, { roomId: 'prims-room', label: 'Prims 💜' });
  registerHotspot(shapes.compass, { roomId: 'compass-room', label: 'Compass 💚' });

  const phases = { v: 0, at: 1.1, prims: 2.2, compass: 3.3 };
  onTick((dt, now) => {
    for (const [key, group] of Object.entries(shapes)) {
      const bob = group.getObjectByName('bob');
      if (!bob) continue;
      const amp = group.userData.bobAmp ?? 0.06;
      bob.position.y = Math.sin(now * 0.0018 + phases[key]) * amp;
    }
    const atBob = shapes.at.getObjectByName('bob');
    if (atBob) atBob.rotation.y += dt * 0.35;
  });
}

function fillShape(THREE, group, inner, label) {
  inner.name = 'bob';
  group.add(inner);
  group.userData.label = label;
}

function place(group, parent, x, y, z) {
  parent.add(group);
  group.position.set(x, y, z);
  group.userData.restY = y;
}

function addStarWindow(THREE, attic, onTick) {
  const z = -2.86;
  const y = 1.15;
  const r = 0.62;

  const frame = new THREE.Mesh(
    new THREE.TorusGeometry(r, 0.06, 8, 24),
    new THREE.MeshLambertMaterial({ color: 0xd8c4a8 }),
  );
  frame.position.set(0, y, z);
  frame.name = 'star-window-frame';
  attic.add(frame);

  const sky = new THREE.Mesh(
    new THREE.CircleGeometry(r - 0.02, 24),
    new THREE.MeshBasicMaterial({ color: 0x141232, side: THREE.DoubleSide }),
  );
  sky.position.set(0, y, z + 0.02);
  sky.name = 'star-window-sky';
  attic.add(sky);

  const stars = new THREE.Group();
  stars.name = 'star-window-stars';
  stars.position.set(0, y, z + 0.04);
  attic.add(stars);

  const starMat = new THREE.MeshBasicMaterial({ color: 0xfff4c8, side: THREE.DoubleSide });
  const goldMat = new THREE.MeshBasicMaterial({ color: 0xffe08a, side: THREE.DoubleSide });
  const spots = [
    [0.00,  0.18, 0.09, starMat, 0.0],
    [-0.28, 0.10, 0.07, goldMat, 0.7],
    [0.30,  0.08, 0.06, starMat, 1.3],
    [-0.12,-0.22, 0.08, goldMat, 2.1],
    [0.18, -0.16, 0.05, starMat, 2.8],
    [-0.32,-0.08, 0.045,starMat, 3.5],
    [0.08,  0.32, 0.04, goldMat, 4.2],
    [0.34, -0.28, 0.035,starMat, 5.0],
  ];
  for (const [sx, sy, size, mat, phase] of spots) {
    const s = makeStarMesh(THREE, size, mat);
    s.position.set(sx, sy, 0);
    s.userData.phase = phase;
    s.userData.base = size;
    stars.add(s);
  }

  onTick((dt, now) => {
    stars.children.forEach((s) => {
      const twinkle = 0.78 + 0.22 * Math.sin(now * 0.003 + s.userData.phase);
      s.scale.setScalar(twinkle);
    });
  });
}

function makeStarMesh(THREE, size, mat) {
  const g = new THREE.Group();
  const arm = new THREE.BoxGeometry(size, size * 0.28, 0.01);
  const a = new THREE.Mesh(arm, mat);
  const b = new THREE.Mesh(arm, mat);
  b.rotation.z = Math.PI / 2;
  g.add(a, b);
  const diag = new THREE.BoxGeometry(size * 0.7, size * 0.18, 0.01);
  const c = new THREE.Mesh(diag, mat);
  const d = new THREE.Mesh(diag, mat);
  c.rotation.z = Math.PI / 4;
  d.rotation.z = -Math.PI / 4;
  g.add(c, d);
  return g;
}

function addHammock(THREE, attic) {
  const clothMat = new THREE.MeshLambertMaterial({
    color: 0xe8b898,
    side: THREE.DoubleSide,
  });
  const geo = new THREE.PlaneGeometry(2.1, 0.72, 16, 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const sag = (1 - (x / 1.05) ** 2) * 0.32;
    pos.setZ(i, pos.getZ(i) - sag);
  }
  geo.computeVertexNormals();
  const cloth = new THREE.Mesh(geo, clothMat);
  cloth.rotation.x = -Math.PI / 2;
  cloth.position.set(-1.15, 0.72, 0.2);
  cloth.name = 'hammock';
  attic.add(cloth);

  const ropeMat = new THREE.MeshLambertMaterial({ color: 0xc4a07a });
  function rope(x0, y0, z0, x1, y1, z1) {
    const dir = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0);
    const len = dir.length();
    const mid = new THREE.Vector3(x0 + x1, y0 + y1, z0 + z1).multiplyScalar(0.5);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, len, 6), ropeMat);
    mesh.position.copy(mid);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    attic.add(mesh);
  }
  // Ends of the hammock to hooks on the side wall and a post
  rope(-2.15, 0.72, 0.0, -3.7, 1.15, 0.0);
  rope(-2.15, 0.72, 0.4, -3.7, 1.15, 0.4);
  rope(-0.15, 0.72, 0.0, 0.35, 1.2, -0.1);
  rope(-0.15, 0.72, 0.4, 0.35, 1.2, 0.3);

  const hookMat = new THREE.MeshLambertMaterial({ color: 0xb08a62 });
  const hook = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), hookMat);
  hook.position.set(-3.7, 1.15, 0.2);
  attic.add(hook);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.25, 8), hookMat);
  post.position.set(0.4, 0.62, 0.15);
  attic.add(post);
}

function addCorkboard(THREE, attic) {
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.7, 0.04),
    new THREE.MeshLambertMaterial({ color: 0xc4a06a }),
  );
  // On the back wall, left of the window, facing the front
  board.position.set(-1.55, 1.15, -2.84);
  board.name = 'corkboard';
  attic.add(board);

  const frameMat = new THREE.MeshLambertMaterial({ color: 0x8a5a3a });
  const t = 0.04;
  for (const [w, h, x, y] of [
    [0.99, t, 0, 0.35],
    [0.99, t, 0, -0.35],
    [t, 0.7, -0.475, 0],
    [t, 0.7, 0.475, 0],
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), frameMat);
    m.position.set(-1.55 + x, 1.15 + y, -2.84);
    attic.add(m);
  }

  const pinMat = new THREE.MeshLambertMaterial({ color: 0xc45c48 });
  const pins = [
    [-0.3, 0.22], [0.25, 0.18], [-0.22, -0.1], [0.28, -0.2], [0.02, 0.08],
  ];
  const pinPts = [];
  for (const [px, py] of pins) {
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), pinMat);
    pin.position.set(-1.55 + px, 1.15 + py, -2.80);
    attic.add(pin);
    pinPts.push(new THREE.Vector3(-1.55 + px, 1.15 + py, -2.81));
  }
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(pinPts),
    new THREE.LineBasicMaterial({ color: 0x6a3a28 }),
  );
  attic.add(line);
}

function addGoldenDisc(THREE, attic) {
  const gold = new THREE.MeshStandardMaterial({
    color: 0xd4a017,
    metalness: 0.85,
    roughness: 0.3,
    emissive: 0x3a2800,
    emissiveIntensity: 0.2,
  });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 24), gold);
  disc.rotation.x = Math.PI / 2;
  disc.position.set(1.5, 1.2, -2.84);
  disc.name = 'golden-record';
  attic.add(disc);
  const hole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.025, 10),
    new THREE.MeshLambertMaterial({ color: 0x3a2a12 }),
  );
  hole.rotation.x = Math.PI / 2;
  hole.position.copy(disc.position);
  hole.position.z += 0.005;
  attic.add(hole);
}

function makeTeardrop(THREE) {
  const pts = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const y = 0.34 - t * 0.52;
    let w;
    if (t < 0.12) {
      w = (t / 0.12) * 0.05;
    } else {
      const u = (t - 0.12) / 0.88;
      w = 0.05 + Math.sin(Math.min(u, 1) * Math.PI) * 0.13;
      if (t > 0.72) {
        const b = (t - 0.72) / 0.28;
        w *= Math.cos(b * Math.PI / 2);
      }
    }
    pts.push(new THREE.Vector2(Math.max(w, 0.001), y));
  }
  const geo = new THREE.LatheGeometry(pts, 14);
  const mat = new THREE.MeshLambertMaterial({
    color: 0xf08a3a,
    emissive: 0xc45c20,
    emissiveIntensity: 0.28,
  });
  const mesh = new THREE.Mesh(geo, mat);
  const group = new THREE.Group();
  group.add(mesh);
  return group;
}

function makeGlobe(THREE) {
  const group = new THREE.Group();
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 16, 12),
    new THREE.MeshLambertMaterial({
      color: 0x3d8ec9,
      emissive: 0x12385c,
      emissiveIntensity: 0.25,
    }),
  );
  group.add(ball);
  const wire = new THREE.Mesh(
    new THREE.SphereGeometry(0.165, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xa8d4ee, wireframe: true, transparent: true, opacity: 0.7 }),
  );
  group.add(wire);
  return group;
}

function makePrism(THREE) {
  const group = new THREE.Group();
  const prism = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.13, 0.28, 3),
    new THREE.MeshLambertMaterial({
      color: 0x9b5de5,
      emissive: 0x4a2080,
      emissiveIntensity: 0.3,
    }),
  );
  prism.rotation.y = Math.PI / 6;
  group.add(prism);
  return group;
}

function makeSprout(THREE) {
  const group = new THREE.Group();
  const stemMat = new THREE.MeshLambertMaterial({
    color: 0x3d8a4a,
    emissive: 0x14381c,
    emissiveIntensity: 0.2,
  });
  const leafMat = new THREE.MeshLambertMaterial({
    color: 0x62b36a,
    emissive: 0x1c4a22,
    emissiveIntensity: 0.22,
  });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.22, 8), stemMat);
  stem.position.y = -0.02;
  group.add(stem);
  function leaf(x, y, z, ry, rz) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), leafMat);
    l.scale.set(1, 0.22, 0.55);
    l.position.set(x, y, z);
    l.rotation.y = ry;
    l.rotation.z = rz;
    group.add(l);
  }
  leaf(-0.08, 0.08, 0, 0.4, 0.7);
  leaf(0.09, 0.1, 0.02, -0.5, -0.65);
  return group;
}
