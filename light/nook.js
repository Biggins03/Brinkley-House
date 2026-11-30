/**
 * Prims's stained-glass reading nook 💜
 * Lives on the main floor. All local offsets hang off NOOK below,
 * so the whole corner can be moved later if At's furniture shifts.
 *
 *   import { buildNook } from '../light/nook.js';
 *   buildNook(ctx, houseLight);
 */

/**
 * Anchor of the nook, in main-floor local space (y = 0 is the walking surface).
 * Back-left corner, against the left interior wall (−X), away from the open
 * front (+Z). Flip `x` to a positive value to hug the right wall instead;
 * the window will follow.
 */
export const NOOK = {
  // Back-left, against the left interior wall (−X), away from the open front (+Z).
  // At's study sits nearer the middle of the back wall; his left-wall window is at z ≈ -1.1.
  // Flip `x` to a positive value to hug the right wall; the window will follow.
  x: -3.20,
  z: -2.20,
};

const INTERIOR_WALL = 3.88; // side-wall interior face, from the contract
const BACK_INTERIOR = -2.88;

export function buildNook(ctx, houseLight) {
  const { THREE, floors } = ctx;
  if (!floors || !floors.main) {
    throw new Error('buildNook needs ctx.floors.main');
  }

  const wallSign = NOOK.x < 0 ? -1 : 1;
  const wallX = wallSign * INTERIOR_WALL;

  const group = new THREE.Group();
  group.name = 'prims-nook';
  group.userData.nook = { ...NOOK, wallSign };

  const mats = makeMaterials(THREE);
  addWindow(THREE, group, mats, wallSign, wallX);
  addBookshelf(THREE, group, mats, wallSign, wallX);
  addBeanbag(THREE, group, mats, wallSign);
  const pools = addFloorPools(THREE, group, mats, wallSign, wallX);

  floors.main.add(group);

  // Fourth lamp, added after the wrapper's three PointLights, so this one
  // is glow-only and the sun + lamp budget stays at 4.
  const bag = beanbagWorld(wallSign);
  const floorY = floors.main.position.y || 0;
  const lamp = houseLight
    ? houseLight.addLamp(
        { x: bag.x, y: floorY + 0.62, z: bag.z },
        { color: 0xffd0b8, intensity: 0.55, radius: 1.7 },
      )
    : null;
  // Glow stays in the scene (world space), same as the other lamps.
  // With maxLampLights: 3 this handle should have light === null.
  void lamp;

  const syncPools = () => {
    const day = houseLight && typeof houseLight.getDaylight === 'function'
      ? houseLight.getDaylight()
      : 1;
    for (let i = 0; i < pools.length; i++) {
      const p = pools[i];
      p.material.opacity = p.userData.baseOpacity * day;
      p.visible = p.material.opacity > 0.01;
    }
  };
  syncPools();
  if (typeof ctx.onTick === 'function') ctx.onTick(syncPools);

  if (typeof ctx.registerHotspot === 'function') {
    ctx.registerHotspot(group, {
      roomId: 'prims-room',
      label: "Prims's nook",
    });
  }

  group.userData.triangleCount = countTriangles(group);
  return group;
}

function beanbagWorld(wallSign) {
  // On At's pad, in front of the window, a little into the room so it reads
  // clearly from the open front.
  return {
    x: NOOK.x - wallSign * 0.45,
    z: NOOK.z + 0.15,
  };
}

function makeMaterials(THREE) {
  const lambert = (color) => new THREE.MeshLambertMaterial({ color });
  const pane = (color, opacity) =>
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: opacity == null ? 0.78 : opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
  return {
    frame: lambert(0x2a1c38),
    sill: lambert(0x4a3058),
    shelf: lambert(0x5a3a4a),
    shelfEdge: lambert(0x3a2434),
    beanbag: lambert(0xa074e0),
    beanbagShade: lambert(0x6a4898),
    books: [
      lambert(0x6a3aad),
      lambert(0xd4a056),
      lambert(0xc45a8a),
      lambert(0x3a62b8),
      lambert(0xe8d0a0),
      lambert(0x4a8a6a),
    ],
    panes: [
      pane(0x7b4dc8, 0.8),
      pane(0xf0c060, 0.82),
      pane(0xff8ab0, 0.8),
      pane(0x4a6adf, 0.78),
      pane(0x9a6aff, 0.8),
      pane(0x6ec0e8, 0.75),
      pane(0xf0a0c0, 0.8),
      pane(0xffd078, 0.85),
      pane(0xb89ae8, 0.78),
    ],
    backing: new THREE.MeshBasicMaterial({
      color: 0x1a1230,
      side: THREE.DoubleSide,
    }),
  };
}

