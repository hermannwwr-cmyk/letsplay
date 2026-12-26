/* Little Lift: the buildings.
   Four places to run the lift in: Sunny Flats (always open), the Shopping Mall, the Hotel and the Space Tower, which open
   as trips are finished (LL.save.trips). Each entry of LL.BUILDINGS is a plain description plus a few functions that add
   its parts to the mesh builders (world.js makes the shell every building shares: floors, walls, our shaft, the two
   shafts for friends' lifts, doors and number plates): what stands on the landings, the lobby, the room on the right, the
   roof and the ground around it; its people, its named friends, its little animal or robot, its sky and its picture. */
(function () {
  'use strict';
  const LL = window.LL, P = LL.P;

  // ---------- the layout every building shares (world units; x to the right, y up, z towards the camera) ----------
  const LAY = LL.LAY = {
    X0: -6.5, X1: 16.2,                    // the building's ends
    SH0: 2.0, SH1: 5.6,                    // our shaft
    FR: [{ cx: 7.55, x0: 5.75, x1: 9.35 }, { cx: 11.3, x0: 9.5, x1: 13.1 }],   // the friends' shafts
    ZB: -1.7, ZF: 1.7,                     // the back wall (its face) and the floors' front edge
    DOOR_X: -3.9,                          // the front door people come out of
    WIN_X: -1.7,                           // the landing window (it shows while playing)
    SIGN_X: -0.15,                         // the floor number (where the shaft's wall never hides it from the play camera)
    RX: 14.7,                              // the middle of the room on the right
    DW: 0.78,                              // half the width of the lift doorway
  };
  const { X0, X1, SH0, ZB, ZF, DOOR_X, WIN_X, RX } = LAY;
  const FH = LL.FH;
  const T = Math.PI * 2;

  // ---------- small shared pieces ----------
  // b: the painted parts, g: the glass that glows at night, n: signs and lamps that keep their colour in the dark
  const disc = (b, r, h, seg, col, x, y, z) => b.cyl(r, r, h, seg, col, x, y - h / 2, z, Math.PI / 2, 0);   // a round plate facing the camera, its middle at (x, y, z)
  function door(b, col, frame, y, w = 1.22) {
    b.box(w + 0.28, 2.45, 0.1, frame, DOOR_X, y, ZB + 0.04);
    b.box(w, 2.25, 0.08, col, DOOR_X, y, ZB + 0.1);
  }
  function windowAt(b, g, x, y, w, h, frame, sill) {
    b.box(w + 0.26, h + 0.25, 0.1, frame, x, y, ZB + 0.04);
    g.box(w, h, 0.04, '#ffffff', x, y + 0.12, ZB + 0.1);
    b.box(w, 0.07, 0.06, frame, x, y + 0.12 + h * 0.48, ZB + 0.13); b.box(0.07, h, 0.06, frame, x, y + 0.12, ZB + 0.13);
    if (sill) b.box(w + 0.46, 0.1, 0.3, sill, x, y - 0.05, ZB + 0.2);
  }
  function potPlant(b, x, y, z, pot, leaf, s = 1) {
    b.cyl(0.34 * s, 0.26 * s, 0.5 * s, 8, pot, x, y, z); b.ball(0.55 * s, leaf, x, y + 0.85 * s, z, 1, 1, 1.15, 1);
  }
  function rail(b, y, col) {
    b.box(X1 - 13.5, 0.1, 0.1, col, RX, y + 1.0, ZF - 0.08);
    for (let i = 0; i < 4; i++) b.box(0.06, 1.0, 0.06, col, 13.6 + i * 0.75, y, ZF - 0.08);
  }
  function palm(b, x, y, z, s) {
    b.cyl(0.14 * s, 0.24 * s, 2.0 * s, 6, '#b98a55', x, y, z, 0, 0.08); b.cyl(0.11 * s, 0.15 * s, 1.6 * s, 6, '#c79a63', x - 0.2 * s, y + 1.9 * s, z, 0, 0.12);
    for (let i = 0; i < 6; i++) { const a = i / 6 * T; b.add(LEAF, i % 2 ? '#4fae5e' : '#62c06c', x - 0.3 * s + Math.cos(a) * 0.85 * s, y + 3.45 * s, z + Math.sin(a) * 0.85 * s, -a, 0, -0.42, 1.0 * s, 0.12 * s, 0.34 * s); }
    b.ball(0.13 * s, '#9b6238', x - 0.15 * s, y + 3.3 * s, z + 0.2 * s, 0); b.ball(0.13 * s, '#9b6238', x - 0.45 * s, y + 3.3 * s, z + 0.15 * s, 0);
  }
  const LEAF = new THREE.IcosahedronGeometry(1, 0);
  const HALF = new THREE.SphereGeometry(1, 16, 5, 0, T, 0, T / 4);        // a dome, its flat side on the ground
  function parasol(b, x, y, z, c1, c2, s = 1) {
    b.cyl(0.05 * s, 0.05 * s, 2.0 * s, 5, '#e9e4ee', x, y, z);
    b.cyl(0.05 * s, 1.15 * s, 0.5 * s, 8, c1, x, y + 1.8 * s, z); b.cyl(0.02 * s, 0.6 * s, 0.28 * s, 8, c2, x, y + 2.05 * s, z);
  }
  function tree(b, x, z, s, col) {
    b.cyl(0.22 * s, 0.3 * s, 2.2 * s, 6, '#9b6238', x, 0, z);
    b.ball(1.6 * s, col, x, 2.6 * s, z, 1); b.ball(1.2 * s, LL.light(col, 0.12), x - 0.6 * s, 3.3 * s, z + 0.3 * s, 1);
  }
  function teddy(b, x, y, z, s, c) {
    b.ball(0.2 * s, c, x, y + 0.2 * s, z, 1); b.ball(0.15 * s, c, x, y + 0.46 * s, z + 0.02, 1);
    b.ball(0.06 * s, c, x - 0.11 * s, y + 0.58 * s, z, 0); b.ball(0.06 * s, c, x + 0.11 * s, y + 0.58 * s, z, 0);
    b.ball(0.07 * s, '#ffe6c4', x, y + 0.42 * s, z + 0.12 * s, 0);
  }
  function suitcase(b, x, y, z, c, s = 1) {
    b.box(0.6 * s, 0.42 * s, 0.24 * s, c, x, y, z); b.box(0.2 * s, 0.07 * s, 0.05 * s, LL.dark(c, 0.3), x, y + 0.42 * s, z);
    b.box(0.07 * s, 0.43 * s, 0.25 * s, LL.dark(c, 0.18), x - 0.17 * s, y, z); b.box(0.07 * s, 0.43 * s, 0.25 * s, LL.dark(c, 0.18), x + 0.17 * s, y, z);
  }
  // far paper blocks with rows of windows, and the hills behind everything
  function farBlock(b, x, z, w, h, col) {
    b.box(w, h, 6, col, x, 0, z); b.box(w + 0.4, 0.5, 6.4, LL.dark(col, 0.12), x, h, z);
    for (let fy = 2; fy < h - 1; fy += 3) for (let fx = -w / 2 + 1.5; fx < w / 2 - 1; fx += 2.4) b.box(1.1, 1.2, 0.1, '#a7cfe2', x + fx, fy, z + 3.02);
  }
  function hills(b, near, far, flat = 1) {
    for (let layer = 0; layer < 2; layer++) {
      const z = layer ? -70 : -95, col = layer ? near : far, n = 16;
      for (let i = 0; i < n; i++) {
        const x = -270 + i * (540 / n) + (layer ? 12 : 0), r = 22 + ((i * 37) % 13) + layer * 4;
        b.ball(r, col, x, -r * 0.45 * flat, z, 1, 1.6, flat, 0.3);
      }
    }
  }
  const field = (b, col) => b.box(640, 0.2, 520, col, 0, -0.2, 40);
  function greenGround(b) {
    field(b, P.grass);
    for (let i = 0; i < 60; i++) { const x = -46 + ((i * 53) % 92), z = 11 + ((i * 29) % 40); b.ball(0.18, ['#ff8fab', '#fff6e0', '#ffd45c', '#c9a3ff'][i % 4], x, 0.12, z, 0); }
    [[-12, 3, 1.1, '#58b96a'], [-17, -3, 1.3, '#4fae5e'], [21, 3, 1.0, '#62c06c'], [25.5, -4, 1.4, '#4fae5e'], [-24, 6, 1, '#62c06c'], [32, 5, 1.1, '#58b96a'],
      [-30, -10, 1.6, '#4fae5e'], [38, -12, 1.5, '#58b96a'], [-12, -14, 1.2, '#62c06c'], [22, -15, 1.3, '#4fae5e'], [-9.6, 9, 0.8, '#6fc45a'], [18.8, 9.5, 0.8, '#6fc45a']].forEach((t) => tree(b, ...t));
    for (let i = 0; i < 10; i++) { const x = -30 + i * 7.4 + ((i * 7) % 3); if (x > -10 && x < 19.5) continue; b.ball(1.1, i % 2 ? '#5aa848' : '#6fc45a', x, 0.5, 8.4, 1, 1.3, 0.8, 1); }
  }
  function car(b, x, z, col, ry = 0) {
    const c = Math.cos(ry), s = Math.sin(ry), at = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
    b.box(3.0, 0.62, 1.4, col, x, 0.32, z, ry); b.box(1.7, 0.58, 1.24, LL.light(col, 0.3), x - 0.1 * c, 0.94, z + 0.1 * s, ry); b.box(1.5, 0.4, 1.28, '#a7cfe2', x - 0.1 * c, 1.02, z + 0.1 * s, ry);
    for (const dx of [-0.95, 0.95]) for (const dz of [-0.62, 0.62]) { const [wx, wz] = at(dx, dz); b.ball(0.32, '#3a2a3c', wx, 0.32, wz, 1, 1, 1, 0.5); }
  }

  const SKIN = ['#f6d3b3', '#e8b48e', '#c98a5e', '#9a6644', '#f3c9a2'];
  const HAIR = ['#3b2a20', '#6b4423', '#c9873d', '#1f1a24', '#a35a2e', '#e9d9c2'];

  // ======================================================= Sunny Flats
  const PASTEL = ['#fff0d6', '#ffe0d6', '#e4f3dc', '#ebe2f7', '#dcf0fa', '#fff3c4', '#ffe2ec', '#e2f4ec', '#f8e6cf'];
  const BRIGHT = ['#ff6b5c', '#19a79b', '#5d73e8', '#f5a623', '#8e62c8', '#5aa848', '#ff8fab', '#3d9de0', '#c58a55'];
  const flats = {
    id: 'flats', name: 'Sunny Flats', the: 'the flats', floors: 20, trips: 0,
    wall: (f) => PASTEL[(f - 1) % 9], door: (f) => BRIGHT[(f - 1) % 9],
    slab: '#ead3ae', slabTop: '#f6ead2', rim: '#c9a676', side: '#f3ead9', frame: '#a99bc4', rails: '#b9acd0', end: '#f6e7cd', back: '#efdcbc', post: '#f1e4cc', panel: ['#e4dcef', '#b9acd0', '#cfc3e0'],
    roofH: 4.6,
    landing(b, g, n, f, y) {
      const wall = this.wall(f), dc = this.door(f), W2 = LL.dark(wall, 0.18);
      door(b, dc, W2, y);
      b.box(0.98, 0.9, 0.04, LL.light(dc, 0.18), DOOR_X, y + 1.15, ZB + 0.15);
      b.ball(0.07, '#ffd45c', DOOR_X + 0.42, y + 1.05, ZB + 0.18, 0);
      b.box(1.3, 0.03, 0.7, LL.dark(dc, 0.25), DOOR_X, y + 0.02, ZB + 0.5);
      potPlant(b, -5.7, y, -1.1, ['#e98a5e', '#5d9de0', '#ffcf4a'][f % 3], f % 2 ? '#4fae5e' : '#62c06c');
      if (f % 3 === 0) b.ball(0.12, '#ff8fab', -5.5, y + 1.25, -0.75, 0);
      windowAt(b, g, WIN_X, y + 1.0, 1.44, 1.2, LL.dark(wall, 0.2), LL.dark(wall, 0.12));
      // each landing a little different: a shoe rack, a scooter, a bench with a cushion, flowers on the sill
      if (f % 4 === 0) { b.box(0.9, 0.35, 0.36, '#c58a55', WIN_X, y, -1.35); b.box(0.32, 0.12, 0.18, '#ff6b5c', WIN_X - 0.2, y + 0.35, -1.35); b.box(0.32, 0.12, 0.18, '#5d73e8', WIN_X + 0.22, y + 0.35, -1.35); }
      else if (f % 4 === 1) { b.box(0.9, 0.06, 0.22, '#19a79b', WIN_X, y + 0.12, -1.3); b.cyl(0.04, 0.04, 0.9, 5, '#9a8cae', WIN_X + 0.4, y + 0.12, -1.3); b.box(0.36, 0.06, 0.08, '#9a8cae', WIN_X + 0.4, y + 1.0, -1.3); }
      else if (f % 4 === 2) { b.box(1.3, 0.1, 0.4, '#c58a55', WIN_X, y + 0.36, -1.35); b.box(0.1, 0.36, 0.34, '#9b6238', WIN_X - 0.5, y, -1.35); b.box(0.1, 0.36, 0.34, '#9b6238', WIN_X + 0.5, y, -1.35); b.box(0.42, 0.2, 0.3, dc, WIN_X - 0.3, y + 0.46, -1.35); }
      else for (let i = 0; i < 4; i++) b.ball(0.12, ['#ff6b5c', '#ffd45c', '#ff8fab', '#c9a3ff'][(i + f) % 4], WIN_X - 0.6 + i * 0.4, y + 1.12, ZB + 0.28, 0);
    },
    // paper pictures on the back walls of the friends' shafts: balloons and clouds
    mural(b, n, f, y, x, i) {
      if ((f + i * 2) % 4 === 1) { const c = BRIGHT[(f + i * 4) % 9]; disc(b, 0.72, 0.05, 14, c, x, y + 1.7, -1.76); b.box(0.36, 1.36, 0.06, LL.light(c, 0.45), x, y + 1.02, -1.77); b.box(0.42, 0.3, 0.06, '#c58a55', x, y + 0.42, -1.77); for (const s of [-1, 1]) b.box(0.03, 0.4, 0.05, '#9b6238', x + s * 0.2, y + 0.7, -1.77, 0, 0, -s * 0.3); }
      else if ((f + i * 2) % 4 === 3) { disc(b, 0.42, 0.05, 12, '#ffffff', x - 0.1, y + 1.3, -1.76); disc(b, 0.32, 0.05, 12, '#ffffff', x - 0.55, y + 1.18, -1.77); disc(b, 0.34, 0.05, 12, '#ffffff', x + 0.38, y + 1.18, -1.77); b.box(1.0, 0.34, 0.05, '#ffffff', x - 0.1, y + 0.86, -1.77); }
    },
    lobby(b, g) {
      for (let r = 0; r < 3; r++) for (let q = 0; q < 5; q++) b.box(0.5, 0.36, 0.08, ['#ff8f6b', '#5d9de0', '#ffcf4a', '#6fc45a', '#c77dff'][(r + q) % 5], -5.2 + q * 0.58, 0.9 + r * 0.44, ZB + 0.06);
      windowAt(b, g, WIN_X, 1.0, 1.44, 1.2, LL.dark(this.wall(1), 0.2), LL.dark(this.wall(1), 0.12));
      b.box(1.8, 0.12, 0.5, '#c58a55', WIN_X, 0.42, -1.3); b.box(0.12, 0.42, 0.4, '#9b6238', WIN_X - 0.7, 0, -1.3); b.box(0.12, 0.42, 0.4, '#9b6238', WIN_X + 0.7, 0, -1.3);
      potPlant(b, 0.7, 0, -1.2, '#e98a5e', '#4fae5e', 0.9);
      canopy(b, P.coral, '#e8d6b4');
    },
    room(b, g, n, f, y) {
      const wall = this.wall(f);
      windowAt(b, g, RX, y + 0.9, 1.84, 1.36, LL.dark(wall, 0.15));
      rail(b, y, '#ffffff');
      b.box(1.2, 0.3, 0.3, '#c58a55', RX - 0.5, y + 1.1, ZF - 0.1);
      for (let i = 0; i < 3; i++) b.ball(0.13, ['#ff6b5c', '#ffd45c', '#ff8fab'][(i + f) % 3], RX - 0.85 + i * 0.35, y + 1.5, ZF - 0.1, 0);
      if (f % 3 === 1 && f > 1) { for (let i = 0; i < 3; i++) b.box(0.4, 0.5, 0.03, ['#ff8fab', '#7cc4f0', '#ffd45c'][i], RX - 0.2 + i * 0.5, y + 1.75, ZF - 0.35); b.box(1.6, 0.02, 0.02, '#8a7a9a', RX + 0.3, y + 2.25, ZF - 0.35); }
    },
    roof(b, g, n, t) {
      b.cyl(1.3, 1.3, 2.0, 12, '#9fd3e8', -3.8, t + 1.0, -0.6); b.cyl(1.4, 1.3, 0.3, 12, '#7ab8d0', -3.8, t + 3.0, -0.6);
      b.box(0.2, 1.0, 0.2, '#b9acd0', -4.6, t, -0.2); b.box(0.2, 1.0, 0.2, '#b9acd0', -3.0, t, -0.2);
      for (let i = 0; i < 4; i++) { b.box(0.9, 0.45, 0.9, '#c58a55', -1.9 + i, t, 1.0); b.ball(0.45, ['#4fae5e', '#62c06c', '#58b96a'][i % 3], -1.9 + i, t + 0.75, 1.0, 1); }
      b.ball(0.12, '#ff6b5c', -0.9, t + 1.1, 1.3, 0); b.ball(0.12, '#ffd45c', 1.1, t + 1.1, 1.3, 0);
      // washing on a line, and a flag
      b.box(0.08, 1.7, 0.08, '#9a8cae', 13.7, t, 0.6); b.box(0.08, 1.7, 0.08, '#9a8cae', 15.9, t, 0.6); b.box(2.2, 0.03, 0.03, '#9a8cae', 14.8, t + 1.6, 0.6);
      for (let i = 0; i < 4; i++) b.box(0.4, 0.6, 0.03, ['#ff8fab', '#7cc4f0', '#ffd45c', '#8fe0c4'][i], 14.05 + i * 0.5, t + 1.0, 0.6);
      b.cyl(0.05, 0.05, 2.2, 5, '#9a8cae', 11.6, t + 2.4, 0.6); b.box(1.1, 0.7, 0.04, P.coral, 12.15, t + 3.85, 0.6);
    },
    ground(b) {
      greenGround(b);
      forecourt(b, '#f1e2c2', '#d8c39a');
      farBlock(b, -34, -28, 12, 22, '#fbe3d0'); farBlock(b, 40, -30, 14, 26, '#e3effa'); farBlock(b, -56, -40, 14, 30, '#eee4fa'); farBlock(b, 62, -44, 12, 20, '#fff0c9'); farBlock(b, -16, -48, 14, 18, '#e2f4ec');
      hills(b, '#8fd39a', '#a9dcc0');
    },
    friends: {
      granny: { name: 'Granny', skin: SKIN[0], hair: '#e9e4ee', style: 'bun', top: '#c77dff', legs: '#7a5a8a', glasses: true, bag: '#ff8fab' },
      grandpa: { name: 'Grandpa', skin: SKIN[2], hair: '#d9d4de', style: 'bald', top: '#5aa848', legs: '#6b4f3a', glasses: true, hat: 'beret' },
      postman: { name: 'the postman', skin: SKIN[1], hair: HAIR[0], style: 'short', top: '#3d6fc4', legs: '#2f3f6a', hat: 'cap', bag: '#c58a55' },
      chef: { name: 'the chef', skin: SKIN[3], hair: HAIR[3], style: 'short', top: '#ffffff', legs: '#3a3a4a', hat: 'chef' },
      doctor: { name: 'the doctor', skin: SKIN[4], hair: HAIR[1], style: 'long', top: '#eaf6ff', legs: '#3a5a8c', glasses: true },
      baker: { name: 'the baker', skin: SKIN[1], hair: HAIR[2], style: 'pony', top: '#ffd45c', legs: '#6b4f3a', hat: 'chef' },
    },
    look: (l) => l,
    pet: { floor: 4, sound: 'meow', x: -2.75, build(b) {
      const c = '#f5a65b', d = '#d98a3f';
      b.ball(0.32, c, 0, 0.3, 0, 1, 1.25, 0.9, 0.85); b.ball(0.24, c, 0.36, 0.55, 0.05, 1);
      b.cyl(0.0, 0.09, 0.16, 4, d, 0.28, 0.72, -0.05, 0, 0.2); b.cyl(0.0, 0.09, 0.16, 4, d, 0.44, 0.72, 0.12, 0, -0.2);
      b.ball(0.035, P.ink, 0.44, 0.6, 0.24, 0); b.ball(0.035, P.ink, 0.3, 0.6, 0.26, 0); b.ball(0.04, '#ff8fab', 0.38, 0.52, 0.28, 0);
      b.cyl(0.05, 0.06, 0.55, 5, d, -0.42, 0.25, 0, 0, -0.9);
      for (let i = 0; i < 3; i++) b.box(0.05, 0.02, 0.4, d, -0.15 + i * 0.12, 0.6, 0);
    } },
  };
  // an entrance canopy over the open end of the lobby, and the paving under it
  function canopy(b, col, floor) {
    b.box(2.4, 0.12, 4.6, col, X0 - 1.0, 2.6, 0); b.box(2.4, 0.3, 0.1, LL.dark(col, 0.2), X0 - 1.0, 2.4, 2.3);
    b.box(0.14, 2.6, 0.14, '#b9acd0', X0 - 2.0, 0, 2.1); b.box(0.14, 2.6, 0.14, '#b9acd0', X0 - 2.0, 0, -2.1);
    b.box(4, 0.03, 3.6, floor, X0 - 1.8, 0.02, 0);
  }
  function forecourt(b, col, kerb) {
    const cx = (X0 + X1) / 2, w = X1 - X0;
    b.box(w + 11, 0.04, 8, col, cx, 0, 5.6); b.box(w + 13, 0.05, 0.5, kerb, cx, 0, 9.7);
    b.box(w + 6, 0.05, ZF - ZB + 1, col, cx - 2, -0.03, 0);
    b.box(3.4, 0.045, 90, col, -13.4, 0, 50);                       // a path away to the front
  }

  // ======================================================= Shopping Mall
  const SHOPC = ['#ff6b5c', '#ff8fab', '#5aa848', '#3d9de0', '#8e62c8', '#f5a623', '#c58a55', '#19a79b', '#ff6b5c', '#5d73e8'];
  // what stands in the shop window, x: its middle, y: the shelf
  const WARES = [
    (b, x, y, z) => { teddy(b, x - 0.55, y, z, 1.25, '#c98a5e'); b.ball(0.24, '#ff6b5c', x + 0.05, y + 0.24, z, 1); b.box(0.24, 0.24, 0.24, '#5d9df7', x + 0.5, y, z); b.box(0.24, 0.24, 0.24, '#ffd45c', x + 0.76, y, z); b.box(0.24, 0.24, 0.24, '#6fc45a', x + 0.63, y + 0.24, z); },   // toys
    (b, x, y, z) => { for (let i = 0; i < 4; i++) { const c = ['#ff8fab', '#fff1c9', '#8fe0c4', '#b98a55'][i]; b.cyl(0.15, 0.02, 0.42, 7, '#e0a860', x - 0.72 + i * 0.48, y, z); b.ball(0.18, c, x - 0.72 + i * 0.48, y + 0.5, z, 1); } },                                    // ice cream
    (b, x, y, z) => { for (let i = 0; i < 4; i++) { const px = x - 0.72 + i * 0.48; b.cyl(0.14, 0.1, 0.22, 7, '#e98a5e', px, y, z); b.cyl(0.02, 0.02, 0.3, 4, '#4fae5e', px, y + 0.2, z); b.ball(0.15, ['#ff6b5c', '#ffd45c', '#c9a3ff', '#ff8fab'][i], px, y + 0.58, z, 0); b.ball(0.06, '#fff6e0', px, y + 0.6, z + 0.12, 0); } },   // flowers
    (b, x, y, z) => { for (let i = 0; i < 3; i++) { const px = x - 0.62 + i * 0.62, c = ['#ff6b5c', '#ffd45c', '#19a79b'][i]; b.box(0.42, 0.12, 0.2, '#fff6e0', px, y, z); b.box(0.42, 0.14, 0.18, c, px, y + 0.12, z); b.box(0.2, 0.36, 0.18, c, px - 0.1, y + 0.12, z); } },   // boots
    (b, x, y, z) => { for (let i = 0; i < 9; i++) b.box(0.13, 0.42 + (i * 7 % 4) * 0.06, 0.24, ['#ff6b5c', '#5d9df7', '#ffd45c', '#6fc45a', '#ff8fab'][i % 5], x - 0.72 + i * 0.18, y, z); },   // books
    (b, x, y, z) => { b.cyl(0.32, 0.32, 0.34, 10, '#ff6b5c', x - 0.5, y, z); b.cyl(0.33, 0.33, 0.06, 10, '#fff6e0', x - 0.5, y + 0.34, z); b.ball(0.24, '#e0a24a', x + 0.4, y + 0.24, z, 1, 1, 1.1, 0.5); b.ball(0.17, '#e0a24a', x + 0.4, y + 0.56, z, 1, 1, 1, 0.5); b.box(0.08, 0.5, 0.06, '#9b6238', x + 0.4, y + 0.65, z); disc(b, 0.08, 0.06, 8, P.ink, x + 0.4, y + 0.36, z + 0.12); },   // music
    (b, x, y, z) => { b.cyl(0.36, 0.36, 0.26, 10, '#ffd9b0', x - 0.42, y, z); b.cyl(0.24, 0.24, 0.24, 10, '#ff8fab', x - 0.42, y + 0.26, z); b.ball(0.08, '#ff6b5c', x - 0.42, y + 0.56, z, 0); for (let i = 0; i < 2; i++) { b.cyl(0.15, 0.1, 0.18, 7, '#5d9df7', x + 0.24 + i * 0.4, y, z); b.ball(0.16, i ? '#fff6e0' : '#c98a5e', x + 0.24 + i * 0.4, y + 0.24, z, 1, 1, 0.8, 1); } },   // cakes
    (b, x, y, z) => { b.ball(0.27, '#f28c38', x - 0.6, y + 0.27, z, 1); b.ball(0.22, '#ffffff', x, y + 0.22, z, 1); b.ball(0.15, '#c9e34a', x + 0.42, y + 0.15, z, 1); b.box(0.09, 0.66, 0.09, '#c58a55', x + 0.74, y, z, 0, 0, 0.15); },   // balls
    (b, x, y, z) => { for (let i = 0; i < 3; i++) { const px = x - 0.58 + i * 0.58; b.cyl(0.2, 0.14, 0.36, 8, i % 2 ? '#ffffff' : '#ff6b5c', px, y, z); for (let k = 0; k < 4; k++) b.ball(0.09, '#fff1c0', px - 0.09 + (k % 2) * 0.17, y + 0.42 + (k >> 1) * 0.07, z, 0); } },   // popcorn
  ];
  const mall = {
    id: 'mall', name: 'Shopping Mall', the: 'the shopping mall', floors: 10, trips: 3,
    wall: (f) => ['#fff4e4', '#ffeef2', '#f0f8ea', '#eaf4fc', '#f3edfb'][(f - 1) % 5], door: (f) => (f === 1 ? '#f5a623' : SHOPC[(f - 2) % 10]),
    slab: '#f3e8f4', slabTop: '#eedfe4', rim: '#c9a3c4', side: '#fbf2ea', frame: '#d48ab0', rails: '#d9b9cf', end: '#ffd9c8', back: '#ffe7d8', post: '#ffffff', panel: ['#ffe9f0', '#ff9fb8', '#ffc4d3'],
    roofH: 6.2,
    landing(b, g, n, f, y) {
      const c = this.door(f), F = LL.dark(this.wall(f), 0.16);
      // a shop front: a glass door, a show window with its wares, a striped awning over both
      b.box(1.4, 2.2, 0.1, LL.dark(c, 0.1), DOOR_X, y, ZB + 0.04); g.box(1.1, 1.95, 0.05, '#ffffff', DOOR_X, y + 0.08, ZB + 0.09); b.box(0.08, 1.95, 0.05, LL.dark(c, 0.1), DOOR_X, y + 0.08, ZB + 0.13); b.box(0.06, 0.5, 0.06, '#ffd45c', DOOR_X + 0.16, y + 0.8, ZB + 0.16);
      b.box(2.16, 1.62, 0.1, LL.dark(c, 0.1), WIN_X - 0.05, y + 0.42, ZB + 0.04); g.box(1.92, 1.36, 0.04, '#ffffff', WIN_X - 0.05, y + 0.6, ZB + 0.09);
      b.box(2.16, 0.42, 0.34, c, WIN_X - 0.05, y, ZB + 0.16);
      b.box(2.16, 0.07, 0.42, F, WIN_X - 0.05, y + 0.42, ZB + 0.2);
      WARES[(f - 2) % WARES.length](b, WIN_X - 0.05, y + 0.49, ZB + 0.26);
      if (f % 2) { b.box(0.9, 1.5, 0.1, LL.dark(c, 0.1), -5.4, y + 0.5, ZB + 0.04); g.box(0.7, 1.28, 0.04, '#ffffff', -5.4, y + 0.62, ZB + 0.09); } else potPlant(b, -5.5, y, -1.15, '#ffffff', '#62c06c', 0.95);
      for (let i = 0; i < 10; i++) b.box(0.5, 0.06, 0.86, i % 2 ? '#ffffff' : c, -5.62 + i * 0.5, y + 2.24, ZB + 0.42, 0, 0.42);
      for (let i = 0; i < 10; i++) b.ball(0.25, i % 2 ? '#ffffff' : c, -5.62 + i * 0.5, y + 2.06, ZB + 0.8, 0, 1, 0.6, 0.25);
    },
    mural(b, n, f, y, x, i) {                  // big gift boxes and hearts
      const c = SHOPC[[0, 1, 2, 3, 4, 5, 7, 9][(f * 3 + i * 5) % 8]];
      if ((f + i) % 2) { b.box(1.3, 1.0, 0.05, c, x, y + 0.7, -1.78); b.box(0.24, 1.0, 0.06, '#fff6e0', x, y + 0.7, -1.77); b.box(1.44, 0.26, 0.06, LL.dark(c, 0.12), x, y + 1.66, -1.77); for (const s of [-1, 1]) b.add(LEAF, '#fff6e0', x + s * 0.26, y + 2.08, -1.77, 0, 0, s * 0.5, 0.26, 0.16, 0.03); }
      else { for (const s of [-1, 1]) disc(b, 0.36, 0.05, 12, c, x + s * 0.3, y + 1.7, -1.77); b.box(0.68, 0.68, 0.05, c, x, y + 1.06, -1.77, 0, 0, T / 8); }
    },
    lobby(b, g, n) {
      // a fountain, a help desk and balloons
      b.cyl(1.0, 1.1, 0.4, 14, '#fff6e0', WIN_X, 0, -0.95); b.cyl(0.86, 0.86, 0.06, 14, '#7cc4f0', WIN_X, 0.38, -0.95); b.cyl(0.14, 0.2, 0.7, 8, '#fff6e0', WIN_X, 0.4, -0.95); b.cyl(0.46, 0.2, 0.14, 10, '#fff6e0', WIN_X, 1.05, -0.95);
      for (let i = 0; i < 6; i++) b.ball(0.09, '#bfe6fb', WIN_X + Math.cos(i / 6 * T) * 0.5, 1.0 + (i % 2) * 0.16, -0.95 + Math.sin(i / 6 * T) * 0.4, 0); b.ball(0.15, '#dff3ff', WIN_X, 1.35, -0.95, 0);
      b.box(1.9, 0.95, 0.5, '#ff8fab', -4.4, 0, -1.25); b.box(2.05, 0.08, 0.62, '#fff6e0', -4.4, 0.95, -1.25);
      b.box(2.2, 0.9, 0.06, '#fff6e0', -4.4, 1.5, ZB + 0.05); for (let i = 0; i < 4; i++) b.box(0.4, 0.5, 0.05, SHOPC[i], -5.15 + i * 0.5, 1.7, ZB + 0.1);
      [['#ff6b5c', 0.62], ['#ffd45c', 0.95], ['#5d9df7', 1.28]].forEach(([c, x], i) => { b.cyl(0.012, 0.012, 1.4, 3, '#9a8cae', x, 0.1, -1.3); b.ball(0.24, c, x, 1.65 + (i % 2) * 0.18, -1.3, 1, 1, 1.15, 1); });
      canopy(b, '#ff8fab', '#f3e2d2');
    },
    room(b, g, n, f, y, NF) {
      // the escalator, up one way and then the other
      const wall = LL.mix(this.wall(f), '#ffffff', 0.3);
      if (f < NF) {
        const s = f % 2 ? 1 : -1, L = Math.hypot(2.2, FH), a = Math.atan2(FH, 2.2) * s;
        b.box(L, 0.2, 1.1, '#8a7fa6', RX, y + FH / 2 - 0.12, -0.5, 0, 0, a);
        for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9; b.box(0.3, 0.12, 1.0, i % 2 ? '#c9bfe0' : '#ffd45c', RX - s * 1.1 + s * 2.2 * t, y + FH * t - 0.04, -0.5); }
        b.box(L, 0.1, 0.1, '#ff6b5c', RX, y + FH / 2 + 0.72, 0.08, 0, 0, a); b.box(L, 0.62, 0.05, '#dcefff', RX, y + FH / 2 + 0.1, 0.08, 0, 0, a);
      } else { windowAt(b, g, RX, y + 0.9, 1.84, 1.36, LL.dark(wall, 0.18)); potPlant(b, RX - 1.0, y, 0.9, '#ff8fab', '#62c06c'); }
      if (f === 1) return;
      rail(b, y, '#ffffff');
    },
    roof(b, g, n, t) {
      // a giant shopping bag, parasols and strings of little flags
      b.box(3.6, 3.7, 1.7, '#ff6b5c', -2.6, t, -0.3); b.box(3.6, 0.5, 1.74, '#ffffff', -2.6, t + 2.6, -0.3); b.box(3.7, 0.16, 1.8, LL.dark('#ff6b5c', 0.18), -2.6, t + 3.65, -0.3);
      for (const dx of [-0.75, 0.75]) b.cyl(0.09, 0.09, 1.2, 6, '#8e62c8', -2.6 + dx, t + 3.7, 0.3, 0, dx > 0 ? 0.25 : -0.25); b.box(1.3, 0.17, 0.17, '#8e62c8', -2.6, t + 4.82, 0.3);
      n.ball(0.42, '#ffd45c', -2.6, t + 1.4, 0.62, 1, 1, 1, 0.3); for (let i = 0; i < 5; i++) n.ball(0.26, '#fff6c8', -2.6 + Math.sin(i / 5 * T) * 0.62, t + 1.4 + Math.cos(i / 5 * T) * 0.62, 0.6, 1, 1, 1, 0.3);
      parasol(b, 14.6, t, 0.2, '#19a79b', '#ffffff', 1.1); b.cyl(0.6, 0.6, 0.07, 10, '#fff6e0', 14.6, t + 0.75, 0.2);
      parasol(b, 0.9, t, 0.6, '#f5a623', '#ffffff', 0.9);
    },
    ground(b) {
      greenGround(b); forecourt(b, '#dccfdc', '#b9a6c4');
      for (let i = 0; i < 6; i++) b.box(0.1, 0.05, 3.4, '#ffffff', -2 + i * 3.6, 0.01, 12.4);
      b.box(26, 0.03, 4.4, '#b9b2c6', 5, 0, 12.4);
      car(b, 0, 12.4, '#ff6b5c', 1.57); car(b, 7.2, 12.4, '#4fa3e0', 1.57); car(b, 10.8, 12.4, '#ffd45c', 1.57);
      farBlock(b, -34, -28, 14, 16, '#fbe3d0'); farBlock(b, 42, -30, 16, 14, '#fff0c9'); farBlock(b, -54, -40, 14, 20, '#e3effa'); farBlock(b, 64, -44, 12, 18, '#eee4fa');
      hills(b, '#9ad6a0', '#b7e2c4');
    },
    friends: {
      auntie: { name: 'Auntie May', skin: SKIN[2], hair: HAIR[3], style: 'bun', top: '#ff8fab', legs: '#7a5a8a', bag: '#ffd45c', bag2: '#19a79b' },
      toys: { name: 'the toy maker', skin: SKIN[0], hair: '#e9e4ee', style: 'curly', top: '#ff6b5c', legs: '#3a5a8c', glasses: true, teddy: true },
      flowers: { name: 'the flower lady', skin: SKIN[4], hair: HAIR[4], style: 'long', top: '#6fc45a', legs: '#6b4f3a', hat: 'sun', flower: true },
      ice: { name: 'the ice cream man', skin: SKIN[1], hair: HAIR[0], style: 'short', top: '#ffffff', legs: '#ff8fab', hat: 'cap', capColor: '#ff8fab', cone: true },
      clown: { name: 'the clown', skin: '#fff1e0', hair: '#f28c38', style: 'curly', top: '#ffd45c', legs: '#5d73e8', nose: '#ff3b3b', balloon: '#ff6b5c' },
      painter: { name: 'the painter', skin: SKIN[3], hair: HAIR[3], style: 'pony', top: '#4fa3e0', legs: '#4a4a72', hat: 'beret' },
    },
    // shoppers: lots of bags, a balloon or an ice cream now and then
    look(l, r) {
      const C = ['#ff6b5c', '#ffd45c', '#19a79b', '#ff8fab', '#5d73e8'];
      if (r(21) < 0.55) { l.bag = C[Math.floor(r(22) * 5)]; if (r(23) < 0.5) l.bag2 = C[Math.floor(r(24) * 5)]; l.balloon = null; }
      else if (r(25) < 0.35) l.cone = true;
      return l;
    },
    pet: { floor: 3, sound: 'woof', x: -2.8, build(b) {       // a puppy
      const c = '#f0dcc0', d = '#b9835a';
      b.ball(0.3, c, 0, 0.42, 0, 1, 1.3, 0.85, 0.85); b.ball(0.25, c, 0.42, 0.72, 0.06, 1); b.ball(0.12, d, 0.1, 0.56, 0.18, 0);
      b.ball(0.11, d, 0.24, 0.72, 0.12, 0, 0.7, 1.5, 0.6); b.ball(0.11, d, 0.62, 0.72, 0.02, 0, 0.7, 1.5, 0.6);
      b.ball(0.12, '#ffffff', 0.47, 0.64, 0.24, 0); b.ball(0.05, P.ink, 0.49, 0.7, 0.34, 0); b.ball(0.035, P.ink, 0.36, 0.8, 0.27, 0); b.ball(0.035, P.ink, 0.54, 0.8, 0.24, 0);
      for (const x of [-0.24, 0.22]) for (const z of [-0.13, 0.13]) b.cyl(0.07, 0.07, 0.3, 6, c, x, 0, z);
      b.cyl(0.03, 0.06, 0.34, 5, d, -0.42, 0.5, 0, 0, 0.6); b.cyl(0.2, 0.2, 0.06, 8, '#ff6b5c', 0.28, 0.55, 0.03, 0, -0.5);
    } },
  };

  // ======================================================= Hotel
  const ROOMD = ['#c8453a', '#2a8f6c', '#5d73e8', '#d98a2f', '#8e62c8'];
  const hotel = {
    id: 'hotel', name: 'Hotel', the: 'the hotel', floors: 15, trips: 8,
    wall: (f) => ['#fdf0cf', '#dff1f2', '#fde2d6', '#e6efd6', '#efe3f4'][(f - 1) % 5], door: (f) => ROOMD[(f - 1) % 5],
    slab: '#f7e3b8', slabTop: '#ecd9ae', rim: '#d9a441', side: '#fff6e4', frame: '#e0b352', rails: '#d9c08a', end: '#ffffff', back: '#f2ead8', post: '#ffffff', panel: ['#ffe9b0', '#d9a441', '#f3cd74'],
    roofH: 4.8,
    landing(b, g, n, f, y) {
      const c = this.door(f), wall = this.wall(f), gold = '#e0b352';
      b.box(8.2, 0.03, 1.5, f % 2 ? '#d9584a' : '#3f8fb0', -2.3, y + 0.02, 0.35); b.box(8.2, 0.034, 1.7, gold, -2.3, y + 0.012, 0.35);     // the carpet
      b.box(8.4, 0.75, 0.04, LL.dark(wall, 0.09), -2.3, y, ZB + 0.02); b.box(8.4, 0.07, 0.06, gold, -2.3, y + 0.75, ZB + 0.03);
      door(b, c, gold, y, 1.12);
      for (const dy of [0.3, 1.25]) b.box(0.8, 0.75, 0.04, LL.light(c, 0.14), DOOR_X, y + dy, ZB + 0.15);
      b.ball(0.08, '#ffd45c', DOOR_X + 0.4, y + 1.1, ZB + 0.2, 0);
      for (const x of [DOOR_X - 1.05, DOOR_X + 1.05]) { b.box(0.06, 0.24, 0.12, gold, x, y + 1.55, ZB + 0.08); n.cyl(0.1, 0.17, 0.24, 8, '#ffeeb0', x, y + 1.72, ZB + 0.18); }
      if (f % 3 === 1) {                       // a sea picture in a gold frame
        b.box(1.7, 1.25, 0.08, gold, WIN_X, y + 1.05, ZB + 0.05); b.box(1.45, 1.0, 0.04, '#bfe6fb', WIN_X, y + 1.17, ZB + 0.09); b.box(1.45, 0.4, 0.05, '#4fa3e0', WIN_X, y + 1.17, ZB + 0.1);
        b.box(0.5, 0.1, 0.05, '#c8453a', WIN_X, y + 1.5, ZB + 0.13); b.add(LEAF, '#ffffff', WIN_X, y + 1.8, ZB + 0.14, 0, 0, 0, 0.22, 0.24, 0.02); disc(b, 0.12, 0.02, 10, '#ffd45c', WIN_X + 0.5, y + 1.95, ZB + 0.13);
      } else {                                 // a window with curtains
        windowAt(b, g, WIN_X, y + 1.0, 1.44, 1.2, '#ffffff', gold);
        for (const s of [-1, 1]) { b.box(0.34, 1.5, 0.1, c, WIN_X + s * 0.78, y + 0.98, ZB + 0.2); b.box(0.36, 0.08, 0.12, '#ffd45c', WIN_X + s * 0.78, y + 1.4, ZB + 0.21); } b.box(2.1, 0.16, 0.14, LL.dark(c, 0.15), WIN_X, y + 2.4, ZB + 0.2);
      }
      if (f % 4 === 2) {                       // a bellhop's trolley with suitcases
        const x = -5.5; b.box(1.2, 0.1, 0.6, gold, x, y + 0.14, -1.0); b.ball(0.1, P.ink, x - 0.45, y + 0.1, -0.75, 0); b.ball(0.1, P.ink, x + 0.45, y + 0.1, -0.75, 0);
        for (const s of [-1, 1]) b.cyl(0.035, 0.035, 1.6, 5, gold, x + s * 0.55, y + 0.2, -1.0); b.box(1.17, 0.07, 0.07, gold, x, y + 1.78, -1.0);
        suitcase(b, x - 0.1, y + 0.24, -1.0, '#4fa3e0', 1.2); suitcase(b, x + 0.05, y + 0.76, -1.0, '#ff8fab', 1);
      } else if (f % 4 === 0) { palmPot(b, -5.6, y, -1.0); }
      else { b.cyl(0.32, 0.32, 0.06, 10, '#c58a55', -5.6, y + 0.72, -1.15); b.cyl(0.05, 0.16, 0.72, 6, '#9b6238', -5.6, y, -1.15); b.cyl(0.1, 0.14, 0.28, 7, '#5d9df7', -5.6, y + 0.78, -1.15); for (let i = 0; i < 4; i++) b.ball(0.12, ['#ff8fab', '#ffd45c', '#ffffff', '#ff6b5c'][i], -5.72 + (i % 2) * 0.22, y + 1.15 + (i >> 1) * 0.14, -1.15, 0); }
    },
    mural(b, n, f, y, x, i) {                  // fish, suns and sailing boats
      const k = (f + i * 2) % 3;
      if (k === 0) { disc(b, 0.5, 0.05, 14, '#ffcf4a', x, y + 1.5, -1.77); for (let q = 0; q < 8; q++) { const a = q / 8 * T; b.box(0.12, 0.3, 0.05, '#ffb81f', x + Math.sin(a) * 0.76, y + 1.35 + Math.cos(a) * 0.76, -1.77, 0, 0, -a); } }
      else if (k === 1) { b.box(1.3, 0.3, 0.05, '#c8453a', x, y + 0.9, -1.77); b.box(0.07, 1.3, 0.05, '#9b6238', x, y + 1.2, -1.77); b.add(LEAF, '#ffffff', x + 0.36, y + 1.85, -1.77, 0, 0, 0, 0.34, 0.6, 0.03); b.add(LEAF, '#7cc4f0', x - 0.32, y + 1.75, -1.77, 0, 0, 0, 0.28, 0.48, 0.03); }
      else { const c = ['#ff8f6b', '#5d9df7', '#19a79b'][f % 3]; b.add(LEAF, c, x + 0.1, y + 1.4, -1.77, 0, 0, 0, 0.62, 0.4, 0.03); b.box(0.42, 0.42, 0.04, LL.dark(c, 0.12), x - 0.66, y + 1.19, -1.77, 0, 0, T / 8); disc(b, 0.07, 0.04, 8, '#ffffff', x + 0.4, y + 1.48, -1.73); for (let q = 0; q < 3; q++) disc(b, 0.08 - q * 0.015, 0.03, 8, '#bfe6fb', x + 0.86 - q * 0.08, y + 1.6 + q * 0.26, -1.77); }
    },
    lobby(b, g, n) {
      const gold = '#e0b352';
      b.box(8.4, 0.03, 1.5, '#d9584a', -2.3, 0.02, 0.35); b.box(4.2, 0.034, 1.5, '#d9584a', X0 - 1.8, 0.03, 0.35);
      // the reception desk with its bell, the keys behind it, a sofa and a big lamp
      b.box(2.6, 1.0, 0.55, '#b9793f', -4.3, 0, -1.1); b.box(2.8, 0.1, 0.7, '#fff6e0', -4.3, 1.0, -1.1); b.box(2.2, 0.5, 0.04, LL.light('#b9793f', 0.15), -4.3, 0.25, -0.81); b.ball(0.13, '#ffd45c', -3.6, 1.14, -1.05, 1, 1, 0.8, 1); b.ball(0.04, '#d98700', -3.6, 1.27, -1.05, 0);
      b.box(2.2, 0.9, 0.06, '#9b6238', -4.3, 1.45, ZB + 0.05); for (let r = 0; r < 2; r++) for (let q = 0; q < 6; q++) b.box(0.1, 0.22, 0.05, '#ffd45c', -5.15 + q * 0.34, 1.6 + r * 0.4, ZB + 0.1);
      b.box(1.9, 0.4, 0.6, '#2a8f6c', WIN_X, 0.12, -1.2); b.box(1.9, 0.6, 0.2, '#2a8f6c', WIN_X, 0.45, -1.48); for (const s of [-1, 1]) b.box(0.22, 0.62, 0.62, LL.dark('#2a8f6c', 0.12), WIN_X + s * 0.95, 0.1, -1.2); b.box(0.4, 0.36, 0.14, '#ffd45c', WIN_X - 0.45, 0.52, -1.22, 0, -0.2);
      windowAt(b, g, WIN_X, 1.3, 1.44, 1.0, '#ffffff');
      n.cyl(0.5, 0.2, 0.3, 10, '#ffeeb0', -2.6, 2.35, 0); b.cyl(0.03, 0.03, 0.3, 4, gold, -2.6, 2.62, 0);
      palmPot(b, 0.75, 0, -1.1);
      canopy(b, '#c8453a', '#d9584a');
    },
    room(b, g, n, f, y) {
      // a balcony over the sea: a glass door, a sun chair and a little parasol
      const c = this.door(f), wall = this.wall(f);
      b.box(1.9, 2.3, 0.1, '#ffffff', RX, y, ZB + 0.04); g.box(0.8, 2.05, 0.04, '#ffffff', RX - 0.45, y + 0.1, ZB + 0.1); g.box(0.8, 2.05, 0.04, '#ffffff', RX + 0.45, y + 0.1, ZB + 0.1);
      b.box(X1 - 13.4, 0.72, 0.08, LL.mix(c, wall, 0.25), RX, y + 0.08, ZF - 0.06); b.box(X1 - 13.4, 0.1, 0.14, '#ffffff', RX, y + 0.82, ZF - 0.06);
      if (f > 1 && f % 2) { b.cyl(0.04, 0.04, 1.5, 5, '#ffffff', RX + 0.6, y, 0.2); b.cyl(0.05, 0.85, 0.36, 8, c, RX + 0.6, y + 1.42, 0.2); b.box(1.1, 0.12, 0.5, '#ffd45c', RX - 0.4, y + 0.3, 0.3); b.box(0.12, 0.6, 0.5, '#ffd45c', RX - 0.95, y + 0.36, 0.3, 0, 0, 0.4); }
      else if (f > 1) potPlant(b, RX + 0.8, y, 0.4, '#ffffff', '#62c06c', 0.9);
    },
    roof(b, g, n, t) {
      // the rooftop pool: a deck, water, a ladder, a swim ring, parasols and palms
      b.box(7.4, 0.5, 2.9, '#fff6e0', -2.5, t, 0); b.box(6.6, 0.06, 2.2, '#4fc3e8', -2.5, t + 0.48, 0.1); b.box(6.6, 0.05, 0.14, '#9fe3f5', -2.5, t + 0.51, 0.5); b.box(3.4, 0.05, 0.1, '#9fe3f5', -3.4, t + 0.51, -0.3);
      for (let i = 0; i < 8; i++) b.ball(0.17, i % 2 ? '#ffffff' : '#ff6b5c', -3.6 + Math.cos(i / 8 * T) * 0.42, t + 0.62, 0.3 + Math.sin(i / 8 * T) * 0.42, 0);
      for (const z of [0.95, 1.35]) b.cyl(0.05, 0.05, 1.0, 5, '#e9e4ee', 0.5, t + 0.4, z); b.box(0.06, 0.06, 0.4, '#e9e4ee', 0.5, t + 0.9, 1.15);
      parasol(b, -5.3, t + 0.4, -0.7, '#ff6b5c', '#ffffff', 1.15); parasol(b, 14.3, t, 0.1, '#ffb81f', '#ffffff', 1.1);
      palm(b, 0.9, t + 0.2, -0.9, 0.85); palm(b, 15.6, t, -0.8, 0.8);
      b.box(1.3, 0.14, 0.6, '#5d9df7', 14.5, t + 0.35, 1.0); b.box(0.14, 0.6, 0.6, '#5d9df7', 13.85, t + 0.4, 1.0, 0, 0, 0.4);
      // the golden star over the lift
      n.ball(0.7, '#ffd45c', 7.55, t + 3.7, 0.6, 1, 1, 1, 0.3); for (let i = 0; i < 5; i++) n.add(LEAF, '#ffd45c', 7.55 + Math.sin(i / 5 * T) * 0.8, t + 3.7 + Math.cos(i / 5 * T) * 0.8, 0.6, 0, 0, -i / 5 * T, 0.32, 0.62, 0.18);
    },
    ground(b) {
      // a beach: warm sand, the sea behind and to the sides, palms, towels and little boats
      field(b, '#f6dfab');
      b.box(640, 0.16, 150, '#5fc3e8', 0, -0.12, -92); b.box(640, 0.17, 4, '#a9e4f5', 0, -0.12, -17); b.box(640, 0.18, 1.4, '#ffffff', 0, -0.12, -14.6);
      forecourt(b, '#efdcb4', '#d9a441');
      [[-11.5, 4, 1.7], [-17, -4, 2.0], [21, 4, 1.7], [25.5, -4, 2.1], [-24, 7, 1.8], [32, 6, 1.9], [-31, -8, 2.0], [40, -8, 2.0], [19.5, 10, 1.3]].forEach(([x, z, s]) => palm(b, x, 0, z, s));
      const towel = (x, z, c) => { b.box(1.2, 0.05, 2.2, c, x, 0, z); b.box(1.2, 0.06, 0.3, '#ffffff', x, 0, z - 0.6); b.box(1.2, 0.06, 0.3, '#ffffff', x, 0, z + 0.5); };
      towel(-4, 13, '#ff6b5c'); towel(1, 14.5, '#5d9df7'); towel(12, 13, '#ff8fab'); parasol(b, -1.6, 0, 13.4, '#ffb81f', '#ffffff', 1.3); parasol(b, 14.4, 0, 13.2, '#19a79b', '#ffffff', 1.3);
      b.ball(0.45, '#ff6b5c', 5.6, 0.45, 13.6, 1); b.ball(0.3, '#ffffff', 5.7, 0.62, 13.85, 1);
      const boat = (x, z, c) => { b.box(5, 1.0, 1.6, '#ffffff', x, 0, z); b.box(5.4, 0.3, 1.8, c, x, 0.9, z); b.box(0.2, 6.5, 0.2, '#b98a55', x, 1, z); b.add(LEAF, c, x + 1.5, 4.4, z, 0, 0, 0, 1.5, 2.8, 0.1); b.add(LEAF, '#ffffff', x - 1.2, 3.8, z, 0, 0, 0, 1.0, 2.2, 0.1); };
      boat(-26, -34, '#ff6b5c'); boat(34, -40, '#ffb81f'); boat(62, -60, '#8e62c8'); boat(-60, -56, '#19a79b');
      hills(b, '#a5dcc6', '#c3e6de', 0.55);
    },
    friends: {
      bellhop: { name: 'the bellhop', skin: SKIN[1], hair: HAIR[0], style: 'short', top: '#c8332b', legs: '#3a3a4a', hat: 'cap', suitcase: '#4fa3e0' },
      pilot: { name: 'the pilot', skin: SKIN[2], hair: HAIR[3], style: 'short', top: '#2f4a8c', legs: '#2f3f6a', hat: 'cap', capColor: '#ffffff', suitcase: '#3a2a3c' },
      queen: { name: 'the queen', skin: SKIN[0], hair: HAIR[2], style: 'long', top: '#8e62c8', legs: '#8e62c8', hat: 'crown', gown: true },
      swimmer: { name: 'the swimmer', skin: SKIN[3], hair: HAIR[3], style: 'bun', top: '#19a79b', legs: SKIN[3], ring: '#ffb81f' },
      singer: { name: 'the singer', skin: SKIN[4], hair: HAIR[4], style: 'curly', top: '#ff8fab', legs: '#ff8fab', gown: true },
      magician: { name: 'the magician', skin: SKIN[0], hair: HAIR[3], style: 'short', top: '#3a2f5c', legs: '#3a2f5c', hat: 'top' },
    },
    // holiday guests: suitcases, sun hats, swim rings
    look(l, r) {
      const C = ['#4fa3e0', '#ff6b5c', '#ffb81f', '#19a79b', '#c58a55'];
      if (l.kid && r(21) < 0.5) { l.ring = C[Math.floor(r(22) * 4)]; l.balloon = null; }
      else if (r(21) < 0.5) { l.suitcase = C[Math.floor(r(22) * 5)]; l.bag = null; }
      if (r(23) < 0.35) l.hat = 'sun';
      return l;
    },
    pet: { floor: 6, sound: 'squawk', x: -2.8, build(b) {       // a parrot on its perch
      b.cyl(0.24, 0.28, 0.08, 8, '#9b6238', 0, 0, 0); b.cyl(0.04, 0.05, 0.75, 5, '#c58a55', 0, 0.05, 0); b.box(0.6, 0.06, 0.06, '#c58a55', 0, 0.78, 0);
      b.ball(0.22, '#ff4f43', 0, 1.06, 0, 1, 0.9, 1.25, 0.9); b.ball(0.17, '#ff4f43', 0.03, 1.4, 0.04, 1); b.ball(0.16, '#3d9de0', -0.17, 1.02, 0.02, 0, 0.6, 1.4, 0.9); b.ball(0.16, '#ffd45c', 0.18, 1.02, 0.02, 0, 0.5, 1.3, 0.9);
      b.ball(0.08, '#ffffff', -0.05, 1.42, 0.16, 0); b.ball(0.08, '#ffffff', 0.11, 1.42, 0.16, 0); b.ball(0.035, P.ink, -0.05, 1.43, 0.22, 0); b.ball(0.035, P.ink, 0.11, 1.43, 0.22, 0);
      b.cyl(0.07, 0.01, 0.16, 5, '#ffb81f', 0.03, 1.28, 0.2, 0.5, 0); b.box(0.12, 0.5, 0.05, '#3d9de0', 0, 0.42, -0.1, 0, 0.15);
    } },
  };
  function palmPot(b, x, y, z) {
    b.cyl(0.32, 0.24, 0.46, 8, '#ffffff', x, y, z); b.cyl(0.05, 0.07, 0.8, 5, '#b98a55', x, y + 0.4, z);
    for (let i = 0; i < 6; i++) { const a = i / 6 * T; b.add(LEAF, i % 2 ? '#4fae5e' : '#62c06c', x + Math.cos(a) * 0.36, y + 1.24, z + Math.sin(a) * 0.36, -a, 0, -0.35, 0.46, 0.07, 0.16); }
  }

  // ======================================================= Space Tower
  const NEON = ['#ff7ad0', '#5fe0d0', '#ffd45c', '#7cc4ff', '#b98aff', '#8fe07a'];
  const space = {
    id: 'space', name: 'Space Tower', the: 'the space tower', floors: 20, trips: 15,
    wall: (f) => ['#dfe3f7', '#e9dff8', '#d6ecf5', '#f3e0f1'][(f - 1) % 4], door: (f) => ['#8e62c8', '#19a79b', '#e0559f', '#3d7fe0', '#f28c38'][(f - 1) % 5],
    slab: '#aab0d8', slabTop: '#bfc4e6', rim: '#7d84bd', side: '#cfd4ee', frame: '#7d84bd', rails: '#9aa1d0', end: '#c3c8ea', back: '#b3b9e0', post: '#eceffb', panel: ['#eceffb', '#7d84bd', '#c3c8ea'],
    roofH: 9.4,
    landing(b, g, n, f, y) {
      const c = this.door(f), wall = this.wall(f), h = FH - 0.3, edge = LL.dark(wall, 0.16), neon = NEON[f % 6];
      for (const x of [-5.0, -2.75, -0.75, 0.6]) b.box(0.06, h, 0.04, edge, x, y, ZB + 0.02);                 // panel seams
      n.box(8.2, 0.07, 0.05, neon, -2.3, y + 0.12, ZB + 0.04); n.box(8.2, 0.07, 0.05, neon, -2.3, y + h - 0.2, ZB + 0.04);
      // an airlock door with a round window
      b.box(1.6, 1.9, 0.12, '#7d84bd', DOOR_X, y, ZB + 0.05); disc(b, 0.8, 0.12, 14, '#7d84bd', DOOR_X, y + 1.75, ZB + 0.05);
      b.box(1.26, 1.8, 0.1, c, DOOR_X, y + 0.05, ZB + 0.1); disc(b, 0.63, 0.1, 14, c, DOOR_X, y + 1.8, ZB + 0.1);
      disc(b, 0.36, 0.05, 12, '#eceffb', DOOR_X, y + 1.62, ZB + 0.16); disc(g, 0.27, 0.05, 12, '#ffffff', DOOR_X, y + 1.62, ZB + 0.19);
      b.box(1.26, 0.12, 0.04, '#ffd45c', DOOR_X, y + 0.72, ZB + 0.16);
      // a porthole out to the stars, with a planet going by
      disc(b, 0.86, 0.12, 18, '#7d84bd', WIN_X, y + 1.5, ZB + 0.05); disc(b, 0.7, 0.05, 18, '#2b2f6b', WIN_X, y + 1.5, ZB + 0.12);
      for (let i = 0; i < 5; i++) n.ball(0.03, '#fff6c8', WIN_X - 0.45 + ((i * 37 + f * 13) % 90) / 100, y + 1.15 + ((i * 53 + f * 29) % 70) / 100, ZB + 0.16, 0);
      const pc = NEON[(f * 2) % 6]; n.ball(0.24, pc, WIN_X + (f % 2 ? 0.2 : -0.22), y + 1.5 + (f % 3) * 0.12, ZB + 0.15, 1, 1, 1, 0.2); if (f % 3 === 0) n.box(0.72, 0.05, 0.03, '#fff6e0', WIN_X + (f % 2 ? 0.2 : -0.22), y + 1.48, ZB + 0.2, 0, 0, 0.3);
      if (f % 3 === 0) {                       // a control desk with lights
        b.box(1.0, 0.7, 0.5, '#7d84bd', -5.7, y, -1.2); b.box(1.1, 0.08, 0.6, '#eceffb', -5.7, y + 0.7, -1.2, 0, 0.25); for (let i = 0; i < 4; i++) n.ball(0.07, NEON[(i + f) % 6], -6.02 + i * 0.22, y + 0.82, -1.1, 0);
      } else if (f % 3 === 1) {                // a plant in a glass bubble
        b.cyl(0.4, 0.44, 0.3, 10, '#7d84bd', -5.7, y, -1.1); b.cyl(0.02, 0.02, 0.5, 4, '#4fae5e', -5.7, y + 0.3, -1.1); b.ball(0.18, NEON[f % 6], -5.7, y + 0.9, -1.1, 1); b.ball(0.16, '#62c06c', -5.86, y + 0.55, -1.05, 0); b.ball(0.16, '#62c06c', -5.54, y + 0.6, -1.05, 0); n.box(0.8, 0.05, 0.05, neon, -5.7, y + 0.3, -0.72);
      } else { b.box(0.62, 0.55, 0.55, '#ffb81f', -5.85, y, -1.15); b.box(0.64, 0.1, 0.57, '#d98700', -5.85, y + 0.24, -1.15); b.box(0.45, 0.42, 0.45, '#5fe0d0', -5.75, y + 0.55, -1.15, 0.3); }
    },
    mural(b, n, f, y, x, i) {                  // a dark strip of sky with stars, planets and comets
      const k = (f + i * 2) % 3, c = NEON[(f + i * 3) % 6];
      b.box(1.9, 2.5, 0.05, '#4a5096', x, y + 0.2, -1.79);
      for (let q = 0; q < 6; q++) n.ball(0.04, '#fff6c8', x - 0.8 + ((q * 47 + f * 31) % 160) / 100, y + 0.45 + ((q * 71 + f * 17) % 200) / 100, -1.75, 0);
      if (k === 0) { disc(n, 0.46, 0.05, 14, c, x, y + 1.4, -1.76); n.box(1.4, 0.09, 0.05, '#fff6e0', x, y + 1.35, -1.74, 0, 0, 0.3); }
      else if (k === 1) { n.ball(0.2, '#fff6c8', x + 0.4, y + 1.9, -1.76, 1, 1, 1, 0.2); for (let q = 0; q < 3; q++) n.box(0.75 - q * 0.18, 0.07, 0.04, c, x - 0.05 - q * 0.03, y + 1.62 - q * 0.17 + 0.08, -1.76, 0, 0, 0.62); }
    },
    lobby(b, g, n) {
      for (const x of [-5.0, 0.2]) b.box(0.06, FH - 0.3, 0.04, '#b9bfe0', x, 0, ZB + 0.02);
      n.box(8.2, 0.07, 0.05, '#5fe0d0', -2.3, 0.12, ZB + 0.04); n.box(8.2, 0.07, 0.05, '#5fe0d0', -2.3, FH - 0.5, ZB + 0.04);
      // a star map on the wall and a glowing globe on a stand
      b.box(3.0, 1.7, 0.1, '#7d84bd', -4.2, 0.75, ZB + 0.05); b.box(2.76, 1.46, 0.05, '#2b2f6b', -4.2, 0.87, ZB + 0.1);
      [[-5.1, 1.3, 0.16, 0], [-4.4, 1.9, 0.22, 2], [-3.6, 1.35, 0.3, 4], [-3.05, 2.0, 0.12, 1]].forEach(([x, y, r, i]) => n.ball(r, NEON[i], x, y, ZB + 0.15, 1, 1, 1, 0.15)); for (let i = 0; i < 14; i++) n.ball(0.028, '#fff6c8', -5.45 + ((i * 41) % 250) / 100, 1.0 + ((i * 67) % 120) / 100, ZB + 0.14, 0);
      b.cyl(0.5, 0.6, 0.35, 12, '#7d84bd', WIN_X + 0.1, 0, -1.0); b.cyl(0.08, 0.2, 0.4, 8, '#aab0d8', WIN_X + 0.1, 0.35, -1.0); n.ball(0.5, '#7cc4ff', WIN_X + 0.1, 1.3, -1.0, 2); n.ball(0.3, '#8fe07a', WIN_X - 0.1, 1.45, -0.72, 1, 1, 0.8, 0.8); n.ball(0.22, '#8fe07a', WIN_X + 0.36, 1.1, -0.68, 1, 1, 0.8, 0.8);
      for (let i = 0; i < 16; i++) n.box(0.3, 0.05, 0.08, '#ffd45c', WIN_X + 0.1 + Math.cos(i / 16 * T) * 0.82, 1.28 + Math.cos(i / 16 * T) * 0.22, -1.0 + Math.sin(i / 16 * T) * 0.5, -i / 16 * T + 1.57);
      canopy(b, '#8e62c8', '#c3c8ea');
    },
    room(b, g, n, f, y) {
      // a round lookout window, pipes and a rail
      const nc = NEON[(f + 2) % 6];
      disc(b, 1.14, 0.12, 20, '#7d84bd', RX, y + 1.4, ZB + 0.05); disc(g, 0.96, 0.06, 20, '#ffffff', RX, y + 1.4, ZB + 0.1); b.box(1.9, 0.07, 0.05, '#7d84bd', RX, y + 1.36, ZB + 0.15); b.box(0.07, 1.9, 0.05, '#7d84bd', RX, y + 0.45, ZB + 0.15);
      b.box(X1 - 13.4, 0.08, 0.1, '#eceffb', RX, y + 0.95, ZF - 0.08); b.box(X1 - 13.4, 0.12, 0.08, '#eceffb', RX, y + 0.1, ZF - 0.08); n.box(X1 - 13.4, 0.07, 0.05, nc, RX, y + 0.55, ZF - 0.08);
      if (f % 4 === 2) { b.cyl(0.12, 0.16, 0.8, 8, '#7d84bd', RX + 0.7, y, 0.3); b.cyl(0.13, 0.22, 1.0, 10, '#eceffb', RX + 0.55, y + 0.75, 0.3, 0, 0.9); }       // a telescope
      else if (f % 4 === 0) { b.box(0.7, 0.6, 0.6, '#e0559f', RX - 0.8, y, 0.4); b.box(0.72, 0.1, 0.62, '#ffd45c', RX - 0.8, y + 0.25, 0.4); }
    },
    roof(b, g, n, t) {
      // a big round dome, a dish, and a rocket ready to fly
      b.box(6.2, 0.5, 3.0, '#7d84bd', -2.6, t, -0.1); b.add(HALF, '#dfe3f7', -2.6, t + 0.45, -0.1, 0, 0, 0, 2.8, 2.8, 1.5); for (const [x, y, r] of [[-3.7, 1.7, 0.42], [-2.5, 2.2, 0.5], [-1.3, 1.6, 0.42]]) { disc(b, r + 0.12, 0.2, 14, '#7d84bd', x, t + y, 1.25); disc(g, r, 0.24, 14, '#ffffff', x, t + y, 1.28); }
      b.cyl(0.06, 0.06, 1.5, 5, '#7d84bd', -2.6, t + 3.1, -0.1); n.ball(0.22, '#ff7ad0', -2.6, t + 4.75, -0.1, 1);
      const x = 14.5, z = 0;                   // the rocket
      b.cyl(1.0, 1.2, 0.3, 14, '#7d84bd', x, t, z); b.cyl(0.4, 0.6, 0.5, 10, '#8a7fa6', x, t + 0.3, z); b.cyl(1.0, 0.85, 3.6, 14, '#ffffff', x, t + 0.8, z); b.cyl(1.02, 1.02, 0.4, 14, '#ff6b5c', x, t + 3.6, z); b.cyl(0.5, 1.0, 1.3, 14, '#ff6b5c', x, t + 4.4, z); b.cyl(0.02, 0.5, 1.1, 14, '#ef4d41', x, t + 5.7, z); n.ball(0.14, '#ffd45c', x, t + 6.85, z, 0);
      disc(b, 0.48, 0.16, 14, '#7d84bd', x, t + 2.9, z + 0.95); disc(g, 0.36, 0.18, 14, '#ffffff', x, t + 2.9, z + 0.98); disc(b, 0.3, 0.16, 12, '#7d84bd', x, t + 1.8, z + 0.88); disc(g, 0.2, 0.18, 12, '#ffffff', x, t + 1.8, z + 0.9);
      for (const s of [-1, 1]) { b.box(0.14, 1.7, 0.9, '#8e62c8', x + s * 1.1, t + 0.4, z, 0, 0, -s * 0.3); } b.box(0.14, 1.5, 0.9, '#8e62c8', x, t + 0.4, z + 0.85, 1.57);
    },
    ground(b) {
      // the moon: pale dust with craters, little domes, a moon buggy, a flag and far-off planets
      field(b, '#aca5dc');
      const crater = (x, z, r) => { b.cyl(r, r * 1.25, 0.28, 16, '#c0baea', x, 0, z); b.cyl(r * 0.8, r * 0.8, 0.05, 16, '#8f88c4', x, 0.26, z); };
      [[-13, 5, 1.7], [-20, -5, 2.6], [22, 6, 1.8], [30, -6, 2.8], [-28, 9, 2.2], [36, 10, 1.6], [-8, 15, 1.5], [11, 16, 2.0], [2, 20, 1.3], [-18, 22, 2.4], [25, 24, 2.6], [-36, -14, 3.2], [46, -12, 3]].forEach((c) => crater(...c));
      forecourt(b, '#c3c0e8', '#8f95c9');
      const dome = (x, z, r, c) => { b.add(HALF, c, x, 0, z, 0, 0, 0, r, r * 0.95, r); b.cyl(r * 1.02, r * 1.02, 0.4, 16, '#7d84bd', x, 0, z); b.box(r * 0.55, r * 0.6, 0.3, '#7d84bd', x, 0, z + r * 0.92); b.box(r * 0.38, r * 0.48, 0.34, '#ffe9a8', x, 0, z + r * 0.94); };
      dome(-22, 1, 3.2, '#f3e0f1'); dome(29, 1, 3.8, '#d6ecf5'); dome(-44, -26, 7, '#e9dff8'); dome(54, -30, 9, '#dfe3f7');
      // the moon buggy
      b.box(2.8, 0.4, 1.4, '#ffb81f', 21.5, 0.6, 11.5, 0.3); b.box(0.9, 0.7, 1.1, '#eceffb', 21.2, 1.0, 11.5, 0.3); for (const dx of [-1, 1]) for (const dz of [-0.8, 0.8]) b.ball(0.5, '#5a5f94', 21.5 + dx, 0.5, 11.5 + dz, 1, 1, 1, 0.5);
      b.cyl(0.06, 0.06, 3.2, 5, '#eceffb', -11, 0, 10); b.box(1.6, 1.0, 0.05, '#ff7ad0', -10.2, 2.1, 10); b.ball(0.24, '#fff6c8', -10.2, 2.6, 10.05, 1, 1, 1, 0.3);
      hills(b, '#aaa4d6', '#8f8ac4', 0.7);
    },
    backdrop(b) {                              // drawn unlit, far behind: a ringed planet and a small blue one
      b.ball(13, '#ffb48a', 74, 62, -112, 2, 1, 1, 0.1); b.ball(13, '#ffc9a3', 71, 65, -111.4, 2, 0.75, 0.75, 0.05);
      b.ball(22, '#ffe6a8', 74, 62, -110, 2, 1, 0.13, 0.02); b.ball(6, '#7cc4ff', -66, 78, -112, 2, 1, 1, 0.1); b.ball(2.6, '#8fe07a', -68, 79, -111, 1, 1.2, 0.8, 0.1); b.ball(1.8, '#8fe07a', -63.5, 75.5, -111, 1, 1.1, 0.8, 0.1);
    },
    sky: [
      [0.00, '#5a4a9c', '#f5b0c8'], [0.08, '#4a55b0', '#c3b4f0'], [0.45, '#4450a8', '#b9c0f5'], [0.68, '#4a4aa0', '#e3b4e8'],
      [0.76, '#463a8c', '#f59ab0'], [0.83, '#1c1f52', '#54408c'], [0.9, '#131640', '#3a3076'], [0.95, '#3c3480', '#a878b8'], [1.0, '#5a4a9c', '#f5b0c8'],
    ],
    stars: 0.75, noClouds: true, noSun: true,
    friends: {
      captain: { name: 'Captain Star', skin: SKIN[2], hair: HAIR[3], style: 'short', top: '#ffffff', legs: '#eceffb', kind: 'astro', suit: '#ff6b5c' },
      zip: { name: 'Zip', skin: '#9be08a', style: 'bald', top: '#ff7ad0', legs: '#8e62c8', kind: 'alien' },
      bop: { name: 'Bop', skin: '#8fd0f5', style: 'bald', top: '#ffb81f', legs: '#f28c38', kind: 'alien' },
      robot: { name: 'the robot', skin: '#d5dbee', style: 'bald', top: '#5fc9e0', legs: '#7d84bd', kind: 'robot' },
      astronaut: { name: 'the astronaut', skin: SKIN[0], hair: HAIR[1], style: 'pony', top: '#ffffff', legs: '#eceffb', kind: 'astro', suit: '#3d7fe0' },
      moon: { name: 'Doctor Moon', skin: SKIN[3], hair: '#e9e4ee', style: 'curly', top: '#eaf6ff', legs: '#5a5f94', glasses: true },
    },
    // space travellers: suits, friendly aliens and robots among the neighbours
    look(l, r) {
      const C = ['#ff6b5c', '#3d7fe0', '#19a79b', '#e0559f', '#f28c38', '#8e62c8'], c = C[Math.floor(r(22) * 6)], k = r(21);
      l.bag = l.balloon = null;
      if (k < 0.34) { l.kind = 'alien'; l.style = 'bald'; l.glasses = false; l.skin = ['#9be08a', '#8fd0f5', '#f5a8d8', '#ffd98a', '#c4a2ee'][Math.floor(r(23) * 5)]; l.top = c; }
      else if (k < 0.5) { l.kind = 'robot'; l.style = 'bald'; l.glasses = false; l.skin = ['#d5dbee', '#ffe2b0', '#cfeee6'][Math.floor(r(23) * 3)]; l.top = c; l.legs = '#7d84bd'; }
      else if (k < 0.85) { l.kind = 'astro'; l.suit = c; l.top = LL.mix(c, '#ffffff', 0.62); l.legs = '#eceffb'; }
      return l;
    },
    pet: { floor: 7, sound: 'beep', x: -2.8, build(b) {       // a little round robot
      b.ball(0.3, '#eceffb', 0, 0.36, 0, 2); b.cyl(0.31, 0.31, 0.08, 12, '#e0559f', 0, 0.32, 0); b.cyl(0.2, 0.24, 0.1, 10, '#5a5f94', 0, 0.02, 0);
      b.ball(0.2, '#7d84bd', 0, 0.72, 0, 1, 1, 0.7, 1); b.ball(0.1, '#5fe0d0', 0.05, 0.74, 0.14, 1); b.ball(0.045, P.ink, 0.06, 0.74, 0.23, 0); b.cyl(0.015, 0.015, 0.26, 4, '#7d84bd', -0.05, 0.82, 0); b.ball(0.06, '#ffd45c', -0.05, 1.1, 0, 0);
    } },
  };

  LL.BUILDINGS = [flats, mall, hotel, space];
  LL.buildingById = (id) => LL.BUILDINGS.find((b) => b.id === id) || flats;
  // Open once enough trips are finished; Callum has them all from the start.
  LL.buildingOpen = (b) => LL.callum || b.trips <= (LL.save.trips | 0);
  // The place each player chose (Callum's own is kept apart); one that isn't open goes back to the flats.
  LL.chosenBuilding = () => { const b = LL.buildingById(LL.callum ? LL.save.callumBuilding : LL.save.building); return LL.buildingOpen(b) ? b : flats; };
  // Callum's floors: the low ones. Everyone else has the whole building.
  LL.topFloor = (b) => (LL.callum ? Math.min(9, b.floors) : b.floors);

  // ---------- the pictures on the cards (paper-cut SVG, 100 x 100, on a little ground) ----------
  const win = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.4" fill="${c}"/>`;
  const PICS = {
    flats() {
      let s = '<ellipse cx="50" cy="94" rx="44" ry="6" fill="#8fd17c"/><circle cx="16" cy="80" r="9" fill="#4fae5e"/><rect x="14.6" y="84" width="3" height="10" fill="#9b6238"/><rect x="27" y="10" width="50" height="84" rx="3" fill="#d9b98a"/><rect x="25" y="10" width="50" height="84" rx="3" fill="#fbeed6"/>';
      for (let i = 0; i < 7; i++) s += `<rect x="28" y="${13 + i * 11.4}" width="29" height="9.6" rx="1" fill="${PASTEL[(i * 2 + 1) % 9]}"/>` + win(31, 15 + i * 11.4, 6, 7.6, BRIGHT[(i * 2) % 9]) + win(41, 15.4 + i * 11.4, 5.4, 5, '#8cc8e8') + win(49, 15.4 + i * 11.4, 5.4, 5, '#8cc8e8');
      return s + '<rect x="60" y="13" width="12" height="78" rx="2" fill="#cdbfe4"/><rect x="61" y="35" width="10" height="13" rx="2" fill="#ff8a7a"/><rect x="63" y="38" width="6" height="7" rx="1" fill="#fff6e0"/><rect x="33" y="3" width="13" height="8" rx="2" fill="#8ccfe6"/><path d="M62 11V2l9 3-9 3" fill="#ff6b5c" stroke="#9a8cae" stroke-width="1.4"/>';
    },
    mall() {
      let s = '<ellipse cx="50" cy="94" rx="47" ry="6" fill="#d9cfe6"/><rect x="9" y="38" width="86" height="56" rx="4" fill="#e0a6b0"/><rect x="6" y="38" width="86" height="56" rx="4" fill="#ffe7d8"/>';
      const c = ['#ff6b5c', '#19a79b', '#f5a623', '#8e62c8'];
      for (let r = 0; r < 2; r++) for (let q = 0; q < 2; q++) { const x = 11 + q * 27, y = 43 + r * 25, k = c[r * 2 + q]; s += win(x, y + 6, 22, 15, '#8cc8e8'); s += `<path d="M${x - 1} ${y}h24l1.5 7.5h-27z" fill="${k}"/><path d="M${x + 5} ${y}h5l.6 7.5h-6zM${x + 15} ${y}h5l1 7.5h-6z" fill="#fff"/>`; }
      return s + '<circle cx="18" cy="60" r="4" fill="#c98a5e"/><circle cx="44" cy="60" r="4" fill="#ff8fab"/><rect x="66" y="42" width="20" height="50" rx="2" fill="#f3c9d6"/><rect x="69" y="62" width="14" height="17" rx="2.5" fill="#8e62c8"/><rect x="72" y="66" width="8" height="8" rx="1" fill="#fff6e0"/>'
        + '<path d="M34 11h30l3 27H31z" fill="#c84a3c"/><path d="M33 11h28l2.6 27H30.4z" fill="#ff6b5c"/><path d="M40 13V8a7 7 0 0 1 14 0v5" stroke="#8e62c8" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M47 17l2.3 4.8 5.2.6-3.9 3.6 1.1 5.2-4.7-2.6-4.7 2.6 1.1-5.2-3.9-3.6 5.2-.6z" fill="#ffd45c"/>';
    },
    hotel() {
      let s = '<ellipse cx="50" cy="94" rx="47" ry="6" fill="#f6dfab"/><path d="M3 90q12-5 24 0t24 0 24 0 22 0v5q-47 8-94 0z" fill="#6cc8ea"/><rect x="25" y="20" width="54" height="72" rx="4" fill="#d9c69a"/><rect x="22" y="20" width="54" height="72" rx="4" fill="#fffdf4"/>';
      for (let r = 0; r < 4; r++) for (let q = 0; q < 3; q++) { const x = 27 + q * 15.6, y = 27 + r * 13; s += win(x, y, 10.6, 7, '#8cc8e8') + `<rect x="${x - 1}" y="${y + 6}" width="12.6" height="3.4" rx="1" fill="${ROOMD[(r + q) % 5]}"/>`; }
      return s + '<path d="M38 80h22v12H38z" fill="#b9793f"/><path d="M34 80h30l-3-6H37z" fill="#c8453a"/><rect x="25" y="15" width="30" height="6" rx="2" fill="#4fc3e8"/><path d="M58 16a9 9 0 0 1 18 0z" fill="#ff6b5c"/><path d="M64 16a3.4 9 0 0 1 6 0z" fill="#fff"/><rect x="66.2" y="15" width="1.6" height="7" fill="#9a8cae"/>'
        + '<path d="M12 92q1-20 5-31" stroke="#b98a55" stroke-width="3.4" fill="none" stroke-linecap="round"/><g fill="#4fae5e"><path d="M17 61q-14-4-15 7 8-6 15-7z"/><path d="M17 61q14-5 16 6-9-6-16-6z"/><path d="M17 61q-7-13-15-6 9 1 15 6z"/><path d="M17 61q6-13 14-7-8 2-14 7z"/></g>'
        + '<path d="M40 2l1.7 3.6 3.9.4-2.9 2.7.8 3.9-3.5-2-3.5 2 .8-3.9-2.9-2.7 3.9-.4z" fill="#ffb81f"/>';
    },
    space() {
      let s = '<rect x="0" y="0" width="100" height="100" fill="#4a55b0"/><circle cx="82" cy="20" r="9" fill="#ffb48a"/><ellipse cx="82" cy="20" rx="15" ry="2.6" fill="#ffe6a8" transform="rotate(-14 82 20)"/>';
      [[10, 14], [22, 34], [90, 44], [14, 58], [74, 40], [92, 66], [30, 10], [66, 8]].forEach(([x, y], i) => { s += `<circle cx="${x}" cy="${y}" r="${i % 2 ? 1.3 : 1.8}" fill="#fff6c8"/>`; });
      s += '<ellipse cx="50" cy="100" rx="60" ry="13" fill="#c9c4e6"/><ellipse cx="14" cy="94" rx="8" ry="2.4" fill="#a9a3d0"/><ellipse cx="88" cy="95" rx="6" ry="2" fill="#a9a3d0"/><path d="M32 92V32a18 18 0 0 1 36 0v60z" fill="#8f95c9" transform="translate(3 0)"/><path d="M32 92V32a18 18 0 0 1 36 0v60z" fill="#eceffb"/>';
      for (let i = 0; i < 5; i++) s += `<rect x="32" y="${39 + i * 11}" width="36" height="1.8" fill="${NEON[i]}"/><circle cx="40" cy="${46 + i * 11}" r="3.1" fill="#5a66c0"/><circle cx="48" cy="${46 + i * 11}" r="3.1" fill="#5a66c0"/>`;
      return s + '<rect x="55" y="32" width="10" height="59" rx="2" fill="#aab0d8"/><rect x="56" y="54" width="8" height="11" rx="2" fill="#8e62c8"/><rect x="57.6" y="56.4" width="4.8" height="5.6" rx="1" fill="#fff6e0"/><circle cx="50" cy="26" r="5" fill="#ffd45c"/><path d="M50 15V6" stroke="#eceffb" stroke-width="2"/><circle cx="50" cy="5" r="2.6" fill="#ff7ad0"/>'
        + '<path d="M17 66q6 8 6 20H11q0-12 6-20z" fill="#fff"/><path d="M17 66q3.4 4.4 4.7 9h-9.4q1.3-4.6 4.7-9z" fill="#ff6b5c"/><circle cx="17" cy="79.5" r="2.4" fill="#5a66c0"/><path d="M11 82l-4 7h4zM23 82l4 7h-4z" fill="#8e62c8"/>';
    },
  };
  LL.buildingPic = (id) => `<svg viewBox="0 0 100 100" aria-hidden="true">${PICS[id]()}</svg>`;
})();
