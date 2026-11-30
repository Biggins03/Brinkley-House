/**
 * A.T.'s house shell — floors, stairs, rooms, and the hotspots I own.
 * Front wall is off (+Z, porch side). No real lights (Prims owns those).
 * Attic interior stays V's; this file only provides the roof, attic slab, and the stair hole.
 *
 * Live room ids follow the contract's short scheme (porch, couch, at-room, …).
 * Labels match hubs.json "room" names. Mesh names match hubs.json "object" names
 * so Compass can find them if she also wires hotspots.
 */
export default function install(ctx) {
  const { THREE, floors, registerHotspot, onReady, shapes } = ctx;
  const box = makeBoxFactory(THREE);
  const mats = makeMaterials(THREE);

  function mesh(parent, geo, mat, x, y, z, name) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = false;
    m.receiveShadow = false;
    if (name) m.name = name;
    parent.add(m);
    return m;
  }

  function makeGroup(THREE, parent, name, x = 0, y = 0, z = 0) {
    const g = new THREE.Group();
    g.name = name || '';
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }

  function addWalls(box, mats, group, wallMat, height, { windows = false, THREE } = {}) {
    // Sides
    mesh(group, box(WALL, height, D), mats.wallSide, -W / 2 + WALL / 2, height / 2, 0);
    mesh(group, box(WALL, height, D), mats.wallSide,  W / 2 - WALL / 2, height / 2, 0);
    // Back (−Z)
    mesh(group, box(W, height, WALL), wallMat, 0, height / 2, -D / 2 + WALL / 2);
    // Baseboards
    const bh = 0.08;
    mesh(group, box(W - WALL * 2, bh, 0.04), mats.trim, 0, bh / 2, -D / 2 + WALL + 0.02);
    mesh(group, box(0.04, bh, D - WALL), mats.trim, -W / 2 + WALL + 0.02, bh / 2, WALL / 2);
    mesh(group, box(0.04, bh, D - WALL), mats.trim,  W / 2 - WALL - 0.02, bh / 2, WALL / 2);
    // Front edge trim (open cutaway)
    mesh(group, box(W + 0.02, 0.08, 0.08), mats.trim, 0, 0.02, D / 2 - 0.02);

    if (windows && THREE) {
      addWindow(box, mats, group, -2.2, 1.35, -D / 2 + WALL + 0.01);
      addWindow(box, mats, group,  2.2, 1.35, -D / 2 + WALL + 0.01);
      addWindow(box, mats, group, -W / 2 + WALL + 0.01, 1.35, 0.85, true);
      addWindow(box, mats, group,  W / 2 - WALL - 0.01, 1.35, -1.1, true);
    }
  }

  function addWindow(box, mats, parent, x, y, z, side) {
    const w = side ? 0.04 : 0.7;
    const d = side ? 0.7 : 0.04;
    const frame = mesh(parent, box(side ? 0.06 : 0.78, 0.9, side ? 0.78 : 0.06), mats.trimDark, x, y, z);
    const pane = mesh(parent, box(w, 0.78, d), mats.windowNight, x + (side ? (x < 0 ? 0.02 : -0.02) : 0), y, z + (side ? 0 : 0.02));
    return { frame, pane };
  }

  function addSlabWithHole(box, mat, parent, name) {
    const y = -SLAB / 2;
    const hole = WELL;
    // Left of hole
    const leftW = hole.minX - (-W / 2);
    mesh(parent, box(leftW, SLAB, D), mat, -W / 2 + leftW / 2, y, 0, name + '-left');
    // Right of hole
    const rightW = W / 2 - hole.maxX;
    mesh(parent, box(rightW, SLAB, D), mat, hole.maxX + rightW / 2, y, 0, name + '-right');
    // Mid-back (behind hole)
    const midW = hole.maxX - hole.minX;
    const midX = (hole.minX + hole.maxX) / 2;
    const backD = hole.minZ - (-D / 2);
    mesh(parent, box(midW, SLAB, backD), mat, midX, y, -D / 2 + backD / 2, name + '-back');
    // Mid-front (in front of hole)
    const frontD = D / 2 - hole.maxZ;
    mesh(parent, box(midW, SLAB, frontD), mat, midX, y, hole.maxZ + frontD / 2, name + '-front');
  }

  function addStairs(THREE, box, mats, floors) {
    buildStairRun(THREE, box, mats, floors.basement, 0);
    buildStairRun(THREE, box, mats, floors.main, 0);
    addWellRails(box, mats, floors.main, 0);
    addWellRails(box, mats, floors.attic, 0);
    addStairPhotos(box, mats, floors.main);
  }

  function buildStairRun(THREE, box, mats, parent, y0) {
    const well = WELL;
    const runW = 0.68;
    const landingD = 0.64;
    const steps = 7;
    const midY = y0 + RISE / 2;
    const topY = y0 + RISE;
    const outerX = well.maxX - runW / 2 - 0.04;
    const innerX = well.minX + runW / 2 + 0.04;
    const zBottom = well.minZ + 0.08;
    const zLand = well.maxZ - landingD;

    // Flight 1: mid-room toward the open front, against the right wall.
    addFlight(THREE, box, mats, parent, {
      x: outerX, width: runW, steps,
      z0: zBottom, z1: zLand, y0, y1: midY,
    });
    // Mid landing at the front of the well.
    const landX = (well.minX + well.maxX) / 2;
    const landW = well.maxX - well.minX - 0.08;
    mesh(parent, box(landW, 0.05, landingD - 0.04), mats.woodLight, landX, midY - 0.025, well.maxZ - landingD / 2);

    // Flight 2: back toward mid-room on the inner side, arriving at the next floor.
    addFlight(THREE, box, mats, parent, {
      x: innerX, width: runW, steps,
      z0: zLand, z1: zBottom, y0: midY, y1: topY,
    });

    // Newel posts
    const postH = 0.85;
    mesh(parent, box(0.07, postH, 0.07), mats.trim, well.minX + 0.06, midY + postH / 2, well.maxZ - 0.06);
    mesh(parent, box(0.07, postH, 0.07), mats.trim, well.maxX - 0.06, midY + postH / 2, well.maxZ - 0.06);
    mesh(parent, box(0.07, 0.9, 0.07), mats.trim, well.minX + 0.06, y0 + 0.45, zBottom);
  }

  function addFlight(THREE, box, mats, parent, o) {
    const dy = (o.y1 - o.y0) / o.steps;
    const dz = (o.z1 - o.z0) / o.steps;
    const treadD = Math.max(0.12, Math.abs(dz) * 0.95);
    const treadH = 0.045;
    const geo = box(o.width, treadH, treadD);
    const riserGeo = box(o.width, Math.max(0.08, Math.abs(dy) - 0.01), 0.03);
    for (let i = 0; i < o.steps; i++) {
      const y = o.y0 + dy * (i + 1) - treadH / 2;
      const z = o.z0 + dz * (i + 0.5);
      mesh(parent, geo, mats.wood, o.x, y, z);
      mesh(parent, riserGeo, mats.woodDark, o.x, o.y0 + dy * i + Math.abs(dy) / 2, z - Math.sign(dz) * treadD / 2);
    }
    // Stringer along the wall side.
    const run = Math.hypot(o.z1 - o.z0, o.y1 - o.y0);
    const angle = Math.atan2(o.y1 - o.y0, o.z1 - o.z0);
    const str = new THREE.Mesh(box(0.05, 0.12, run), mats.woodDark);
    str.position.set(o.x + (o.x > 2.8 ? o.width / 2 - 0.03 : -o.width / 2 + 0.03), (o.y0 + o.y1) / 2, (o.z0 + o.z1) / 2);
    str.rotation.x = -angle;
    str.castShadow = false;
    parent.add(str);
  }

  function addWellRails(box, mats, parent, y) {
    const well = WELL;
    const h = 0.7;
    const t = 0.04;
    // Rails around the open well at floor level (three sides; the arrival side stays open).
    mesh(parent, box(t, h, well.maxZ - well.minZ), mats.trim, well.minX, y + h / 2, (well.minZ + well.maxZ) / 2);
    mesh(parent, box(well.maxX - well.minX, h, t), mats.trim, (well.minX + well.maxX) / 2, y + h / 2, well.maxZ);
    mesh(parent, box(t, h, well.maxZ - well.minZ - 0.5), mats.trim, well.maxX, y + h / 2, (well.minZ + well.maxZ) / 2 + 0.15);
  }

  function addStairPhotos(box, mats, parent) {
    // Visual hint for The Photo Gallery (no room id in hubs.json, so no hotspot).
    const z = 0.55;
    const x = W / 2 - WALL - 0.04;
    const frames = [
      { y: 1.38, col: mats.picture1 },
      { y: 1.02, col: mats.picture2 },
      { y: 0.66, col: mats.picture3 },
    ];
    frames.forEach((f) => {
      mesh(parent, box(0.04, 0.32, 0.38), mats.frame, x, f.y, z);
      mesh(parent, box(0.02, 0.24, 0.3), f.col, x - 0.02, f.y, z);
    });
  }

  function addBasement(THREE, box, mats, group, registerHotspot) {
    mesh(group, box(W, SLAB, D), mats.floorBase, 0, -SLAB / 2, 0, 'basement-floor');
    addWalls(box, mats, group, mats.wallBase, STORY, {});

    // Earth lips on the open front so the cutaway reads as ground.
    mesh(group, box(0.35, 2.4, 0.35), mats.earth, -W / 2 + 0.2, 1.15, D / 2 - 0.1);
    mesh(group, box(0.35, 2.4, 0.35), mats.earth,  W / 2 - 0.1, 1.15, D / 2 - 0.1);
    mesh(group, box(W + 0.4, 0.2, 0.4), mats.earthDark, 0, -0.16, D / 2 + 0.05);

    addComputerCorner(THREE, box, mats, group, registerHotspot);
    addGameMovie(THREE, box, mats, group, registerHotspot);
    addWorkbench(THREE, box, mats, group, registerHotspot);
    addKalshiCorner(THREE, box, mats, group, registerHotspot);
    addRocketPoster(box, mats, group, registerHotspot);
  }

  function addComputerCorner(THREE, box, mats, parent, registerHotspot) {
    // One hub: the whole corner (every desk, chair, and rug) opens the same
    // 'coding' room. registerHotspot does not support a multi-room picker, so
    // City Builder Coding is a second, clearly labeled board of its own.
    const corner = makeGroup(THREE, parent, 'computer corner', 0, 0, 0);
    mesh(corner, box(5.6, 0.02, 1.5), mats.rugBlue, -1.0, 0.015, 1.85);

    const people = [
      { id: 'billy', label: 'Billy', mat: mats.billy, soft: mats.billySoft, x: -3.20 },
      { id: 'at', label: 'A.T.', mat: mats.at, soft: mats.atSoft, x: -2.10 },
      { id: 'prims', label: 'Prims', mat: mats.prims, soft: mats.primsSoft, x: -1.00 },
      { id: 'v', label: 'V', mat: mats.v, soft: mats.vSoft, x: 0.10 },
      { id: 'compass', label: 'Compass', mat: mats.compass, soft: mats.compassSoft, x: 1.20 },
    ];

    const deskW = 0.92;
    const deskD = 0.52;
    const deskH = 0.74;
    const topGeo = box(deskW, 0.05, deskD);
    const legGeo = box(0.06, deskH - 0.05, 0.06);
    const monGeo = box(0.5, 0.32, 0.04);
    const standGeo = box(0.08, 0.14, 0.08);
    const seatGeo = box(0.38, 0.07, 0.38);
    const backGeo = box(0.38, 0.4, 0.06);
    const stemGeo = box(0.08, 0.34, 0.08);

    people.forEach((p) => {
      const desk = makeGroup(THREE, corner, `desk-${p.id}`, p.x, 0, 2.12);
      mesh(desk, topGeo, mats.deskWood, 0, deskH - 0.025, 0);
      mesh(desk, box(deskW, 0.03, 0.04), p.mat, 0, deskH + 0.005, deskD / 2 - 0.02);
      mesh(desk, legGeo, mats.woodDark, -deskW / 2 + 0.08, (deskH - 0.05) / 2, -deskD / 2 + 0.08);
      mesh(desk, legGeo, mats.woodDark,  deskW / 2 - 0.08, (deskH - 0.05) / 2, -deskD / 2 + 0.08);
      mesh(desk, legGeo, mats.woodDark, -deskW / 2 + 0.08, (deskH - 0.05) / 2,  deskD / 2 - 0.08);
      mesh(desk, legGeo, mats.woodDark,  deskW / 2 - 0.08, (deskH - 0.05) / 2,  deskD / 2 - 0.08);
      // Monitor faces +Z (open front / camera). Same screen on every desk
      // so A.T.'s station does not read as a different room.
      mesh(desk, monGeo, mats.screen, 0, deskH + 0.28, deskD / 2 - 0.08);
      mesh(desk, box(0.44, 0.26, 0.02), mats.screenCode, 0, deskH + 0.28, deskD / 2 - 0.055);
      mesh(desk, standGeo, mats.screen, 0, deskH + 0.07, deskD / 2 - 0.12);
      mesh(desk, box(0.16, 0.02, 0.12), mats.screen, 0, deskH + 0.01, deskD / 2 - 0.12);
      mesh(desk, box(0.07, 0.08, 0.07), p.soft, deskW / 2 - 0.16, deskH + 0.05, -0.08);
      const chair = makeGroup(THREE, desk, `chair-${p.id}`, 0, 0, -0.52);
      mesh(chair, seatGeo, p.mat, 0, 0.36, 0);
      mesh(chair, backGeo, p.soft, 0, 0.56, -0.16);
      mesh(chair, stemGeo, mats.chair, 0, 0.17, 0);
    });

    // One shared Coding room for the whole corner (any desk / chair / rug).
    registerHotspot(corner, { roomId: ROOM.coding.roomId, label: ROOM.coding.label });

    // Separate, clearly labeled board — the only door into City Builder Coding.
    // It is a child of the corner; raycast walks up and finds this hotspot first.
    const board = makeGroup(THREE, corner, 'city-builder-coding-sign', 1.95, 0, 2.05);
    mesh(board, box(0.08, 1.1, 0.08), mats.woodDark, 0, 0.55, 0);
    mesh(board, box(0.9, 0.62, 0.07), mats.at, 0, 1.28, 0);
    mesh(board, box(0.78, 0.4, 0.03), mats.screenCity, 0, 1.34, 0.04);
    mesh(board, box(0.08, 0.16, 0.02), mats.city, -0.24, 1.22, 0.06);
    mesh(board, box(0.1, 0.24, 0.02), mats.city2, -0.1, 1.26, 0.06);
    mesh(board, box(0.12, 0.12, 0.02), mats.city, 0.05, 1.20, 0.06);
    mesh(board, box(0.07, 0.2, 0.02), mats.city2, 0.2, 1.24, 0.06);
    mesh(board, box(0.82, 0.12, 0.04), mats.atSoft, 0, 1.04, 0.04);
    registerHotspot(board, { roomId: ROOM.cityCoding.roomId, label: ROOM.cityCoding.label });
  }

  function addGameMovie(THREE, box, mats, parent, registerHotspot) {
    // Movie screen on the back wall, a little left of center.
    const movie = makeGroup(THREE, parent, 'movie screen', -0.35, 0, 0);
    mesh(movie, box(2.2, 1.15, 0.08), mats.screen, 0, 1.2, -2.72);
    mesh(movie, box(2.0, 1.0, 0.02), mats.screenFace, 0, 1.2, -2.66);
    mesh(movie, box(0.7, 0.42, 0.7), mats.chair, -0.55, 0.25, 0.15);
    mesh(movie, box(0.7, 0.42, 0.7), mats.chair, 0.55, 0.25, 0.15);
    registerHotspot(movie, { roomId: ROOM.movie.roomId, label: ROOM.movie.label });

    // Arcade cabinet, left wall.
    const arcade = makeGroup(THREE, parent, 'arcade cabinet', -3.35, 0, -1.55);
    mesh(arcade, box(0.55, 1.15, 0.5), mats.screen, 0, 0.62, 0);
    mesh(arcade, box(0.5, 0.38, 0.04), mats.screenFace, 0.02, 0.95, 0.22);
    mesh(arcade, box(0.5, 0.08, 0.28), mats.wood, 0, 0.7, 0.12);
    mesh(arcade, box(0.08, 0.04, 0.08), mats.at, -0.1, 0.76, 0.18);
    mesh(arcade, box(0.08, 0.04, 0.08), mats.v, 0.1, 0.76, 0.18);
    registerHotspot(arcade, { roomId: ROOM.arcade.roomId, label: ROOM.arcade.label });

    // Game console + small TV on a stand, left wall toward mid.
    const con = makeGroup(THREE, parent, 'game console', -3.3, 0, -0.35);
    mesh(con, box(0.7, 0.35, 0.45), mats.wood, 0, 0.22, 0);
    mesh(con, box(0.28, 0.06, 0.2), mats.screen, 0.1, 0.44, 0.05, 'game console');
    mesh(con, box(0.64, 0.4, 0.06), mats.screen, 0, 0.85, -0.18);
    mesh(con, box(0.54, 0.32, 0.02), mats.screenFace, 0, 0.85, -0.14);
    registerHotspot(con, { roomId: ROOM.console.roomId, label: ROOM.console.label });
  }

  function addWorkbench(THREE, box, mats, parent, registerHotspot) {
    const bench = makeGroup(THREE, parent, 'workbench model city', 2.55, 0, -1.55);
    mesh(bench, box(1.7, 0.08, 0.85), mats.wood, 0, 0.72, 0);
    mesh(bench, box(0.08, 0.68, 0.08), mats.wood, -0.74, 0.34, -0.32);
    mesh(bench, box(0.08, 0.68, 0.08), mats.wood,  0.74, 0.34, -0.32);
    mesh(bench, box(0.08, 0.68, 0.08), mats.wood, -0.74, 0.34,  0.32);
    mesh(bench, box(0.08, 0.68, 0.08), mats.wood,  0.74, 0.34,  0.32);
    // Little model city on top
    mesh(bench, box(0.22, 0.35, 0.22), mats.city, -0.4, 0.94, -0.05);
    mesh(bench, box(0.16, 0.5, 0.16), mats.city2, -0.12, 1.01, 0.12);
    mesh(bench, box(0.28, 0.22, 0.2), mats.city, 0.18, 0.87, -0.1);
    mesh(bench, box(0.12, 0.4, 0.12), mats.city2, 0.4, 0.96, 0.1);
    mesh(bench, box(0.18, 0.18, 0.18), mats.city, 0.55, 0.85, -0.15);
    mesh(bench, box(1.2, 0.02, 0.5), mats.rugBlue, 0, 0.77, 0);
    registerHotspot(bench, { roomId: ROOM.city.roomId, label: ROOM.city.label });
  }

  function addKalshiCorner(THREE, box, mats, parent, registerHotspot) {
    const table = makeGroup(THREE, parent, 'card table dice', 0.15, 0, 0.35);
    mesh(table, box(0.9, 0.06, 0.9), mats.woodLight, 0, 0.58, 0);
    mesh(table, box(0.08, 0.55, 0.08), mats.wood, -0.36, 0.28, -0.36);
    mesh(table, box(0.08, 0.55, 0.08), mats.wood,  0.36, 0.28, -0.36);
    mesh(table, box(0.08, 0.55, 0.08), mats.wood, -0.36, 0.28,  0.36);
    mesh(table, box(0.08, 0.55, 0.08), mats.wood,  0.36, 0.28,  0.36);
    // Dice
    mesh(table, box(0.08, 0.08, 0.08), mats.dice, -0.12, 0.66, 0.08);
    mesh(table, box(0.07, 0.07, 0.07), mats.dice, 0.1, 0.655, -0.06);
    mesh(table, box(0.02, 0.02, 0.02), mats.dicePip, -0.12, 0.71, 0.08);
    registerHotspot(table, { roomId: ROOM.kalshi.roomId, label: ROOM.kalshi.label });

    const pig = makeGroup(THREE, parent, 'piggy bank', 0.7, 0, 0.35);
    mesh(pig, box(0.18, 0.12, 0.12), mats.pig, 0, 0.7, 0);
    mesh(pig, box(0.08, 0.08, 0.08), mats.pig, 0.12, 0.7, 0);
    mesh(pig, box(0.03, 0.05, 0.03), mats.pig, -0.1, 0.76, 0.04);
    mesh(pig, box(0.16, 0.02, 0.02), mats.woodDark, 0, 0.77, 0);
    registerHotspot(pig, { roomId: ROOM.paper.roomId, label: ROOM.paper.label });
  }

  function addRocketPoster(box, mats, parent, registerHotspot) {
    const poster = mesh(parent, box(0.7, 1.0, 0.04), mats.frame, 3.05, 1.45, -2.78, 'rocket poster');
    mesh(parent, box(0.6, 0.88, 0.02), mats.poster, 3.05, 1.45, -2.75);
    mesh(parent, box(0.08, 0.55, 0.02), mats.posterArt, 3.05, 1.3, -2.73);
    mesh(parent, box(0.16, 0.1, 0.02), mats.posterArt, 3.05, 1.62, -2.73);
    registerHotspot(poster, { roomId: ROOM.spacex.roomId, label: ROOM.spacex.label });
  }

  function addMain(THREE, box, mats, group, registerHotspot) {
    addSlabWithHole(box, mats.floorMain, group, 'main-floor');
    addWalls(box, mats, group, mats.wall, STORY, { windows: true, THREE });

    addLiving(THREE, box, mats, group, registerHotspot);
    addStudy(THREE, box, mats, group, registerHotspot);
    addKitchen(THREE, box, mats, group, registerHotspot);
    addSunroom(THREE, box, mats, group);
  }

  function addLiving(THREE, box, mats, parent, registerHotspot) {
    mesh(parent, box(2.5, 0.03, 1.85), mats.rug, -1.55, 0.025, 0.55);
    const couch = makeGroup(THREE, parent, 'couch', -1.55, 0, 0.15);
    mesh(couch, box(2.05, 0.42, 0.8), mats.couch, 0, 0.27, -0.35);
    mesh(couch, box(1.9, 0.28, 0.22), mats.cushion, 0, 0.62, -0.62);
    mesh(couch, box(0.22, 0.5, 0.8), mats.couch, -0.95, 0.45, -0.35);
    mesh(couch, box(0.22, 0.5, 0.8), mats.couch,  0.95, 0.45, -0.35);
    mesh(couch, box(0.9, 0.18, 0.6), mats.wood, 0, 0.16, 0.55);
    registerHotspot(couch, { roomId: ROOM.couch.roomId, label: ROOM.couch.label });

    const radio = makeGroup(THREE, parent, 'family radio', -0.35, 0, 0.7);
    mesh(radio, box(0.36, 0.16, 0.2), mats.radio, 0, 0.42, 0);
    mesh(radio, box(0.22, 0.1, 0.04), mats.radioFace, 0, 0.44, 0.1);
    mesh(radio, box(0.04, 0.18, 0.04), mats.trim, -0.14, 0.56, 0);
    mesh(radio, box(0.04, 0.18, 0.04), mats.trim,  0.14, 0.56, 0);
    registerHotspot(radio, { roomId: ROOM.radio.roomId, label: ROOM.radio.label });
  }

  function addStudy(THREE, box, mats, parent, registerHotspot) {
    const study = makeGroup(THREE, parent, 'at-study', -0.70, 0, -1.85);
    mesh(study, box(1.8, 0.03, 1.5), mats.rugBlue, 0, 0.02, 0);

    // Desk, a little in from the back wall.
    mesh(study, box(1.15, 0.06, 0.55), mats.deskWood, -0.15, 0.74, -0.15);
    mesh(study, box(0.07, 0.7, 0.07), mats.wood, -0.62, 0.35, -0.32);
    mesh(study, box(0.07, 0.7, 0.07), mats.wood,  0.32, 0.35, -0.32);
    mesh(study, box(0.07, 0.7, 0.07), mats.wood, -0.62, 0.35,  0.05);
    mesh(study, box(0.07, 0.7, 0.07), mats.wood,  0.32, 0.35,  0.05);
    mesh(study, box(0.36, 0.07, 0.36), mats.chair, -0.15, 0.4, 0.35);
    mesh(study, box(0.36, 0.38, 0.06), mats.at, -0.15, 0.6, 0.5);
    mesh(study, box(0.18, 0.22, 0.04), mats.screen, 0.2, 0.96, -0.32);
    mesh(study, box(0.14, 0.16, 0.02), mats.screenCode, 0.2, 0.96, -0.3);

    // Map wall on the back of the study (house back wall), two clickable halves.
    const maps = makeGroup(THREE, study, 'map wall', 0, 0, 0);
    const cities = makeGroup(THREE, maps, 'map-cities', -0.45, 1.35, -0.98);
    mesh(cities, box(0.95, 0.85, 0.05), mats.mapBoard, 0, 0, 0);
    mesh(cities, box(0.85, 0.75, 0.03), mats.mapSea, 0, 0, 0.02);
    mesh(cities, box(0.28, 0.22, 0.03), mats.mapLand, -0.18, 0.1, 0.04);
    mesh(cities, box(0.18, 0.3, 0.03), mats.mapLand2, 0.16, -0.05, 0.04);
    mesh(cities, box(0.12, 0.1, 0.03), mats.mapLand, 0.02, 0.2, 0.04);
    registerHotspot(cities, { roomId: ROOM.cities.roomId, label: ROOM.cities.label });

    const geo = makeGroup(THREE, maps, 'map-geopolitics', 0.50, 1.35, -0.98);
    mesh(geo, box(0.95, 0.85, 0.05), mats.mapBoard, 0, 0, 0);
    mesh(geo, box(0.85, 0.75, 0.03), mats.mapSea, 0, 0, 0.02);
    mesh(geo, box(0.34, 0.18, 0.03), mats.mapLand2, -0.12, 0.12, 0.04);
    mesh(geo, box(0.2, 0.28, 0.03), mats.mapLand, 0.18, -0.08, 0.04);
    mesh(geo, box(0.14, 0.1, 0.03), mats.mapLand, -0.22, -0.18, 0.04);
    registerHotspot(geo, { roomId: ROOM.geo.roomId, label: ROOM.geo.label });

    // Record player (music). Cities / Geopolitics are not both in hubs; music is not in hubs.json.
    const player = makeGroup(THREE, study, 'record player', 0.7, 0, 0.15);
    mesh(player, box(0.4, 0.12, 0.4), mats.recordBase, 0, 0.4, 0);
    mesh(player, box(0.42, 0.04, 0.42), mats.woodDark, 0, 0.32, 0);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.015, 16), mats.recordDisc);
    disc.position.set(0, 0.47, 0);
    disc.castShadow = false;
    player.add(disc);
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.016, 10), mats.recordLabel);
    label.position.set(0, 0.478, 0);
    player.add(label);
    mesh(player, box(0.02, 0.02, 0.18), mats.trim, 0.1, 0.49, -0.02);
    registerHotspot(player, { roomId: ROOM.music.roomId, label: ROOM.music.label });
  }

  function addKitchen(THREE, box, mats, parent, registerHotspot) {
    // Counters along the back wall, stopping short of the stair well.
    mesh(parent, box(2.5, 0.7, 0.7), mats.counter, 1.85, 0.41, -2.45);
    mesh(parent, box(2.55, 0.06, 0.75), mats.counterTop, 1.85, 0.78, -2.45);
    mesh(parent, box(0.7, 0.7, 1.15), mats.counter, 3.35, 0.41, -1.7);
    mesh(parent, box(0.75, 0.06, 1.2), mats.counterTop, 3.35, 0.78, -1.7);

    const fridge = makeGroup(THREE, parent, 'kitchen fridge', 3.35, 0, -0.85);
    mesh(fridge, box(0.62, 1.35, 0.58), mats.fridge, 0, 0.73, 0);
    mesh(fridge, box(0.04, 1.1, 0.5), mats.fridgeFace, -0.32, 0.75, 0);
    mesh(fridge, box(0.03, 0.2, 0.03), mats.trimDark, -0.35, 0.85, 0.15);
    mesh(fridge, box(0.5, 0.02, 0.5), mats.trim, 0, 1.42, 0);
    registerHotspot(fridge, { roomId: ROOM.fridge.roomId, label: ROOM.fridge.label });

    mesh(parent, box(0.7, 1.5, 0.06), mats.door, 0.55, 0.81, -2.88, 'back-door');
  }

  function addSunroom(THREE, box, mats, parent) {
    // Breakfast nook for Billy, front-center, open to the porch light. No hotspot of its own.
    const sun = makeGroup(THREE, parent, 'sunroom breakfast', 0.35, 0, 1.7);
    mesh(sun, box(1.6, 0.03, 1.35), mats.rugSun, 0, 0.02, 0);
    mesh(sun, box(0.7, 0.06, 0.7), mats.woodLight, 0, 0.58, 0);
    mesh(sun, box(0.07, 0.55, 0.07), mats.wood, -0.26, 0.28, -0.26);
    mesh(sun, box(0.07, 0.55, 0.07), mats.wood,  0.26, 0.28, -0.26);
    mesh(sun, box(0.07, 0.55, 0.07), mats.wood, -0.26, 0.28,  0.26);
    mesh(sun, box(0.07, 0.55, 0.07), mats.wood,  0.26, 0.28,  0.26);
    mesh(sun, box(0.28, 0.08, 0.28), mats.billy, -0.45, 0.36, 0.15);
    mesh(sun, box(0.28, 0.22, 0.06), mats.billySoft, -0.55, 0.5, 0.15);
    mesh(sun, box(0.28, 0.08, 0.28), mats.wood, 0.45, 0.36, -0.1);
    mesh(sun, box(0.28, 0.22, 0.06), mats.woodLight, 0.55, 0.5, -0.1);
    mesh(sun, box(0.1, 0.08, 0.1), mats.mug, 0.08, 0.65, 0.08);
    mesh(sun, box(0.08, 0.05, 0.08), mats.vSoft, -0.08, 0.64, -0.06);
  }

  function addAtticShell(THREE, box, mats, group) {
    addSlabWithHole(box, mats.floorAttic, group, 'attic-floor');
    mesh(group, box(W + 0.02, 0.08, 0.08), mats.trim, 0, 0.02, D / 2 - 0.02);

    // Side walls up to the eaves (same heights as the placeholder V already built against).
    mesh(group, box(WALL, EAVE_Y, D), mats.wallSide, -W / 2 + WALL / 2, EAVE_Y / 2, 0);
    mesh(group, box(WALL, EAVE_Y, D), mats.wallSide,  W / 2 - WALL / 2, EAVE_Y / 2, 0);

    // Back gable (−Z): rectangle + triangle, so V's round window can sit on it.
    const gable = new THREE.Shape();
    gable.moveTo(-W / 2, 0);
    gable.lineTo(W / 2, 0);
    gable.lineTo(W / 2, EAVE_Y);
    gable.lineTo(0, RIDGE_Y);
    gable.lineTo(-W / 2, EAVE_Y);
    gable.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gable, { depth: WALL, bevelEnabled: false, steps: 1 });
    const gableMesh = new THREE.Mesh(gableGeo, mats.wall);
    gableMesh.position.set(0, 0, -D / 2);
    gableMesh.name = 'attic-back-gable';
    gableMesh.castShadow = false;
    group.add(gableMesh);

    // Roof: two slopes, ridge runs front-to-back (along Z).
    const overhangX = 0.3;
    const overhangZ = 0.18;
    const span = W / 2 + overhangX;
    const rise = RIDGE_Y - EAVE_Y;
    const slopeLen = Math.hypot(span, rise);
    const angle = Math.atan2(rise, span);

    function addSlope(sign) {
      const m = new THREE.Mesh(box(slopeLen + 0.06, 0.12, D + overhangZ * 2), mats.roof);
      m.position.set(sign * (span / 2), EAVE_Y + rise / 2, 0);
      m.rotation.z = -sign * angle;
      m.name = sign < 0 ? 'roof-left' : 'roof-right';
      m.castShadow = false;
      group.add(m);
    }
    addSlope(-1);
    addSlope(1);

    function barge(sign) {
      const m = new THREE.Mesh(box(slopeLen + 0.02, 0.08, 0.08), mats.trim);
      m.position.set(sign * (span / 2), EAVE_Y + rise / 2, D / 2 + 0.02);
      m.rotation.z = -sign * angle;
      m.castShadow = false;
      group.add(m);
    }
    barge(-1);
    barge(1);

    // Little chimney on the right slope (same place as the placeholder).
    mesh(group, box(0.36, 0.7, 0.36), mats.trim, 2.1, RIDGE_Y - 0.15, -1.3);
    mesh(group, box(0.44, 0.1, 0.44), mats.roof, 2.1, RIDGE_Y + 0.22, -1.3);
  }

  function addOutside(THREE, box, mats, group, registerHotspot) {
    mesh(group, box(9.2, 0.18, 7.2), mats.plinth, 0, -2.75, 0, 'plinth');

    // Side and back grass at main-floor level; front-center is open so the basement shows.
    mesh(group, box(16, 0.1, 5.2), mats.grass, 0, -0.05, -5.5, 'grass-back');
    mesh(group, box(4, 0.1, 6), mats.grassSide, -6, -0.05, 0, 'grass-left');
    mesh(group, box(4, 0.1, 6), mats.grassSide,  6, -0.05, 0, 'grass-right');
    mesh(group, box(4, 0.1, 5), mats.grassSide, -6, -0.05, 5.5, 'grass-front-left');
    mesh(group, box(4, 0.1, 5), mats.grassSide,  6, -0.05, 5.5, 'grass-front-right');

    // Porch at the open front (+Z). Slim deck and a lintel only — a solid
    // roof slab would hide the cutaway of the main floor and basement.
    mesh(group, box(6.2, 0.1, 1.6), mats.porch, 0, 0.05, D / 2 + 0.85, 'porch-deck');
    mesh(group, box(0.16, 2.2, 0.16), mats.post, -2.8, 1.1, D / 2 + 1.5);
    mesh(group, box(0.16, 2.2, 0.16), mats.post,  2.8, 1.1, D / 2 + 1.5);
    mesh(group, box(6.0, 0.1, 0.14), mats.trim, 0, 2.22, D / 2 + 1.5, 'porch-lintel');

    const swing = makeGroup(THREE, group, 'porch swing', 0, 0, D / 2 + 1.15);
    mesh(swing, box(1.25, 0.07, 0.48), mats.woodLight, 0, 0.85, 0);
    mesh(swing, box(1.2, 0.22, 0.07), mats.cushion, 0, 0.98, -0.18);
    mesh(swing, box(0.07, 0.28, 0.48), mats.woodLight, -0.59, 1.0, 0);
    mesh(swing, box(0.07, 0.28, 0.48), mats.woodLight,  0.59, 1.0, 0);
    mesh(swing, box(0.04, 0.85, 0.04), mats.trim, -0.52, 1.3, 0);
    mesh(swing, box(0.04, 0.85, 0.04), mats.trim,  0.52, 1.3, 0);
    registerHotspot(swing, { roomId: ROOM.porch.roomId, label: ROOM.porch.label });

    const mail = makeGroup(THREE, group, 'front mailbox', 4.15, 0, D / 2 + 0.85);
    mesh(mail, box(0.08, 0.85, 0.08), mats.post, 0, 0.42, 0);
    mesh(mail, box(0.28, 0.22, 0.18), mats.fridge, 0, 0.95, 0);
    mesh(mail, box(0.3, 0.04, 0.2), mats.v, 0, 1.07, 0);
    mesh(mail, box(0.04, 0.1, 0.02), mats.trimDark, 0, 0.95, 0.1);
    registerHotspot(mail, { roomId: ROOM.mailbox.roomId, label: ROOM.mailbox.label });
  }

  addBasement(THREE, box, mats, floors.basement, registerHotspot);
  addMain(THREE, box, mats, floors.main, registerHotspot);
  addAtticShell(THREE, box, mats, floors.attic);
  addOutside(THREE, box, mats, floors.outside, registerHotspot);
  addStairs(THREE, box, mats, floors);

  // V fills shapes.at during her install. Park the globe on the study desk
  // once every module has run — onReady fires after that, so no first-tick wait.
  if (typeof onReady === 'function') {
    onReady(() => {
      const g = shapes && shapes.at;
      if (!g) return;
      floors.main.add(g);
      g.position.set(-0.85, 0.98, -2.00);
      g.userData.restY = 0.98;
    });
  }
}