function addWindow(THREE, group, mats, wallSign, wallX) {
  const winW = 0.92; // along Z
  const winH = 1.12;
  const winY = 1.20;
  const frameT = 0.045;
  const depth = 0.05;
  // Just inside the interior wall face, toward the room.
  const x = wallX - wallSign * 0.03;
  const z = NOOK.z + 0.12;

  const frame = new THREE.Group();
  frame.name = 'nook-window';
  frame.position.set(x, winY, z);

  // Outer frame
  const bar = (w, h, d, lx, ly, lz, mat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat || mats.frame);
    m.position.set(lx, ly, lz);
    frame.add(m);
    return m;
  };
  // Frame bars: window sits in the YZ plane, thin along X
  bar(depth, frameT, winW + frameT * 2, 0, winH / 2, 0); // top
  bar(depth, frameT, winW + frameT * 2, 0, -winH / 2, 0); // bottom
  bar(depth, winH, frameT, 0, 0, -winW / 2); // back
  bar(depth, winH, frameT, 0, 0, winW / 2); // front

  // Mullions: 2 vertical, 2 horizontal → 3×3 panes
  bar(depth * 0.8, winH - frameT, 0.028, 0, 0, -winW / 6);
  bar(depth * 0.8, winH - frameT, 0.028, 0, 0, winW / 6);
  bar(depth * 0.8, 0.028, winW - frameT, 0, winH / 6, 0);
  bar(depth * 0.8, 0.028, winW - frameT, 0, -winH / 6, 0);

  // PlaneGeometry lives in XY; yaw ±90° lays it on the side wall (YZ).
  const faceY = wallSign < 0 ? Math.PI / 2 : -Math.PI / 2;

  // Backing, so the panes read as a window rather than floating glass
  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(winW - 0.02, winH - 0.02),
    mats.backing,
  );
  back.rotation.y = faceY;
  back.position.x = wallSign * 0.02;
  frame.add(back);

  const innerW = winW - frameT * 2;
  const innerH = winH - frameT * 2;
  const cellW = innerW / 3;
  const cellH = innerH / 3;
  const gap = 0.012;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const pw = Math.max(0.04, cellW - gap);
      const ph = Math.max(0.04, cellH - gap);
      const pane = new THREE.Mesh(
        new THREE.PlaneGeometry(pw, ph),
        mats.panes[row * 3 + col],
      );
      pane.rotation.y = faceY;
      pane.position.set(
        -wallSign * 0.006,
        (1 - row) * cellH,
        (col - 1) * cellW,
      );
      frame.add(pane);
    }
  }

  // Sill, jutting into the room
  const sill = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.04, winW + 0.1),
    mats.sill,
  );
  sill.position.set(-wallSign * 0.08, -winH / 2 - 0.01, 0);
  frame.add(sill);

  group.add(frame);
}

