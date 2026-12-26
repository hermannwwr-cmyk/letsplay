/* Little Lift: the world.
   A cut-away apartment block in the paper-cut storybook look (flat colours, deeper rims, soft light from the top
   left): nine floors, each with a landing, a flat's front door, a plant and a window that lights up at night; the lift
   shaft with a glass-fronted lift car that glides between floors; landing doors that slide open; a rooftop garden and
   a lobby; the sky with a gentle day cycle; the people (one merged mesh each) and the cat on floor 4. The camera
   follows the lift and fits the free part of the screen (LL.ui.free()). Everything moves in update(dt), so a hold
   (main.js stops calling it) freezes the whole world. */
(function () {
  'use strict';
  const LL = window.LL, P = LL.P, FH = LL.FH, NF = LL.FLOORS;
  const W = LL.world = {};

  // ---------- layout (world units; x to the right, y up, z towards the camera) ----------
  const X0 = -9.3, X1 = 9.3;            // the building's ends
  const SH0 = 2.0, SH1 = 5.6;            // the shaft
  const CX = (SH0 + SH1) / 2;            // the lift car's middle
  const ZB = -1.7, ZF = 1.7;             // back wall (its face) and the front edge of the floors
  const DOOR_X = -6.2;                   // each flat's front door
  const WIN_X = -3.3;                    // the landing window
  const DW = 0.78;                       // half the width of the lift doorway
  W.CX = CX; W.SH0 = SH0; W.DOOR_X = DOOR_X;
  W.floorY = (f) => (f - 1) * FH;
  // ten places in the lift, in ten-frame order: the back row (0-4) from the door side, then the front row (5-9)
  // The back row stands on a low step and a little to the side, so everyone's face shows for counting.
  const STEP = 0.3;
  W.spot = (i, out) => { out.x = CX + (i < 5 ? -1.2 : -1.31) + (i % 5) * 0.53; out.z = i < 5 ? -0.8 : 0.36; return out; };
  const stepUp = (z) => LL.clamp((-0.3 - z) / 0.2, 0, 1) * STEP;      // how high the lift's floor is at z
  // the waiting queue on a landing: two short rows by the lift door, the first one nearest
  W.queueSpot = (i, out) => { out.x = 1.15 - (i >> 1) * 0.78 - (i & 1) * 0.32; out.z = (i & 1) ? -0.75 : 0.45; return out; };

  const WALLS = ['#fff0d6', '#ffe0d6', '#e4f3dc', '#ebe2f7', '#dcf0fa', '#fff3c4', '#ffe2ec', '#e2f4ec', '#f8e6cf'];
  const DOORS = ['#ff6b5c', '#19a79b', '#5d73e8', '#f5a623', '#8e62c8', '#5aa848', '#ff8fab', '#3d9de0', '#c58a55'];
  W.doorColor = (f) => DOORS[(f - 1) % DOORS.length];

  let scene, camera;
  const mats = {};
  const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpS = { x: 0, z: 0 };

  // ---------- canvas helpers (textures) ----------
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  const FONT = "'Fredoka', 'Baloo 2', ui-rounded, system-ui, sans-serif";

  // floor numbers: an atlas of nine plates (cream, coral rim, big number), one texture for every sign
  function numberAtlas() {
    const s = 128, c = canvas(s * 9, s), x = c.getContext('2d');
    for (let i = 0; i < 9; i++) {
      const ox = i * s;
      x.fillStyle = '#e8c79a'; roundRect(x, ox + 6, 10, s - 12, s - 14, 22); x.fill();
      x.fillStyle = '#fff6e0'; roundRect(x, ox + 4, 6, s - 16, s - 18, 20); x.fill();
      x.lineWidth = 5; x.strokeStyle = DOORS[i]; roundRect(x, ox + 6, 8, s - 20, s - 22, 18); x.stroke();
      x.fillStyle = LL.dark(DOORS[i], 0.15); x.font = `700 86px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(String(i + 1), ox + s / 2 - 4, s / 2 + 2);
    }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 2;
    return t;
  }
  function roundRect(x, X, Y, w, h, r) { x.beginPath(); if (x.roundRect) x.roundRect(X, Y, w, h, r); else x.rect(X, Y, w, h); }

  // the lift's wallpaper (a decoration): drawn once per style
  const PAPERS = {};
  function paperTex(style) {
    if (PAPERS[style]) return PAPERS[style];
    const c = canvas(256, 192), x = c.getContext('2d');
    const base = { plain: '#fff3da', stripes: '#fff0f3', dots: '#e9f6ff', stars: '#2f3b7a', leaves: '#effae6' }[style] || '#fff3da';
    x.fillStyle = base; x.fillRect(0, 0, 256, 192);
    if (style === 'plain') { x.fillStyle = 'rgba(217,181,127,.35)'; x.fillRect(0, 140, 256, 6); }
    else if (style === 'stripes') { for (let i = 0; i < 10; i++) { x.fillStyle = i % 2 ? '#ffc2d1' : '#ffe08a'; x.fillRect(i * 28 + 8, 0, 14, 192); } }
    else if (style === 'dots') { for (let r = 0; r < 6; r++) for (let q = 0; q < 8; q++) { x.fillStyle = ['#7cc4f0', '#ffb81f', '#ff8fab'][(r + q) % 3]; x.beginPath(); x.arc(q * 34 + (r % 2) * 17 + 10, r * 34 + 14, 8, 0, Math.PI * 2); x.fill(); } }
    else if (style === 'stars') { for (let i = 0; i < 26; i++) { const sx = (i * 73) % 250 + 6, sy = (i * 41) % 184 + 6; star(x, sx, sy, i % 3 ? 7 : 11, i % 4 ? '#ffd45c' : '#fff6e0'); } }
    else if (style === 'leaves') { for (let i = 0; i < 18; i++) { const lx = (i * 59) % 240 + 8, ly = (i * 37) % 176 + 8; x.save(); x.translate(lx, ly); x.rotate(i * 1.3); x.fillStyle = i % 2 ? '#6fc45a' : '#a8dc7c'; x.beginPath(); x.ellipse(0, 0, 12, 6, 0, 0, Math.PI * 2); x.fill(); x.restore(); } }
    const t = new THREE.CanvasTexture(c);
    return (PAPERS[style] = t);
  }
  function star(x, cx, cy, R, col) {
    x.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? R * 0.45 : R, a = -Math.PI / 2 + i * Math.PI / 5; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    x.closePath(); x.fillStyle = col; x.fill();
  }
  W.paperTex = paperTex;

  // ---------- build ----------
  W.build = function (sc, cam) {
    scene = sc; camera = cam;
    scene.fog = new THREE.Fog(0xbfe6f7, 60, 170);
    W.amb = new THREE.HemisphereLight(0xfff7e8, 0xb8a6c8, 0.78);
    W.sun = new THREE.DirectionalLight(0xffffff, 0.62);
    W.sun.position.set(-6, 10, 8);
    scene.add(W.amb, W.sun);
    buildSky();
    buildGround();
    buildBuilding();
    buildCar();
    buildCat();
    W.setLook(LL.look());
    W.setDay(0.18);
    placeCar(1);
  };

  // ---------- sky: a gradient plane far behind, paper hills, clouds, sun, moon and stars ----------
  let skyMesh, skyCols, hills, clouds = [], sunM, moonM, stars, starMat;
  function buildSky() {
    const g = new THREE.PlaneGeometry(600, 220, 1, 6);
    skyCols = new Float32Array(g.attributes.position.count * 3);
    g.setAttribute('color', new THREE.BufferAttribute(skyCols, 3));
    skyMesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false }));
    skyMesh.position.set(0, 60, -120); skyMesh.renderOrder = -10;
    scene.add(skyMesh);
    // two layers of far paper hills (Lambert, so they dim with the light)
    const b = LL.builder();
    for (let layer = 0; layer < 2; layer++) {
      const z = layer ? -70 : -95, col = layer ? '#8fd39a' : '#a9dcc0', n = 14;
      for (let i = 0; i < n; i++) {
        const x = -200 + i * (400 / n) + (layer ? 12 : 0), r = 22 + ((i * 37) % 13) + layer * 4;
        b.ball(r, col, x, -r * 0.45, z, 1, 1.5, 1, 0.3);
      }
    }
    hills = b.mesh(); scene.add(hills);
    // paper clouds: a few flat puffs (one mesh each, drifting)
    const cm = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x6a6480, emissiveIntensity: 0.4 });
    W.cloudMat = cm;
    for (let i = 0; i < 4; i++) {
      const c = LL.builder();
      const s = 1 + (i % 2) * 0.4;
      c.ball(3 * s, '#ffffff', 0, 0, 0, 1, 1.3, 0.75, 0.35); c.ball(2.2 * s, '#ffffff', -3 * s, -0.6 * s, 0.3, 1, 1.2, 0.7, 0.3); c.ball(2.4 * s, '#ffffff', 3.1 * s, -0.5 * s, 0.2, 1, 1.2, 0.7, 0.3);
      c.ball(3 * s, '#e9eef8', 0.6, -1.2 * s, -0.4, 1, 1.4, 0.4, 0.3);
      const m = c.mesh(cm); m.position.set(-60 + i * 38, 26 + (i % 3) * 9, -50 - (i % 2) * 15);
      m.userData.v = 0.6 + (i % 3) * 0.25;
      clouds.push(m); scene.add(m);
    }
    sunM = new THREE.Mesh(new THREE.CircleGeometry(5, 24), new THREE.MeshBasicMaterial({ color: 0xffe27a, fog: false }));
    moonM = new THREE.Mesh(new THREE.CircleGeometry(3.6, 24), new THREE.MeshBasicMaterial({ color: 0xfff3b8, fog: false, transparent: true }));
    scene.add(sunM, moonM);
    const sp = new Float32Array(90 * 3);
    for (let i = 0; i < 90; i++) { sp[i * 3] = -160 + ((i * 97) % 320); sp[i * 3 + 1] = 20 + ((i * 53) % 90); sp[i * 3 + 2] = -110; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    starMat = new THREE.PointsMaterial({ color: 0xfff6c8, size: 1.3, transparent: true, opacity: 0, fog: false, depthWrite: false });
    stars = new THREE.Points(sg, starMat); scene.add(stars);
  }

  // ---------- the ground: grass, a paved forecourt, trees, bushes and a few far blocks ----------
  function buildGround() {
    const b = LL.builder();
    b.box(400, 0.2, 260, P.grass, 0, -0.2, -60);
    b.box(30, 0.04, 8, '#f1e2c2', 0, 0, 5.6);                     // the forecourt
    b.box(X1 - X0 + 6, 0.05, ZF - ZB + 1, '#efe3cc', -3, -0.03, 0);  // under the building
    b.box(34, 0.05, 0.5, '#d8c39a', 0, 0, 9.6);                    // its kerb
    b.box(3.4, 0.045, 60, '#f1e2c2', -16, 0, 30);                  // a path away to the front
    // trees: a trunk and paper-ball leaves, near and far
    const tree = (x, z, s, col) => {
      b.cyl(0.22 * s, 0.3 * s, 2.2 * s, 6, '#9b6238', x, 0, z);
      b.ball(1.6 * s, col, x, 2.6 * s, z, 1); b.ball(1.2 * s, LL.light(col, 0.12), x - 0.6 * s, 3.3 * s, z + 0.3 * s, 1);
    };
    [[-14, 3, 1.1, '#58b96a'], [-18.5, -3, 1.3, '#4fae5e'], [14, 2.5, 1.0, '#62c06c'], [18, -4, 1.4, '#4fae5e'], [-24, 6, 1, '#62c06c'], [24, 5, 1.1, '#58b96a'],
      [-30, -10, 1.6, '#4fae5e'], [32, -12, 1.5, '#58b96a'], [-12, -14, 1.2, '#62c06c'], [12, -15, 1.3, '#4fae5e']].forEach((t) => tree(...t));
    // bushes along the front
    for (let i = 0; i < 9; i++) { const x = -26 + i * 6.5 + ((i * 7) % 3); if (Math.abs(x) < 10.5) continue; b.ball(1.1, i % 2 ? '#5aa848' : '#6fc45a', x, 0.5, 8.4, 1, 1.3, 0.8, 1); }
    // flower dots in the grass
    for (let i = 0; i < 40; i++) { const x = -40 + ((i * 53) % 80), z = 10 + ((i * 29) % 30); if (Math.abs(x + 16) < 2.5) continue; b.ball(0.18, ['#ff8fab', '#fff6e0', '#ffd45c', '#c9a3ff'][i % 4], x, 0.12, z, 0); }
    // far blocks: pastel flats with rows of windows, behind and to the sides
    const block = (x, z, w, h, col) => {
      b.box(w, h, 6, col, x, 0, z);
      b.box(w + 0.4, 0.5, 6.4, LL.dark(col, 0.12), x, h, z);
      for (let fy = 2; fy < h - 1; fy += 3) for (let fx = -w / 2 + 1.5; fx < w / 2 - 1; fx += 2.4) b.box(1.1, 1.2, 0.1, '#a7cfe2', x + fx, fy, z + 3.02);
    };
    block(-34, -28, 12, 22, '#fbe3d0'); block(36, -30, 14, 26, '#e3effa'); block(-52, -40, 14, 30, '#eee4fa'); block(54, -44, 12, 20, '#fff0c9'); block(0, -48, 18, 18, '#e2f4ec');
    const m = b.mesh(); scene.add(m);
  }

  // ---------- the building ----------
  let glowMat, glowNight = -1;
  W.landDoors = null;                     // one instanced mesh: two sliding panels per floor
  const doorOpen = new Float32Array(NF + 1);
  function buildBuilding() {
    const b = LL.builder(), g = LL.builder();        // g: the glass that glows at night (windows)
    const top = NF * FH;
    for (let f = 1; f <= NF; f++) {
      const y = W.floorY(f), wall = WALLS[f - 1], door = DOORS[f - 1], h = FH - 0.3;
      // the floor: a slab with a paler top, a rim in a deeper tone along its front edge (none in the shaft)
      const slab = (x0, x1) => {
        b.box(x1 - x0, 0.3, ZF - ZB + 0.3, '#ead3ae', (x0 + x1) / 2, y - 0.3, (ZF + ZB) / 2 - 0.15);
        b.box(x1 - x0, 0.02, ZF - ZB, f === 1 ? '#efe3cc' : '#f6ead2', (x0 + x1) / 2, y, (ZF + ZB) / 2);
        b.box(x1 - x0, 0.3, 0.06, '#c9a676', (x0 + x1) / 2, y - 0.3, ZF + 0.02);
      };
      slab(X0, SH0 - 0.1); slab(SH1 + 0.1, X1);
      // walls: the landing's back wall, the right-hand flat, the shaft
      b.box(SH0 - X0, h, 0.2, wall, (X0 + SH0) / 2, y, ZB - 0.1);
      b.box(X1 - SH1, h, 0.2, LL.mix(wall, '#ffffff', 0.25), (X1 + SH1) / 2, y, ZB - 0.1);
      b.box(SH1 - SH0, FH, 0.2, '#d9cfe8', CX, y - 0.3, ZB - 0.25);
      b.box(0.14, FH, 0.1, '#b9acd0', CX - 1.2, y - 0.3, ZB - 0.1); b.box(0.14, FH, 0.1, '#b9acd0', CX + 1.2, y - 0.3, ZB - 0.1);   // rails
      // a skirting line and a picture rail in a deeper tone of the wall
      b.box(SH0 - X0, 0.14, 0.04, LL.dark(wall, 0.12), (X0 + SH0) / 2, y, ZB + 0.02);
      // the shaft's side walls: an opening for the lift door on the landing side, with a frame round it
      b.box(0.12, h, ZF - DW, '#f3ead9', SH0 - 0.05, y, (ZF + DW) / 2);
      b.box(0.12, h, -DW - ZB, '#f3ead9', SH0 - 0.05, y, (ZB - DW) / 2);
      b.box(0.12, h - 2.45, DW * 2, '#f3ead9', SH0 - 0.05, y + 2.45, 0);
      b.box(0.08, 2.55, 0.12, '#a99bc4', SH0 - 0.13, y, -DW - 0.04); b.box(0.08, 2.55, 0.12, '#a99bc4', SH0 - 0.13, y, DW + 0.04); b.box(0.08, 0.12, DW * 2 + 0.2, '#a99bc4', SH0 - 0.13, y + 2.45, 0);
      b.box(0.12, FH, ZF - ZB, '#efe6f5', SH1 + 0.05, y - 0.3, 0);
      // the call button beside the lift door
      b.box(0.05, 0.36, 0.22, '#c9bcd9', SH0 - 0.14, y + 1.05, 1.25); b.ball(0.07, '#ffb81f', SH0 - 0.18, y + 1.17, 1.25, 0); b.ball(0.07, '#ffb81f', SH0 - 0.18, y + 0.97, 1.25, 0);
      // a ceiling lamp
      b.cyl(0.32, 0.4, 0.12, 10, '#fff7dc', -1.5, y + h - 0.12, 0);
      if (f === 1) {
        // the lobby: letterboxes, a bench, a big potted palm; the way out is the open left end
        for (let r = 0; r < 3; r++) for (let q = 0; q < 5; q++) b.box(0.5, 0.36, 0.08, ['#ff8f6b', '#5d9de0', '#ffcf4a', '#6fc45a', '#c77dff'][(r + q) % 5], -7.2 + q * 0.6, y + 0.9 + r * 0.44, ZB + 0.06);
        b.box(2.2, 0.12, 0.6, '#c58a55', -3.6, y + 0.45, -1.1); b.box(0.12, 0.45, 0.5, '#9b6238', -4.5, y, -1.1); b.box(0.12, 0.45, 0.5, '#9b6238', -2.7, y, -1.1);
        b.box(2.2, 0.6, 0.1, '#c58a55', -3.6, y + 0.57, -1.4);
        b.cyl(0.4, 0.3, 0.6, 8, '#e98a5e', -0.6, y, -1.0); b.ball(0.7, '#4fae5e', -0.6, y + 1.05, -1.0, 1, 1, 1.2, 1); b.ball(0.5, '#62c06c', -0.4, y + 1.5, -0.9, 1);
        // an entrance canopy outside the open end
        b.box(2.4, 0.12, 4.6, P.coral, X0 - 1.0, y + 2.6, 0); b.box(2.4, 0.3, 0.1, LL.dark(P.coral, 0.2), X0 - 1.0, y + 2.4, 2.3);
        b.box(0.14, 2.6, 0.14, '#b9acd0', X0 - 2.0, y, 2.1); b.box(0.14, 2.6, 0.14, '#b9acd0', X0 - 2.0, y, -2.1);
        b.box(4, 0.03, 3.6, '#e8d6b4', X0 - 1.8, y + 0.02, 0);
      } else {
        // the flat's front door: a frame, the door, a knob, a little number plate and a mat
        b.box(1.5, 2.45, 0.1, LL.dark(wall, 0.18), DOOR_X, y, ZB + 0.04);
        b.box(1.22, 2.25, 0.08, door, DOOR_X, y, ZB + 0.1);
        b.box(0.98, 0.9, 0.04, LL.light(door, 0.18), DOOR_X, y + 1.15, ZB + 0.15);
        b.ball(0.07, '#ffd45c', DOOR_X + 0.42, y + 1.05, ZB + 0.18, 0);
        b.box(1.3, 0.03, 0.7, LL.dark(door, 0.25), DOOR_X, y + 0.02, ZB + 0.5);
        // a plant in a pot
        b.cyl(0.34, 0.26, 0.5, 8, ['#e98a5e', '#5d9de0', '#ffcf4a'][f % 3], -8.4, y, -1.1);
        b.ball(0.55, f % 2 ? '#4fae5e' : '#62c06c', -8.4, y + 0.85, -1.1, 1, 1, 1.15, 1);
        if (f % 3 === 0) b.ball(0.12, '#ff8fab', -8.2, y + 1.25, -0.75, 0);
        // a shoe rack and shoes, or a scooter, now and then (each floor a little different)
        if (f % 2 === 0) { b.box(0.9, 0.35, 0.4, '#c58a55', DOOR_X - 1.3, y, -1.3); b.box(0.32, 0.12, 0.18, '#ff6b5c', DOOR_X - 1.5, y + 0.35, -1.3); b.box(0.32, 0.12, 0.18, '#5d73e8', DOOR_X - 1.1, y + 0.35, -1.3); }
        else { b.box(0.9, 0.06, 0.22, '#19a79b', DOOR_X + 1.5, y + 0.12, -1.25); b.cyl(0.04, 0.04, 0.9, 5, '#9a8cae', DOOR_X + 1.9, y + 0.12, -1.25); b.box(0.36, 0.06, 0.08, '#9a8cae', DOOR_X + 1.9, y + 1.0, -1.25); }
      }
      // the landing window (its glass glows at night)
      b.box(1.7, 1.45, 0.1, LL.dark(wall, 0.2), WIN_X, y + 1.0, ZB + 0.04);
      g.box(1.44, 1.2, 0.04, '#ffffff', WIN_X, y + 1.12, ZB + 0.1);
      b.box(1.44, 0.07, 0.06, LL.dark(wall, 0.2), WIN_X, y + 1.68, ZB + 0.13); b.box(0.07, 1.2, 0.06, LL.dark(wall, 0.2), WIN_X, y + 1.12, ZB + 0.13);
      b.box(1.9, 0.1, 0.3, LL.dark(wall, 0.12), WIN_X, y + 0.95, ZB + 0.2);
      // the right-hand flat: a big window and a balcony rail with flower boxes
      b.box(2.1, 1.6, 0.1, LL.dark(wall, 0.15), (SH1 + X1) / 2, y + 0.9, ZB + 0.04);
      g.box(1.84, 1.36, 0.04, '#ffffff', (SH1 + X1) / 2, y + 1.02, ZB + 0.1);
      b.box(0.07, 1.36, 0.06, LL.dark(wall, 0.15), (SH1 + X1) / 2, y + 1.02, ZB + 0.13);
      b.box(X1 - SH1 - 0.3, 0.1, 0.1, '#ffffff', (SH1 + X1) / 2, y + 1.0, ZF - 0.08);
      for (let i = 0; i < 5; i++) b.box(0.06, 1.0, 0.06, '#ffffff', SH1 + 0.4 + i * 0.75, y, ZF - 0.08);
      b.box(1.2, 0.3, 0.3, '#c58a55', SH1 + 1.0, y + 1.1, ZF - 0.1);
      for (let i = 0; i < 3; i++) b.ball(0.13, ['#ff6b5c', '#ffd45c', '#ff8fab'][(i + f) % 3], SH1 + 0.65 + i * 0.35, y + 1.5, ZF - 0.1, 0);
      if (f % 3 === 1 && f > 1) { b.box(0.03, 0.03, 0.03, '#fff', 0, 0, 0); for (let i = 0; i < 3; i++) b.box(0.4, 0.5, 0.03, ['#ff8fab', '#7cc4f0', '#ffd45c'][i], SH1 + 1.9 + i * 0.5, y + 1.75, ZF - 0.35); b.box(1.6, 0.02, 0.02, '#8a7a9a', SH1 + 2.4, y + 2.25, ZF - 0.35); }
      // pillars at the front corners
      b.box(0.3, FH, 0.3, '#f1e4cc', X0 + 0.15, y - 0.3, ZF - 0.15); b.box(0.3, FH, 0.3, '#f1e4cc', X1 - 0.15, y - 0.3, ZF - 0.15);
    }
    // the ends of the building (the lobby's end is open: the way in)
    b.box(0.3, top - FH + 0.3, ZF - ZB + 0.3, '#f6e7cd', X0 + 0.15, FH - 0.3, -0.15);
    b.box(0.3, top + 0.3, ZF - ZB + 0.3, '#f6e7cd', X1 - 0.15, -0.3, -0.15);
    b.box(X1 - X0, top + 0.3, 0.3, '#efdcbc', 0, -0.3, ZB - 0.5);
    // the shaft's pit and the machine room on the roof
    b.box(SH1 - SH0, 0.3, ZF - ZB, '#cbbfdc', CX, -0.6, 0);
    // the roof: a slab, a low wall round it, a water tank, a little garden and a flag
    b.box(X1 - X0 + 0.4, 0.4, ZF - ZB + 0.6, '#ead3ae', 0, top - 0.3, -0.15);
    b.box(X1 - X0 + 0.4, 0.06, 0.08, '#c9a676', 0, top - 0.3, ZF + 0.16);
    b.box(X1 - X0 + 0.4, 0.6, 0.2, '#f6e7cd', 0, top + 0.1, ZF + 0.05); b.box(X1 - X0 + 0.4, 0.6, 0.2, '#f6e7cd', 0, top + 0.1, ZB - 0.4);
    b.box(0.2, 0.6, ZF - ZB + 0.4, '#f6e7cd', X0 - 0.1, top + 0.1, -0.15); b.box(0.2, 0.6, ZF - ZB + 0.4, '#f6e7cd', X1 + 0.1, top + 0.1, -0.15);
    b.box(SH1 - SH0 + 0.6, 2.2, 3.0, '#ebe2f7', CX, top + 0.1, -0.2); b.box(SH1 - SH0 + 1.0, 0.3, 3.4, '#b9acd0', CX, top + 2.3, -0.2);
    b.cyl(1.3, 1.3, 2.0, 12, '#9fd3e8', -5.5, top + 1.0, -0.6); b.cyl(1.4, 1.3, 0.3, 12, '#7ab8d0', -5.5, top + 3.0, -0.6);
    b.box(0.2, 1.0, 0.2, '#b9acd0', -6.4, top + 0.1, -0.2); b.box(0.2, 1.0, 0.2, '#b9acd0', -4.6, top + 0.1, -0.2);
    for (let i = 0; i < 5; i++) { b.box(0.9, 0.45, 0.9, '#c58a55', -1.6 + i * 1.0 - (i > 2 ? 0 : 0), top + 0.1, 1.0); b.ball(0.45, ['#4fae5e', '#62c06c', '#58b96a'][i % 3], -1.6 + i * 1.0, top + 0.85, 1.0, 1); }
    b.ball(0.12, '#ff6b5c', -0.6, top + 1.2, 1.3, 0); b.ball(0.12, '#ffd45c', 1.4, top + 1.2, 1.3, 0);
    b.cyl(0.05, 0.05, 3.4, 5, '#9a8cae', 7.8, top + 0.1, 0.6); b.box(1.1, 0.7, 0.04, P.coral, 8.35, top + 2.75, 0.6);
    const bm = b.mesh(); scene.add(bm);
    glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xa9d4ea });
    scene.add(new THREE.Mesh(g.geometry(), glowMat));
    // the floor numbers beside each lift door (one textured mesh)
    const pos = [], uv = [];
    for (let f = 1; f <= NF; f++) {
      const y = W.floorY(f) + 2.95 - 0.35, x0 = -0.3 - 0.42, x1 = -0.3 + 0.42, y0 = y - 0.42, y1 = y + 0.42, z = ZB + 0.1, u0 = (f - 1) / 9, u1 = f / 9;
      pos.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y0, z, x1, y1, z, x0, y1, z);
      uv.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    sg.computeVertexNormals();
    W.signMat = new THREE.MeshLambertMaterial({ map: numberAtlas(), alphaTest: 0.5 });
    scene.add(new THREE.Mesh(sg, W.signMat));
    // landing doors: two panels per floor in one instanced mesh, each with a little round window
    const dg = LL.builder();
    dg.box(0.06, 2.4, DW, '#e4dcef', 0, 0, 0); dg.box(0.07, 2.3, 0.04, '#b9acd0', 0, 0.05, DW / 2 - 0.03); dg.box(0.08, 0.06, DW - 0.16, '#cfc3e0', 0, 1.2, 0);
    W.landDoors = new THREE.InstancedMesh(dg.geometry(), LL.mat, NF * 2);
    scene.add(W.landDoors);
    for (let f = 1; f <= NF; f++) setDoorMatrix(f);
  }
  const dM = new THREE.Matrix4(), dQ = new THREE.Quaternion(), dP = new THREE.Vector3(), dS = new THREE.Vector3(1, 1, 1);
  function setDoorMatrix(f) {
    const o = doorOpen[f], y = W.floorY(f);
    for (let s = 0; s < 2; s++) {
      const z = (s ? 1 : -1) * (DW / 2 + o * DW * 0.96);
      dQ.setFromAxisAngle(tmpV.set(0, 1, 0), s ? Math.PI : 0);
      dP.set(SH0 + 0.04, y, z);
      dM.compose(dP, dQ, dS);
      W.landDoors.setMatrixAt((f - 1) * 2 + s, dM);
    }
    W.landDoors.instanceMatrix.needsUpdate = true;
  }

  // ---------- the lift car ----------
  const car = W.car = { y: 0, floor: 1, from: 1, to: 1, t: 0, dur: 0, moving: false, done: null, lastFloor: 1, bounce: 0, lightOn: 1 };
  let carGroup, paintMat, paperMesh, cableMesh, lightSets = {}, disco;
  function buildCar() {
    carGroup = new THREE.Group(); scene.add(carGroup);
    paintMat = new THREE.MeshLambertMaterial({ color: 0xfff6e0, emissive: 0x000000 });
    const p = LL.builder(), t = LL.builder();
    // painted parts: the back panel, the far side, the roof, the corner posts and the skirt under the floor
    p.box(3.2, 2.75, 0.1, '#ffffff', 0, 0, -1.35);
    p.box(0.1, 2.75, 2.8, '#ffffff', 1.55, 0, 0);
    p.box(3.3, 0.22, 2.9, '#ffffff', 0, 2.75, 0);
    p.box(0.14, 2.75, 0.14, '#ffffff', -1.55, 0, 1.33); p.box(0.14, 2.75, 0.14, '#ffffff', 1.55, 0, 1.33);
    p.box(0.14, 2.75, 0.14, '#ffffff', -1.55, 0, -1.33);
    p.box(3.3, 0.3, 2.9, '#ffffff', 0, -0.3, 0);
    p.box(0.1, 0.5, 0.36, '#ffffff', -1.55, 2.25, -1.15); p.box(0.1, 0.5, 0.36, '#ffffff', -1.55, 2.25, 1.15);   // over the door
    carGroup.add(new THREE.Mesh(p.geometry(), paintMat));
    // the rest: the floor mat, a handrail, the lamp, the top frame and a little display over the door
    t.box(3.0, 0.04, 2.6, '#c9a676', 0, 0, 0);
    t.box(2.4, 0.03, 1.3, '#e0bf8a', 0.1, 0.04, 0.35);
    t.box(3.0, STEP, 0.84, '#c9a676', 0, 0.02, -0.88); t.box(2.84, 0.03, 0.7, '#e0bf8a', 0, STEP + 0.02, -0.9);     // the step
    t.box(2.6, 0.07, 0.07, '#d9b57f', 0, 0.95, -1.22); t.box(0.07, 0.07, 2.2, '#d9b57f', 1.42, 0.95, 0);
    t.cyl(0.5, 0.6, 0.06, 12, '#fff7dc', 0, 2.68, 0);
    t.box(3.3, 0.08, 0.1, '#a99bc4', 0, 2.95, 1.42);
    t.box(0.06, 0.3, 0.7, '#3a2a3c', -1.62, 2.4, 0); t.box(0.04, 0.14, 0.12, '#ffb81f', -1.66, 2.42, -0.15); t.box(0.04, 0.14, 0.12, '#ffb81f', -1.66, 2.42, 0.15);
    carGroup.add(t.mesh());
    // the wallpaper on the back panel (a decoration)
    paperMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.96, 2.55), new THREE.MeshLambertMaterial({ map: paperTex('plain') }));
    paperMesh.position.set(0, 1.35, -1.29);
    carGroup.add(paperMesh);
    // the lift's cables up to the machine room (stretched every frame to reach it)
    cableMesh = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1, 0.06), new THREE.MeshLambertMaterial({ color: 0x8a7a9a }));
    scene.add(cableMesh);
    // lights (decorations): fairy lights, lanterns, a disco ball; each one mesh, shown when chosen
    const bulbs = LL.builder();
    for (let i = 0; i < 14; i++) { const x = -1.4 + i * (2.8 / 13); bulbs.ball(0.07, ['#ff6b5c', '#ffd45c', '#6fc45a', '#5d9df7', '#ff8fab'][i % 5], x, 2.55 - Math.sin(i / 13 * Math.PI * 3) * 0.04 - 0.05 * Math.abs(Math.sin(i * 1.7)), -1.18, 0); }
    for (let i = 0; i < 9; i++) { const z = -1.1 + i * (2.2 / 8); bulbs.ball(0.07, ['#ffd45c', '#5d9df7', '#ff8fab', '#6fc45a', '#ff6b5c'][i % 5], 1.38, 2.52 - 0.04 * Math.abs(Math.sin(i * 2.1)), z, 0); }
    lightSets.fairy = new THREE.Mesh(bulbs.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true }));
    const lan = LL.builder();
    [-0.9, 0.9].forEach((x, i) => { lan.cyl(0.01, 0.01, 0.3, 4, '#8a7a9a', x, 2.38, -0.5); lan.ball(0.22, i ? '#ff6b5c' : '#ffb81f', x, 2.22, -0.5, 1, 1, 1.15, 1); lan.cyl(0.12, 0.12, 0.05, 8, '#d98700', x, 2.45, -0.5); lan.cyl(0.12, 0.12, 0.05, 8, '#d98700', x, 1.95, -0.5); });
    lightSets.lanterns = new THREE.Mesh(lan.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x553311 }));
    const dc = LL.builder();
    dc.cyl(0.01, 0.01, 0.3, 4, '#8a7a9a', 0, 2.45, 0); dc.ball(0.24, '#dfe6f2', 0, 2.25, 0, 1);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; dc.box(0.06, 0.06, 0.02, ['#ff8fab', '#7cc4f0', '#ffd45c'][i % 3], Math.cos(a) * 0.235, 2.25 + Math.sin(a * 2) * 0.1, Math.sin(a) * 0.235, a); }
    disco = lightSets.disco = new THREE.Mesh(dc.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true }));
    for (const k in lightSets) { lightSets[k].visible = false; carGroup.add(lightSets[k]); }
  }
  // Decorations (depot of the lift: the shop): paint, lights, wallpaper. The buttons and the bell are in ui.js/core.js.
  W.PAINTS = { cream: '#fff6e0', coral: '#ff8a7a', sky: '#8fd0f5', mint: '#9fe3c6', honey: '#ffd166', plum: '#c4a2ee', rose: '#ffb3c8' };
  W.setLook = function (look) {
    paintMat.color.set(W.PAINTS[look.paint] || W.PAINTS.cream);
    for (const k in lightSets) lightSets[k].visible = k === look.lights;
    paperMesh.material.map = paperTex(look.paper || 'plain'); paperMesh.material.needsUpdate = true;
  };

  function placeCar(f) { car.floor = car.from = car.to = car.lastFloor = f; car.y = W.floorY(f); car.moving = false; syncCar(); }
  W.placeCar = placeCar;
  function syncCar() {
    carGroup.position.set(CX, car.y - car.bounce * 0.05, 0);
    const top = NF * FH + 0.3, h = top - (car.y + 2.95);
    cableMesh.scale.y = Math.max(0.01, h);
    cableMesh.position.set(CX, car.y + 2.95 + h / 2, 0);
  }
  // Glide to floor f: a smooth start and stop, a soft hum, a tick at each floor passed, then the bell.
  W.moveTo = function (f) {
    return new Promise((resolve) => {
      if (car.done) car.done();
      if (f === car.floor && !car.moving) { resolve(); return; }
      car.from = car.y; car.to = f; car.t = 0; car.dur = 1.0 + 0.5 * Math.abs(f - car.floor); car.moving = true;
      car.done = resolve;
      LL.emit('lift:moving', { to: f });
    });
  };
  W.floorNow = () => LL.clamp(Math.round(car.y / FH) + 1, 1, NF);
  function updateCar(dt) {
    if (car.moving) {
      car.t += dt;
      const k = Math.min(1, car.t / car.dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      car.y = car.from + (W.floorY(car.to) - car.from) * e;
      LL.sfx.hum(Math.sin(Math.PI * k));
      const passing = W.floorNow();
      if (passing !== car.lastFloor) { car.lastFloor = passing; LL.sfx.floor(); LL.emit('lift:floor', { floor: passing }); }
      if (k >= 1) {
        car.moving = false; car.floor = car.to; car.y = W.floorY(car.to); car.bounce = 1;
        LL.sfx.hum(0);
        const d = car.done; car.done = null;
        LL.emit('lift:arrived', { floor: car.floor });
        if (d) d();
      }
    }
    if (car.bounce > 0) car.bounce = Math.max(0, car.bounce - dt * 3);
    syncCar();
  }
  // The landing doors of the floor the lift stands at
  let doorAnim = null;
  W.doors = function (open) {
    return new Promise((resolve) => {
      const f = car.floor;
      if (doorAnim) {
        if (doorAnim.f !== f) { doorOpen[doorAnim.f] = doorAnim.to; setDoorMatrix(doorAnim.f); }     // never left half open
        doorAnim.done();
      }
      doorAnim = { f, to: open ? 1 : 0, done: resolve };
      LL.sfx.door();
    });
  };
  // (open, or opening right now)
  W.doorsOpen = () => doorAnim && doorAnim.f === car.floor ? doorAnim.to > 0 || doorOpen[car.floor] > 0.5 : doorOpen[car.floor] > 0.5;
  function updateDoors(dt) {
    if (!doorAnim) return;
    const f = doorAnim.f, o = doorOpen[f], step = dt * 1.6;
    doorOpen[f] = doorAnim.to > o ? Math.min(doorAnim.to, o + step) : Math.max(doorAnim.to, o - step);
    setDoorMatrix(f);
    if (doorOpen[f] === doorAnim.to) { const d = doorAnim.done; doorAnim = null; if (d) d(); }
  }
  W.carLight = function (on) { car.lightOn = on ? 1 : 0; lastSkyKey = ''; applySky(); };

  // ---------- the cat on floor 4 ----------
  let cat, catHop = 0, catT = 3;
  const CAT_FLOOR = 4;
  W.CAT_FLOOR = CAT_FLOOR;
  function buildCat() {
    const b = LL.builder(), c = '#f5a65b', d = '#d98a3f';
    b.ball(0.32, c, 0, 0.3, 0, 1, 1.25, 0.9, 0.85);
    b.ball(0.24, c, 0.36, 0.55, 0.05, 1);
    b.cyl(0.0, 0.09, 0.16, 4, d, 0.28, 0.72, -0.05, 0, 0.2); b.cyl(0.0, 0.09, 0.16, 4, d, 0.44, 0.72, 0.12, 0, -0.2);
    b.ball(0.035, '#3a2a3c', 0.44, 0.6, 0.24, 0); b.ball(0.035, '#3a2a3c', 0.3, 0.6, 0.26, 0);
    b.ball(0.04, '#ff8fab', 0.38, 0.52, 0.28, 0);
    b.cyl(0.05, 0.06, 0.55, 5, d, -0.42, 0.25, 0, 0, -0.9);
    for (let i = 0; i < 3; i++) b.box(0.05, 0.02, 0.4, d, -0.15 + i * 0.12, 0.6, 0);
    cat = b.mesh(); cat.position.set(-4.5, W.floorY(CAT_FLOOR), -0.7); cat.rotation.y = 0.5;
    scene.add(cat);
  }
  W.catHop = () => { catHop = 1; LL.sfx.meow(); };
  function updateCat(dt) {
    catT -= dt;
    if (catT <= 0) { catT = LL.rand(5, 10); catHop = Math.max(catHop, 0.6); }
    catHop = Math.max(0, catHop - dt * 1.6);
    const h = Math.sin(catHop * Math.PI) * 0.35;
    cat.position.y = W.floorY(CAT_FLOOR) + h;
    cat.scale.set(1, 1 + 0.06 * Math.sin(time * 2.2), 1);
  }

  // ---------- people ----------
  // A look: skin, hair (colour and style), top, trousers, kid, hat ('chef', 'cap', 'beret'), glasses, bag.
  const SKIN = ['#f6d3b3', '#e8b48e', '#c98a5e', '#9a6644', '#f3c9a2'];
  const HAIR = ['#3b2a20', '#6b4423', '#c9873d', '#1f1a24', '#a35a2e', '#e9d9c2'];
  const TOPS = ['#ff6b5c', '#19a79b', '#5d73e8', '#ffb81f', '#8e62c8', '#6fc45a', '#ff8fab', '#3d9de0', '#f28c38', '#c77dff'];
  const LEGS = ['#4a4a72', '#3a5a8c', '#6b4f3a', '#2f6f5f', '#7a5a8a'];
  W.FRIENDS = {
    granny: { name: 'Granny', skin: SKIN[0], hair: '#e9e4ee', style: 'bun', top: '#c77dff', legs: '#7a5a8a', glasses: true, bag: '#ff8fab' },
    grandpa: { name: 'Grandpa', skin: SKIN[2], hair: '#d9d4de', style: 'bald', top: '#5aa848', legs: '#6b4f3a', glasses: true, hat: 'beret' },
    postman: { name: 'the postman', skin: SKIN[1], hair: HAIR[0], style: 'short', top: '#3d6fc4', legs: '#2f3f6a', hat: 'cap', bag: '#c58a55' },
    chef: { name: 'the chef', skin: SKIN[3], hair: HAIR[3], style: 'short', top: '#ffffff', legs: '#3a3a4a', hat: 'chef' },
    doctor: { name: 'the doctor', skin: SKIN[4], hair: HAIR[1], style: 'long', top: '#eaf6ff', legs: '#3a5a8c', glasses: true },
    baker: { name: 'the baker', skin: SKIN[1], hair: HAIR[2], style: 'pony', top: '#ffd45c', legs: '#6b4f3a', hat: 'chef' },
  };
  W.randomLook = function (seed) {
    const r = (n) => Math.floor(Math.abs(Math.sin(seed * 12.9898 + n * 78.233)) * 43758.5453) % 1000 / 1000;
    const kid = r(1) < 0.3;
    return { skin: SKIN[Math.floor(r(2) * SKIN.length)], hair: HAIR[Math.floor(r(3) * HAIR.length)], style: ['short', 'long', 'pony', 'bun', 'short', 'curly'][Math.floor(r(4) * 6)],
      top: TOPS[Math.floor(r(5) * TOPS.length)], legs: LEGS[Math.floor(r(6) * LEGS.length)], kid, glasses: !kid && r(7) < 0.2, bag: !kid && r(8) < 0.25 ? TOPS[Math.floor(r(9) * TOPS.length)] : null,
      balloon: kid && r(10) < 0.35 ? TOPS[Math.floor(r(11) * TOPS.length)] : null };
  };
  // One shape per look. Only the last few unused ones are kept: nearly every person is new, so they would pile up.
  const geoCache = new Map(), GEO_KEEP = 40;
  function trimGeo() {
    for (const [key, g] of geoCache) {
      if (geoCache.size <= GEO_KEEP) return;
      if (!W.people.some((p) => p.mesh.geometry === g)) { geoCache.delete(key); g.dispose(); }
    }
  }
  function personGeo(look) {
    const key = JSON.stringify(look);
    if (geoCache.has(key)) { const g = geoCache.get(key); geoCache.delete(key); geoCache.set(key, g); return g; }
    const b = LL.builder(), k = look.kid ? 0.8 : 1, hair = look.hair, top = look.top;
    // shoes, legs, a rounded body (the top), arms, the head with hair, dot eyes and rosy cheeks
    b.box(0.13, 0.08, 0.2, '#3a2a3c', -0.09 * k, 0, 0.03); b.box(0.13, 0.08, 0.2, '#3a2a3c', 0.09 * k, 0, 0.03);
    b.cyl(0.06 * k, 0.065 * k, 0.32 * k, 6, look.legs, -0.085 * k, 0.06, 0); b.cyl(0.06 * k, 0.065 * k, 0.32 * k, 6, look.legs, 0.085 * k, 0.06, 0);
    b.cyl(0.16 * k, 0.22 * k, 0.46 * k, 8, top, 0, 0.36 * k, 0);
    b.ball(0.16 * k, top, 0, 0.82 * k, 0, 1, 1.05, 0.45, 0.95);
    b.cyl(0.05 * k, 0.055 * k, 0.4 * k, 5, top, -0.24 * k, 0.42 * k, 0, 0, -0.18); b.cyl(0.05 * k, 0.055 * k, 0.4 * k, 5, top, 0.24 * k, 0.42 * k, 0, 0, 0.18);
    b.ball(0.055 * k, look.skin, -0.27 * k, 0.4 * k, 0, 0); b.ball(0.055 * k, look.skin, 0.27 * k, 0.4 * k, 0, 0);
    const hy = 1.08 * k, hr = 0.25 * k;
    b.ball(hr, look.skin, 0, hy, 0, 1);
    if (look.style !== 'bald') { b.ball(hr * 1.02, hair, 0, hy + hr * 0.22, -hr * 0.36, 1, 1.05, 0.95, 1); b.ball(hr * 0.5, hair, -hr * 0.35, hy + hr * 0.62, hr * 0.35, 0, 1.2, 0.6, 0.8); }
    if (look.style === 'long') b.ball(hr * 0.95, hair, 0, hy - hr * 0.35, -hr * 0.45, 1, 1.05, 1.0, 0.6);
    if (look.style === 'pony') b.ball(hr * 0.42, hair, 0, hy + hr * 0.1, -hr * 1.05, 1);
    if (look.style === 'bun') b.ball(hr * 0.45, hair, 0, hy + hr * 0.95, -hr * 0.3, 1);
    if (look.style === 'curly') for (let i = 0; i < 5; i++) b.ball(hr * 0.34, hair, Math.cos(i * 1.25) * hr * 0.8, hy + hr * 0.55, Math.sin(i * 1.25) * hr * 0.5 - hr * 0.2, 0);
    if (look.style === 'bald') b.ball(hr * 0.5, hair, 0, hy - hr * 0.1, -hr * 0.8, 0, 1.6, 0.6, 0.6);
    b.ball(0.032 * k, '#3a2a3c', -0.085 * k, hy + 0.02 * k, hr * 0.92, 0); b.ball(0.032 * k, '#3a2a3c', 0.085 * k, hy + 0.02 * k, hr * 0.92, 0);
    b.ball(0.04 * k, '#ff9aa8', -0.15 * k, hy - 0.06 * k, hr * 0.82, 0, 1, 0.7, 0.5); b.ball(0.04 * k, '#ff9aa8', 0.15 * k, hy - 0.06 * k, hr * 0.82, 0, 1, 0.7, 0.5);
    if (look.glasses) { b.box(0.3 * k, 0.025, 0.02, '#5a4a6a', 0, hy + 0.04 * k, hr * 0.98); b.box(0.09, 0.07, 0.02, '#5a4a6a', -0.085 * k, hy + 0.02 * k, hr * 0.97); b.box(0.09, 0.07, 0.02, '#5a4a6a', 0.085 * k, hy + 0.02 * k, hr * 0.97); }
    if (look.hat === 'chef') { b.cyl(hr * 0.9, hr * 0.8, hr * 0.5, 10, '#ffffff', 0, hy + hr * 0.75, 0); b.ball(hr * 0.95, '#ffffff', 0, hy + hr * 1.45, 0, 1, 1, 0.6, 1); }
    if (look.hat === 'cap') { b.ball(hr * 1.05, look.top, 0, hy + hr * 0.4, 0, 1, 1, 0.55, 1); b.box(hr * 1.2, 0.04, hr * 0.8, LL.dark(look.top, 0.2), 0, hy + hr * 0.42, hr * 0.85); }
    if (look.hat === 'beret') b.ball(hr * 1.1, '#3d6fc4', 0.03, hy + hr * 0.62, 0, 1, 1, 0.35, 1);
    if (look.bag) { b.box(0.22, 0.22, 0.1, look.bag, 0.3 * k, 0.3 * k, 0.02); b.box(0.03, 0.4, 0.03, LL.dark(look.bag, 0.2), 0.24 * k, 0.5 * k, 0.02, 0, 0, 0.35); }
    if (look.balloon) { b.cyl(0.006, 0.006, 0.9, 3, '#8a7a9a', 0.26 * k, 0.4 * k, 0.05); b.ball(0.2, look.balloon, 0.26 * k, 0.4 * k + 1.05, 0.05, 1, 1, 1.15, 1); }
    const g = b.geometry();
    geoCache.set(key, g); trimGeo();
    return g;
  }
  W.people = [];
  // A person: {mesh, x, y, z, look, ...}. walk(points, speed) -> Promise; hop(); remove().
  W.person = function (look, x, y, z) {
    const m = new THREE.Mesh(personGeo(look), LL.mat);
    scene.add(m);
    const p = { mesh: m, look, x, y, z, ry: 0, face: 0, path: null, speed: 2.4, walkT: Math.random() * 6, hopT: 0, scale: 1, fade: 0, inCar: false, spot: -1, seed: Math.random() * 6 };
    p.walk = (pts, speed) => new Promise((res) => { if (p.gone) { res(); return; } if (p.res) p.res(); p.path = pts.slice(); p.speed = speed || 2.4; p.res = res; });
    p.hop = (h) => { p.hopT = 1; p.hopH = h || 0.35; };
    p.remove = () => { p.gone = true; scene.remove(m); const i = W.people.indexOf(p); if (i >= 0) W.people.splice(i, 1); if (p.res) { const r = p.res; p.res = null; r(); } };
    // stand facing the camera (after a walk), or another way
    p.faceTo = (a) => { p.face = a; };
    W.people.push(p);
    syncPerson(p);
    return p;
  };
  function syncPerson(p) {
    const hop = p.hopT > 0 ? Math.sin((1 - p.hopT) * Math.PI) * p.hopH : 0;
    const bob = p.path ? Math.abs(Math.sin(p.walkT * 9)) * 0.06 : 0;
    p.mesh.position.set(p.x, (p.inCar ? car.y - car.bounce * 0.05 + 0.04 + stepUp(p.z) : p.y) + hop + bob, p.z);
    p.mesh.rotation.set(0, p.ry, p.path ? Math.sin(p.walkT * 9) * 0.06 : 0);
    const s = p.scale;
    p.mesh.scale.set(s, s * (p.hopT > 0.85 ? 0.92 : 1), s);
  }
  function updatePeople(dt) {
    for (let i = W.people.length - 1; i >= 0; i--) {
      const p = W.people[i];
      if (p.path && p.path.length) {
        p.walkT += dt;
        const t = p.path[0], dx = t.x - p.x, dz = t.z - p.z, d = Math.sqrt(dx * dx + dz * dz), step = p.speed * dt;
        if (d > 0.001) { const want = Math.atan2(dx, dz); p.ry = turn(p.ry, want, dt * 10); }
        if (d <= step) { p.x = t.x; p.z = t.z; p.path.shift(); }
        else { p.x += dx / d * step; p.z += dz / d * step; }
        if (!p.path.length) { p.path = null; const r = p.res; p.res = null; if (r) r(); }
      } else p.ry = turn(p.ry, p.face, dt * 6);
      if (p.hopT > 0) p.hopT = Math.max(0, p.hopT - dt * 2.4);
      syncPerson(p);
    }
  }
  function turn(a, b, k) {
    let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    return a + d * Math.min(1, k);
  }
  // world point -> screen pixels (CSS), into out {x, y, behind}
  W.project = function (x, y, z, out) {
    tmpV.set(x, y, z).project(camera);
    out.x = (tmpV.x + 1) / 2 * innerWidth; out.y = (1 - tmpV.y) / 2 * innerHeight; out.behind = tmpV.z > 1;
    return out;
  };
  W.headY = (p) => (p.inCar ? car.y + stepUp(p.z) : p.y) + (p.look.kid ? 1.25 : 1.55) * p.scale;

  // ---------- the day: a gentle cycle (6 minutes, about 30 s of night) ----------
  // phase 0..1: morning, midday, afternoon, evening (0.72-0.82), night (0.82-0.92), dawn. The hub's last minute eases
  // it into night (main.js, setNightHold).
  const SKY = [
    [0.00, '#ffd9c2', '#fff1e0'], [0.08, '#8fd3f5', '#e6f6ff'], [0.45, '#6cc4f2', '#d9f2ff'], [0.68, '#8ab8ef', '#ffe3bf'],
    [0.76, '#f59a7a', '#ffd29a'], [0.83, '#2c3570', '#6f5a9a'], [0.9, '#1e2756', '#4a3f80'], [0.95, '#7a6aa8', '#f5b8a8'], [1.0, '#ffd9c2', '#fff1e0'],
  ];
  const DAY_LEN = 360;
  let time = 0;
  W.day = { t: 0.18, night: 0, hold: null };
  W.setDay = (t) => { W.day.t = ((t % 1) + 1) % 1; applySky(); };
  // hub: a value 0..1 that pulls the sky into night (1 = full night), or null
  W.setNightHold = (v) => { W.day.hold = v; applySky(); };
  const cA = new THREE.Color(), cB = new THREE.Color(), cT = new THREE.Color(), cBt = new THREE.Color(), cN = new THREE.Color('#1e2756'), cNb = new THREE.Color('#4a3f80');
  let lastSkyKey = '', lastQ = -1;
  function applySky() {
    const t = W.day.t;
    // (only when something visible changed: the day moves on in steps of 1/3000, about 0.1 s)
    const q = Math.round(t * 3000) + (W.day.hold == null ? 0 : 1 + Math.round(W.day.hold * 100)) * 4000 + car.lightOn * 1e6;
    if (q === lastQ && lastSkyKey) return;
    lastQ = q;
    let i = 0; while (i < SKY.length - 2 && t > SKY[i + 1][0]) i++;
    const a = SKY[i], b = SKY[i + 1], k = LL.smooth((t - a[0]) / Math.max(1e-6, b[0] - a[0]));
    cT.set(a[1]).lerp(cA.set(b[1]), k); cBt.set(a[2]).lerp(cB.set(b[2]), k);
    let night = t > 0.79 && t < 0.94 ? LL.smooth(Math.min((t - 0.79) / 0.05, (0.94 - t) / 0.04)) : 0;
    if (W.day.hold != null) { const h = LL.clamp(W.day.hold, 0, 1); night = Math.max(night, h); cT.lerp(cN, h); cBt.lerp(cNb, h); }
    W.day.night = night;
    const key = cT.getHexString() + cBt.getHexString() + night.toFixed(2);
    if (key === lastSkyKey) return;
    lastSkyKey = key;
    // the gradient: top colour to the horizon colour
    const pos = skyMesh.geometry.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const s = LL.clamp((pos.getY(v) + 110) / 220, 0, 1), m = Math.pow(1 - s, 1.6);
      cA.copy(cT).lerp(cBt, m);
      skyCols[v * 3] = cA.r; skyCols[v * 3 + 1] = cA.g; skyCols[v * 3 + 2] = cA.b;
    }
    skyMesh.geometry.attributes.color.needsUpdate = true;
    scene.fog.color.copy(cBt);
    W.amb.intensity = 0.78 - 0.26 * night; W.amb.color.set(0xfff7e8).lerp(cA.set('#a4aef0'), night);
    W.sun.intensity = 0.62 - 0.36 * night;
    W.cloudMat.emissiveIntensity = 0.4 - 0.35 * night;
    starMat.opacity = night; stars.visible = night > 0.01;
    // the sun crosses the sky in the day, the moon at night
    const sa = LL.clamp(t / 0.8, 0, 1) * Math.PI;
    sunM.position.set(-70 + 140 * (sa / Math.PI), 20 + Math.sin(sa) * 45, -105); sunM.visible = night < 0.6 && t < 0.82;
    moonM.position.set(40, 58, -104); moonM.material.opacity = night; moonM.visible = night > 0.02 && !LL.bedtime;   // (the goodnight overlay has its own moon)
    // windows glow warm at night; the lift's own lamp too (unless it is switched off for bed)
    const glow = night;
    if (Math.abs(glow - glowNight) > 0.01) { glowNight = glow; glowMat.color.set('#a9d4ea').lerp(cA.set('#ffd27a'), glow); }
    paintMat.emissive.set(0x000000).lerp(cA.set('#7a5a2a'), night * 0.6 * car.lightOn);
  }

  // ---------- the camera: follows the lift and fits the free part of the screen ----------
  // mode 'home' (the whole building), 'play' (the lift and its landing), 'shop' (a close-up of the lift).
  W.view = 'home';
  const cam = { pos: new THREE.Vector3(-4, 18, 70), look: new THREE.Vector3(0, 14, 0), ready: false };
  const want = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  // the camera stands a little above and to one side: the left for the whole building, the right for the lift (so
  // the shaft's wall never hides anyone standing in the lift, and the landing shows past it)
  const right = new THREE.Vector3();
  function frameWant() {
    const YAW = W.view === 'home' ? -0.24 : 0.2;
    const PITCH = LL.ui.cardUp() ? 0.24 : 0.12;          // (a question: a little more from above, over the front row)
    right.set(Math.cos(YAW), 0, -Math.sin(YAW));
    const fr = LL.ui.free();
    const fw = Math.max(80, fr.x1 - fr.x0), fh = Math.max(80, fr.y1 - fr.y0);
    let rx0, rx1, ry0, ry1;
    const cy = car.y, asking = LL.ui.cardUp();
    if (W.view === 'home') { rx0 = X0 - 1; rx1 = X1 + 1; ry0 = -0.5; ry1 = NF * FH + 3.5; }
    else if (W.view === 'shop') { rx0 = CX - 2.6; rx1 = CX + 2.6; ry0 = cy - 0.7; ry1 = cy + 3.5; }
    // a question is on: closer, so the people to count are big and clear above the card
    else if (asking) { rx0 = fw < fh * 1.4 ? 0.1 : -1.4; rx1 = SH1 + 0.3; ry0 = cy - (fh < 220 ? 0.15 : 0.35); ry1 = cy + (fh < 220 ? 2.7 : 3.1); }
    else if (fw < fh) { rx0 = -2.6; rx1 = SH1 + 0.4; ry0 = cy - 0.8; ry1 = cy + FH + 0.5; }   // upright: the queue and the lift
    else { rx0 = -4.3; rx1 = SH1 + 1.3; ry0 = cy - 0.8; ry1 = cy + FH + 0.5; }
    if (LL.net) rx1 = LL.net.viewX(rx0, rx1, fw / fh * (ry1 - ry0));     // (a friend's lift next door: look a little further right)
    const k = Math.min(fw / (rx1 - rx0), fh / (ry1 - ry0));             // pixels per unit
    const vfov = camera.fov * Math.PI / 180, d = innerHeight / (2 * k * Math.tan(vfov / 2));
    const cx = (rx0 + rx1) / 2, cyy = (ry0 + ry1) / 2;
    const dx = (fr.x0 + fr.x1) / 2 - innerWidth / 2, dy = (fr.y0 + fr.y1) / 2 - innerHeight / 2;
    want.look.set(cx, cyy, 0).addScaledVector(right, -dx / k);
    want.look.y += dy / k;
    want.pos.set(want.look.x + Math.sin(YAW) * d * Math.cos(PITCH), want.look.y + Math.sin(PITCH) * d, Math.cos(YAW) * d * Math.cos(PITCH));
    want.pos.y = Math.max(1.5, want.pos.y);                             // never under the grass (the shop on a phone held upright)
  }
  W.snapCamera = () => { frameWant(); cam.pos.copy(want.pos); cam.look.copy(want.look); cam.ready = true; applyCam(); };
  function applyCam() { camera.position.copy(cam.pos); camera.lookAt(cam.look); }
  function updateCamera(dt) {
    frameWant();
    if (!cam.ready) { cam.pos.copy(want.pos); cam.look.copy(want.look); cam.ready = true; }
    const k = 1 - Math.exp(-dt * (car.moving ? 4.5 : 3));
    cam.pos.lerp(want.pos, k); cam.look.lerp(want.look, k);
    applyCam();
  }

  // ---------- per frame ----------
  W.update = function (dt) {
    time += dt;
    if (!W.frozenDay) W.day.t = (W.day.t + dt / DAY_LEN) % 1;
    applySky();
    for (const c of clouds) { c.position.x += c.userData.v * dt; if (c.position.x > 90) c.position.x = -90; }
    updateCar(dt);
    updateDoors(dt);
    updatePeople(dt);
    updateCat(dt);
    if (disco.visible) disco.rotation.y += dt * 1.2;
    if (lightSets.fairy.visible) lightSets.fairy.material.color.setScalar(0.85 + 0.15 * Math.sin(time * 5));
    updateCamera(dt);
  };
})();