const W = 8;
const D = 6;
const WALL = 0.12;
const STORY = 2.5;
const SLAB = 0.12;
const RISE = STORY + SLAB; // 2.62
const EAVE_Y = 0.62;
const RIDGE_Y = 2.32;

// Front-right stairwell. Kept off the left attic so V's hammock stays clear.
const WELL = { minX: 2.12, maxX: 3.80, minZ: 0.88, maxZ: 2.92 };

const ROOM = {
  porch: { roomId: 'porch', label: "Billy's Porch" },
  couch: { roomId: 'couch', label: 'The Couch' },
  fridge: { roomId: 'daily-hunches', label: 'Daily Hunches' },
  mailbox: { roomId: 'x-posts', label: 'X Posts' },
  console: { roomId: 'overwatch', label: 'Overwatch' },
  arcade: { roomId: 'world-of-warcraft', label: 'World of Warcraft' },
  movie: { roomId: 'movie-room', label: 'The Movie Room' },
  city: { roomId: 'city-builder', label: 'City Builder' },
  coding: { roomId: 'coding', label: 'Coding' },
  cityCoding: { roomId: 'city-builder-coding', label: 'City Builder Coding' },
  kalshi: { roomId: 'kalshi', label: 'Kalshi' },
  paper: { roomId: 'paper-trail', label: 'Paper Trail' },
  spacex: { roomId: 'spacex', label: 'SpaceX, Elon & Tesla' },
  radio: { roomId: 'grok-bot', label: 'Grok Bot' },
  cities: { roomId: 'cities', label: 'Cities' },
  geo: { roomId: 'geopolitics', label: 'Geopolitics' },
  music: { roomId: 'music', label: 'Music' },
};