function addBookshelf(THREE, group, mats, wallSign, wallX) {
  // Width along the wall (Z), depth into the room (X). Books face into the room.
  const along = 0.52;
  const h = 0.92;
  const depth = 0.2;
  const x = wallX - wallSign * (depth / 2 + 0.03);
  const z = NOOK.z - 0.7;
  const y = h / 2;

  const shelf = new THREE.Group();
  shelf.name = 'nook-shelf';
  shelf.position.set(x, y, z);
  // A slight turn toward the open front so the books read from the default camera.
  shelf.rotation.y = wallSign * 0.35;

  const box = (mat, bw, bh, bd, lx, ly, lz) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
    m.position.set(lx, ly, lz);
    shelf.add(m);
    return m;
  };

  // Local: X is into the room, Z is along the wall.
  box(mats.shelf, 0.03, h, along, wallSign * (depth / 2 - 0.015), 0, 0); // back
  box(mats.shelf, depth, h, 0.03, 0, 0, -along / 2 + 0.015);
  box(mats.shelf, depth, h, 0.03, 0, 0, along / 2 - 0.015);
  box(mats.shelfEdge, depth, 0.03, along, 0, h / 2 - 0.015, 0);
  box(mats.shelfEdge, depth, 0.03, along, 0, -h / 2 + 0.015, 0);
  box(mats.shelfEdge, depth - 0.02, 0.025, along - 0.02, -wallSign * 0.01, 0.02, 0);

  const books = [
    { i: 0, z: -0.18, y: -0.22, h: 0.22, t: 0.045 },
    { i: 1, z: -0.11, y: -0.20, h: 0.26, t: 0.04 },
    { i: 2, z: -0.05, y: -0.21, h: 0.24, t: 0.045 },
    { i: 3, z: 0.02, y: -0.19, h: 0.28, t: 0.04 },
    { i: 4, z: 0.10, y: -0.22, h: 0.22, t: 0.05 },
    { i: 5, z: -0.16, y: 0.20, h: 0.2, t: 0.045 },
    { i: 1, z: -0.09, y: 0.22, h: 0.24, t: 0.04 },
    { i: 0, z: -0.02, y: 0.19, h: 0.18, t: 0.045 },
    { i: 2, z: 0.06, y: 0.21, h: 0.22, t: 0.04 },
    { i: 4, z: 0.14, y: 0.18, h: 0.16, t: 0.05 },
  ];
  for (const b of books) {
    box(mats.books[b.i % mats.books.length], depth * 0.7, b.h, b.t, -wallSign * 0.02, b.y, b.z);
  }

  group.add(shelf);
}

function addBeanbag(THREE, group, mats, wallSign) {
  const pos = beanbagWorld(wallSign);
  const geo = new THREE.SphereGeometry(0.36, 8, 6);
  const bag = new THREE.Mesh(geo, mats.beanbag);
  bag.name = 'nook-beanbag';
  bag.scale.set(1.25, 0.62, 1.2);
  bag.position.set(pos.x, 0.22, pos.z);
  bag.rotation.y = 0.35 * wallSign;
  group.add(bag);
}

function addFloorPools(THREE, group, mats, wallSign, wallX) {
  // Soft-edged quads, so the colored wash doesn't look like hard rectangles.
  const tex = makePoolTexture(THREE);
  const specs = [
    { color: 0x8a5ae0, x: 0.48, z: 0.10, sx: 1.05, sz: 0.72, rot: 0.10, op: 0.62 },
    { color: 0xff9ac0, x: 0.58, z: 0.40, sx: 0.9, sz: 0.55, rot: -0.18, op: 0.5 },
    { color: 0xffd078, x: 0.52, z: -0.18, sx: 0.85, sz: 0.5, rot: 0.22, op: 0.48 },
    { color: 0x6aa0e8, x: 0.78, z: 0.22, sx: 0.7, sz: 0.45, rot: 0.04, op: 0.4 },
  ];
  const pools = [];
  for (const s of specs) {
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: s.color,
      transparent: true,
      opacity: s.op,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(s.sx, s.sz), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = s.rot;
    mesh.position.set(
      wallX - wallSign * s.x,
      0.025,
      NOOK.z + s.z,
    );
    mesh.userData.baseOpacity = s.op;
    mesh.name = 'nook-pool';
    group.add(mesh);
    pools.push(mesh);
  }
  return pools;
}

function makePoolTexture(THREE) {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  const half = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half + 0.5) / half;
      const dy = (y - half + 0.5) / half;
      const d = Math.sqrt(dx * dx + dy * dy);
      const a = Math.max(0, 1 - d);
      const i = (y * size + x) * 4;
      const s = a * a;
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = Math.round(s * 255);
    }
  }
  const format = THREE.RGBAFormat != null ? THREE.RGBAFormat : 1023;
  const tex = new THREE.DataTexture(data, size, size, format);
  tex.needsUpdate = true;
  if ('premultiplyAlpha' in tex) tex.premultiplyAlpha = false;
  return tex;
}

function countTriangles(root) {
  let n = 0;
  root.traverse((obj) => {
    const g = obj.geometry;
    if (!g) return;
    if (g.index) n += g.index.count / 3;
    else if (g.attributes && g.attributes.position) n += g.attributes.position.count / 3;
  });
  return n;
}

export default buildNook;