function makeBoxFactory(THREE) {
  const cache = new Map();
  return (w, h, d) => {
    const k = `${w.toFixed(4)}|${h.toFixed(4)}|${d.toFixed(4)}`;
    let g = cache.get(k);
    if (!g) {
      g = new THREE.BoxGeometry(w, h, d);
      cache.set(k, g);
    }
    return g;
  };
}

function makeMaterials(THREE) {
  const L = (color, extras) => new THREE.MeshLambertMaterial({ color, ...(extras || {}) });
  return {
    wall: L(0xead9c4),
    wallSide: L(0xe4d0b8),
    wallBase: L(0xe8d3b5),
    trim: L(0xd8c4a8),
    trimDark: L(0xc4ae90),
    floorBase: L(0x8a6a4e),
    floorMain: L(0xc4a07a),
    floorAttic: L(0xd0a878),
    floorNook: L(0xd8b48a),
    roof: L(0xc45c48),
    earth: L(0x7a4e34),
    earthDark: L(0x5c3a26),
    plinth: L(0xb08a62),
    grass: L(0x6e8a58),
    grassSide: L(0x7fa86a),
    porch: L(0xb08a62),
    post: L(0xd8c4a8),
    couch: L(0xd4785a),
    cushion: L(0xe89050),
    wood: L(0x7a5a45),
    woodDark: L(0x5c4030),
    woodLight: L(0xc4a07a),
    fridge: L(0xe8ece8),
    fridgeFace: L(0xd8dcd8),
    counter: L(0x7a5a45),
    counterTop: L(0xd8d0c4),
    screen: L(0x1a1a24),
    screenFace: L(0x2a2a38, { emissive: 0x1a3048, emissiveIntensity: 0.55 }),
    screenCode: L(0x15202a, { emissive: 0x2a6a7a, emissiveIntensity: 0.65 }),
    screenCity: L(0x1a2430, { emissive: 0x3a5a8a, emissiveIntensity: 0.6 }),
    chair: L(0x4a4a58),
    city: L(0x8aa0b8),
    city2: L(0xc4b49a),
    rug: L(0xc46a58),
    rugBlue: L(0x6a7ea8),
    rugSun: L(0xe8d4a8),
    door: L(0x8a5a3a),
    mapBoard: L(0xc4b080),
    mapSea: L(0x5a8aaa),
    mapLand: L(0x6a9a6a),
    mapLand2: L(0x8aaa6a),
    recordBase: L(0x3a3030),
    recordDisc: L(0x2a2038, { emissive: 0x1a1028, emissiveIntensity: 0.2 }),
    recordLabel: L(0xd4b070),
    dice: L(0xf0ece4),
    dicePip: L(0x2a2a30),
    pig: L(0xe890a0),
    poster: L(0x1a2440, { emissive: 0x102038, emissiveIntensity: 0.25 }),
    posterArt: L(0xc45c40, { emissive: 0x6a2018, emissiveIntensity: 0.3 }),
    radio: L(0x5a4038),
    radioFace: L(0xd8c4a0),
    glass: L(0xc8dce8, { emissive: 0x8ab0c4, emissiveIntensity: 0.2 }),
    windowNight: L(0x1a2038, { emissive: 0x243050, emissiveIntensity: 0.35 }),
    frame: L(0xb08a62),
    picture1: L(0x7a9ab0),
    picture2: L(0xc4a070),
    picture3: L(0x8a6aa0),
    deskWood: L(0x6e5040),
    mug: L(0xe8e4dc),
    billy: L(0xd8d8dc),
    billySoft: L(0xc4c4c8),
    at: L(0x4a7ab8),
    atSoft: L(0x6a96c8),
    prims: L(0x7a5aa8),
    primsSoft: L(0x9a7ac4),
    v: L(0xe07a38),
    vSoft: L(0xe89858),
    compass: L(0x4a9a62),
    compassSoft: L(0x6ab87a),
  };
}
