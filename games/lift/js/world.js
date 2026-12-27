/* Little Lift: the world.
   One cut-away building at a time (buildings.js describes the four of them) in the paper-cut storybook look (flat
   colours, deeper rims, soft light from the top left): floors with a landing and a front door, the lift shaft with a
   glass-fronted lift car that glides between them and landing doors that slide open, two more open shafts for friends'
   lifts, a room on the right, a lobby, a roof and the ground around it; the sky with a gentle day cycle; the people (one
   merged mesh each) and the building's own little animal. W.setBuilding(id) takes the old building down (its geometry
   and textures are freed) and puts the new one up. The camera follows the lift and fits the free part of the screen
   (LL.ui.free()). Everything moves in update(dt), so a hold (main.js stops calling it) freezes the whole world. */
(function () {
  'use strict';
  const LL = window.LL, P = LL.P, FH = LL.FH;
  const W = LL.world = {};
  const MAXF = 20;                       // the tallest building (floors)

  // ---------- layout (buildings.js: LL.LAY; world units; x to the right, y up, z towards the camera) ----------
  const { X0, X1, SH0, SH1, FR, ZB, ZF, DOOR_X, SIGN_X, DW } = LL.LAY;
  const CX = (SH0 + SH1) / 2;            // the lift car's middle
  W.CX = CX; W.SH0 = SH0; W.DOOR_X = DOOR_X; W.OUT_X = X0 - 2.4;      // OUT_X: outside the lobby, the way home
  W.floorY = (f) => (f - 1) * FH;
  // The buildings: W.building is the one standing ({id, name, floors, trips, ...}); W.FRIEND_SHAFTS are the two open
  // shafts right of ours, for friends' lifts (the same depth and floors as our own shaft).
  W.BUILDINGS = LL.BUILDINGS;
  W.building = LL.chosenBuilding();
  W.FRIEND_SHAFTS = FR;
  let NF = W.building.floors;
  // ten places in the lift, in ten-frame order: the back row (0-4) from the door side, then the front row (5-9)
  // The back row stands on a low step and a little to the side, so everyone's face shows for counting.
  const STEP = 0.3;
  W.spot = (i, out) => { out.x = CX + (i < 5 ? -1.2 : -1.31) + (i % 5) * 0.53; out.z = i < 5 ? -0.8 : 0.36; return out; };
  const stepUp = (z) => LL.clamp((-0.3 - z) / 0.2, 0, 1) * STEP;      // how high the lift's floor is at z
  // the waiting queue on a landing: two short rows by the lift door, the first one nearest. The camera stands to the
  // right, so the back row shows half a step further right than it is: it stands that much more to the left, and every
  // face looks out between two people of the front row.
  W.queueSpot = (i, out, n = 6) => { const back = i & 1; out.x = 0.8 - i * Math.min(0.5, 2.4 / Math.max(1, n - 1)) - (back ? 0.5 : 0); out.z = back ? -0.75 : 0.45; return out; };

  W.doorColor = (f) => W.building.door(f);

  let scene, camera;
  const mats = {};
  const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpS = { x: 0, z: 0 };

  // ---------- canvas helpers (textures) ----------
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  const FONT = "'Fredoka', 'Baloo 2', ui-rounded, system-ui, sans-serif";

  // floor numbers: an atlas of plates (cream, a rim in the floor's colour, a big number), one texture for every sign
  function numberAtlas() {
    const s = 128, c = canvas(s * 5, s * 4);
    paintNumbers(c);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 2;
    // (the lettering font may still be loading when the first building goes up: paint the numbers again once it is there)
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (W.signMat && W.signMat.map === t) { paintNumbers(c); t.needsUpdate = true; } });
    return t;
  }
  function paintNumbers(c) {
    const s = 128, x = c.getContext('2d');
    x.clearRect(0, 0, c.width, c.height);
    for (let i = 0; i < NF; i++) {
      const ox = (i % 5) * s, oy = Math.floor(i / 5) * s, col = W.doorColor(i + 1);
      x.fillStyle = '#e8c79a'; roundRect(x, ox + 6, oy + 10, s - 12, s - 14, 22); x.fill();
      x.fillStyle = '#fff6e0'; roundRect(x, ox + 4, oy + 6, s - 16, s - 18, 20); x.fill();
      x.lineWidth = 5; x.strokeStyle = col; roundRect(x, ox + 6, oy + 8, s - 20, s - 22, 18); x.stroke();
      x.fillStyle = LL.dark(col, 0.15); x.font = `700 ${i < 9 ? 86 : 76}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(String(i + 1), ox + s / 2 - 4, oy + s / 2 + 2);
    }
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
    glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xa9d4ea });
    neonMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    buildCar();
    putUp();
    W.setLook(LL.look());
    W.setDay(0.18);
    placeCar(1);
  };

  // ---------- sky: a gradient plane far behind, paper hills, clouds, sun, moon and stars ----------
  let skyMesh, skyCols, clouds = [], sunM, moonM, stars, starMat;
  function buildSky() {
    const g = new THREE.PlaneGeometry(600, 220, 1, 6);
    skyCols = new Float32Array(g.attributes.position.count * 3);
    g.setAttribute('color', new THREE.BufferAttribute(skyCols, 3));
    skyMesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false }));
    skyMesh.position.set(0, 60, -120); skyMesh.renderOrder = -10;
    scene.add(skyMesh);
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

  // ---------- the building ----------
  // Everything that belongs to one building hangs in one group, so taking it down frees all of it: the painted parts
  // (one merged mesh), the ground and hills (another), the glass that glows at night, the signs and lamps that keep
  // their colour in the dark, the number plates (one textured mesh), the landing doors (one instanced mesh, two
  // sliding panels a floor) and the building's little animal.
  let bldg = null, glowMat, neonMat, glowNight = -1;
  W.landDoors = null;
  const doorOpen = new Float32Array(MAXF + 1);
  W.setBuilding = function (id) {
    const b = LL.buildingById(id);
    if (b === W.building && bldg) return;
    LL.emit('building:leave', { id: W.building.id });              // (the game puts its trip and its people away)
    for (const p of W.people.slice()) p.remove();
    W.building = b; NF = b.floors;
    if (LL.callum) LL.save.callumBuilding = b.id; else LL.save.building = b.id;
    LL.saveNow();
    if (scene) { takeDown(); putUp(); }
    LL.emit('building:changed', { id: b.id });
  };
  // The new building stands up like a page of a pop-up book (ui.js, after a switch).
  let popT = 1;
  W.popUp = () => { popT = 0; };
  function updatePop(dt) {
    if (popT >= 1 || !bldg) return;
    popT = Math.min(1, popT + dt / 0.8);
    const u = popT - 1, k = popT >= 1 ? 1 : Math.max(0.02, 1 + 2.2 * u * u * u + 1.2 * u * u);      // (a little over the top, then settles)
    bldg.scale.y = carGroup.scale.y = k; cableMesh.visible = popT >= 1;
    for (const p of W.people) p.mesh.visible = popT > 0.7;
  }
  function takeDown() {
    if (doorAnim) { const d = doorAnim.done; doorAnim = null; if (d) d(); }
    if (!bldg) return;
    scene.remove(bldg);
    bldg.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); });
    if (W.signMat) { W.signMat.map.dispose(); W.signMat.dispose(); W.signMat = null; }
    for (const [key, g] of geoCache) { geoCache.delete(key); g.dispose(); }        // (its people's shapes too)
    bldg = null; W.landDoors = null; pet = null;
  }
  function putUp() {
    const S = W.building;
    W.FRIENDS = S.friends; W.CAT_FLOOR = S.pet.floor;
    doorOpen.fill(0);
    bldg = new THREE.Group(); scene.add(bldg);
    const far = LL.builder(); S.ground(far); bldg.add(far.mesh());
    if (S.backdrop) { const bd = LL.builder(); S.backdrop(bd); const m = new THREE.Mesh(bd.geometry(), backMat); m.renderOrder = -9; bldg.add(m); }
    buildBuilding(S);
    buildPet(S.pet);
    for (const c of clouds) c.visible = !S.noClouds;
    SKY = S.sky || DAY_SKY; lastSkyKey = ''; glowNight = -1;
    const done = car.done; car.done = null;
    placeCar(1); LL.sfx.hum(0);
    if (done) done();                                              // (it was still on its way somewhere)
    applySky();
  }
  const backMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false });
  function buildBuilding(S) {
    const b = LL.builder(), g = LL.builder(), n = LL.builder(), top = NF * FH, h = FH - 0.3, D = ZF - ZB;
    const shafts = [[SH0, SH1]].concat(FR.map((s) => [s.x0, s.x1])), last = FR[FR.length - 1].x1, room0 = last + 0.15;
    for (let f = 1; f <= NF; f++) {
      const y = W.floorY(f), wall = S.wall(f);
      // the floor: a slab with a paler top, a rim in a deeper tone along its front edge (none in the shafts)
      const slab = (x0, x1) => {
        b.box(x1 - x0, 0.3, D + 0.3, S.slab, (x0 + x1) / 2, y - 0.3, (ZF + ZB) / 2 - 0.15);
        b.box(x1 - x0, 0.02, D, S.slabTop, (x0 + x1) / 2, y, (ZF + ZB) / 2);
        b.box(x1 - x0, 0.3, 0.06, S.rim, (x0 + x1) / 2, y - 0.3, ZF + 0.02);
      };
      slab(X0, SH0 - 0.1); slab(room0, X1);
      // walls: the landing's back wall with a skirting line, and the room on the right
      b.box(SH0 - X0, h, 0.2, wall, (X0 + SH0) / 2, y, ZB - 0.1);
      b.box(X1 - room0, h, 0.2, LL.mix(wall, '#ffffff', 0.25), (X1 + room0) / 2, y, ZB - 0.1);
      b.box(SH0 - X0, 0.14, 0.04, LL.dark(wall, 0.12), (X0 + SH0) / 2, y, ZB + 0.02);
      // the shafts: a back wall in the floor's own colour (paler and paler to the right), a line at each floor, two rails,
      // paper pictures in the friends' two, and the wall that ends each one
      shafts.forEach(([x0, x1], i) => {
        const c = (x0 + x1) / 2, col = LL.mix(LL.mix(wall, S.rails, 0.4), '#ffffff', i * 0.16);
        b.box(x1 - x0 + 0.12, FH, 0.2, col, c, y - 0.3, ZB - 0.25);
        b.box(x1 - x0, 0.1, 0.05, LL.dark(col, 0.14), c, y - 0.2, ZB - 0.13);
        b.box(0.14, FH, 0.1, S.rails, c - 1.2, y - 0.3, ZB - 0.1); b.box(0.14, FH, 0.1, S.rails, c + 1.2, y - 0.3, ZB - 0.1);
        if (i) S.mural(b, n, f, y, c, i - 1);
        b.box(0.12, FH, D, S.side, x1 + 0.06, y - 0.3, 0); b.box(0.16, FH, 0.1, S.frame, x1 + 0.07, y - 0.3, ZF);
      });
      // our shaft's wall on the landing side: an opening for the lift door with a frame round it
      b.box(0.12, h, ZF - DW, S.side, SH0 - 0.05, y, (ZF + DW) / 2);
      b.box(0.12, h, -DW - ZB, S.side, SH0 - 0.05, y, (ZB - DW) / 2);
      b.box(0.12, h - 2.45, DW * 2, S.side, SH0 - 0.05, y + 2.45, 0);
      b.box(0.08, 2.55, 0.12, S.frame, SH0 - 0.13, y, -DW - 0.04); b.box(0.08, 2.55, 0.12, S.frame, SH0 - 0.13, y, DW + 0.04); b.box(0.08, 0.12, DW * 2 + 0.2, S.frame, SH0 - 0.13, y + 2.45, 0);
      // the call button beside the lift door, and a ceiling lamp
      b.box(0.05, 0.36, 0.22, '#c9bcd9', SH0 - 0.14, y + 1.05, 1.25); b.ball(0.07, '#ffb81f', SH0 - 0.18, y + 1.17, 1.25, 0); b.ball(0.07, '#ffb81f', SH0 - 0.18, y + 0.97, 1.25, 0);
      n.cyl(0.32, 0.4, 0.1, 10, '#fff7dc', -2.2, y + h - 0.1, 0);
      if (f === 1) S.lobby(b, g, n); else S.landing(b, g, n, f, y);
      S.room(b, g, n, f, y, NF);
      // pillars at the front corners
      b.box(0.3, FH, 0.3, S.post, X0 + 0.15, y - 0.3, ZF - 0.15); b.box(0.3, FH, 0.3, S.post, X1 - 0.15, y - 0.3, ZF - 0.15);
    }
    // the ends of the building (the lobby's end is open: the way in), and its back
    b.box(0.3, top - FH + 0.3, D + 0.3, S.end, X0 + 0.15, FH - 0.3, -0.15);
    b.box(0.3, top + 0.3, D + 0.3, S.end, X1 - 0.15, -0.3, -0.15);
    b.box(X1 - X0, top + 0.3, 0.3, S.back, (X0 + X1) / 2, -0.3, ZB - 0.5);
    b.box(last - SH0, 0.3, D, S.rails, (SH0 + last) / 2, -0.6, 0);                      // the shafts' pits
    // the roof: a slab with a low wall round it, the machine room over the shafts, then the building's own things
    const cx = (X0 + X1) / 2, w = X1 - X0 + 0.4, mx = (SH0 + last) / 2, mw = last - SH0;
    b.box(w, 0.4, D + 0.6, S.slab, cx, top - 0.3, -0.15); b.box(w, 0.06, 0.08, S.rim, cx, top - 0.3, ZF + 0.16);
    b.box(w, 0.6, 0.2, S.end, cx, top + 0.1, ZF + 0.05); b.box(w, 0.6, 0.2, S.end, cx, top + 0.1, ZB - 0.4);
    b.box(0.2, 0.6, D + 0.4, S.end, X0 - 0.1, top + 0.1, -0.15); b.box(0.2, 0.6, D + 0.4, S.end, X1 + 0.1, top + 0.1, -0.15);
    b.box(mw + 0.4, 2.1, 3.0, LL.mix(S.end, '#ffffff', 0.4), mx, top + 0.1, -0.2); b.box(mw + 0.8, 0.3, 3.4, S.frame, mx, top + 2.2, -0.2);
    for (const [x0, x1] of shafts) g.box(1.7, 0.8, 0.06, '#ffffff', (x0 + x1) / 2, top + 0.9, 1.31);
    S.roof(b, g, n, top + 0.1);
    bldg.add(b.mesh());
    bldg.add(new THREE.Mesh(g.geometry(), glowMat));
    bldg.add(new THREE.Mesh(n.geometry(), neonMat));
    // the floor numbers beside each lift door (one textured mesh)
    const pos = [], uv = [];
    for (let f = 1; f <= NF; f++) {
      const r = f > 9 ? 0.47 : 0.42, y = W.floorY(f) + 2.36, x0 = SIGN_X - r, x1 = SIGN_X + r, y0 = y - r, y1 = y + r, z = ZB + 0.14;
      const u0 = ((f - 1) % 5) / 5, u1 = u0 + 0.2, v1 = 1 - Math.floor((f - 1) / 5) / 4, v0 = v1 - 0.25;
      pos.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y0, z, x1, y1, z, x0, y1, z);
      uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    sg.computeVertexNormals();
    W.signMat = new THREE.MeshLambertMaterial({ map: numberAtlas(), alphaTest: 0.5 });
    bldg.add(new THREE.Mesh(sg, W.signMat));
    // landing doors: two panels per floor in one instanced mesh
    const dg = LL.builder(), [d0, d1, d2] = S.panel;
    dg.box(0.06, 2.4, DW, d0, 0, 0, 0); dg.box(0.07, 2.3, 0.04, d1, 0, 0.05, DW / 2 - 0.03); dg.box(0.08, 0.06, DW - 0.16, d2, 0, 1.2, 0);
    W.landDoors = new THREE.InstancedMesh(dg.geometry(), LL.mat, NF * 2);
    bldg.add(W.landDoors);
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
  const car = W.car = { y: 0, floor: 1, from: 1, to: 1, t: 0, dur: 0, moving: false, done: null, lastFloor: 1, bounce: 0, v: 0, lightOn: 1 };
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

  function placeCar(f) { car.floor = car.from = car.to = car.lastFloor = f; car.y = W.floorY(f); car.moving = false; car.v = 0; syncCar(); }
  W.placeCar = placeCar;
  function syncCar() {
    carGroup.position.set(CX, car.y - car.bounce * 0.05, 0);
    const top = NF * FH + 0.3, h = top - (car.y + 2.95);
    cableMesh.scale.y = Math.max(0.01, h);
    cableMesh.position.set(CX, car.y + 2.95 + h / 2, 0);
  }
  // How long a ride takes: half a second a floor, and never much over 5 seconds: the floors just tick by faster.
  const rideTime = (n) => (n <= 8 ? 1 + 0.5 * n : 5 + (n - 8) * 0.07);
  // Glide to floor f: a smooth start and stop, a soft hum, a tick at each floor passed, then the bell.
  W.moveTo = function (f) {
    return new Promise((resolve) => {
      if (car.done) car.done();
      if (f === car.floor && !car.moving) { resolve(); return; }
      car.from = car.y; car.to = f; car.t = 0; car.dur = rideTime(Math.abs(f - car.floor)); car.moving = true;
      car.done = resolve;
      LL.emit('lift:moving', { to: f });
    });
  };
  W.floorNow = () => LL.clamp(Math.round(car.y / FH) + 1, 1, NF);
  function updateCar(dt) {
    if (car.moving) {
      car.t += dt;
      const k = Math.min(1, car.t / car.dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const y0 = car.y;
      car.y = car.from + (W.floorY(car.to) - car.from) * e; car.v = dt > 0 ? Math.abs(car.y - y0) / dt : 0;
      LL.sfx.hum(Math.sin(Math.PI * k));
      const passing = W.floorNow();
      if (passing !== car.lastFloor) { car.lastFloor = passing; LL.sfx.floor(); LL.emit('lift:floor', { floor: passing }); }
      if (k >= 1) {
        car.moving = false; car.v = 0; car.floor = car.to; car.y = W.floorY(car.to); car.bounce = 1;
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

  // ---------- the building's little animal (the cat, the puppy, the parrot, the little robot) ----------
  let pet = null, petHop = 0, petT = 3;
  function buildPet(S) {
    const b = LL.builder(); S.build(b);
    pet = b.mesh(); pet.position.set(S.x, W.floorY(S.floor), -0.85); pet.rotation.y = 0.35;
    bldg.add(pet);
  }
  W.catHop = () => { petHop = 1; (LL.sfx[W.building.pet.sound] || LL.sfx.meow)(); };      // a hop and its own sound
  function updatePet(dt) {
    petT -= dt;
    if (petT <= 0) { petT = LL.rand(5, 10); petHop = Math.max(petHop, 0.6); }
    petHop = Math.max(0, petHop - dt * 1.6);
    pet.position.y = W.floorY(W.building.pet.floor) + Math.sin(petHop * Math.PI) * 0.35;
    pet.scale.set(1, 1 + 0.04 * Math.sin(time * 2.2), 1);
  }

  // ---------- people ----------
  // A look: skin, hair (colour and style), top, trousers, kid, hat ('chef', 'cap', 'beret', 'sun', 'crown', 'top'), glasses,
  // things carried (bag, bag2, balloon, suitcase, cone, flower, teddy, a swim ring), kind ('alien', 'robot', 'astro').
  const SKIN = ['#f6d3b3', '#e8b48e', '#c98a5e', '#9a6644', '#f3c9a2'];
  const HAIR = ['#3b2a20', '#6b4423', '#c9873d', '#1f1a24', '#a35a2e', '#e9d9c2'];
  const TOPS = ['#ff6b5c', '#19a79b', '#5d73e8', '#ffb81f', '#8e62c8', '#6fc45a', '#ff8fab', '#3d9de0', '#f28c38', '#c77dff'];
  const LEGS = ['#4a4a72', '#3a5a8c', '#6b4f3a', '#2f6f5f', '#7a5a8a'];
  W.FRIENDS = W.building.friends;           // the building's named friends (the ones who ask for a floor)
  W.randomLook = function (seed) {
    const r = (n) => Math.floor(Math.abs(Math.sin(seed * 12.9898 + n * 78.233)) * 43758.5453) % 1000 / 1000;
    const kid = r(1) < 0.3;
    const l = { skin: SKIN[Math.floor(r(2) * SKIN.length)], hair: HAIR[Math.floor(r(3) * HAIR.length)], style: ['short', 'long', 'pony', 'bun', 'short', 'curly'][Math.floor(r(4) * 6)],
      top: TOPS[Math.floor(r(5) * TOPS.length)], legs: LEGS[Math.floor(r(6) * LEGS.length)], kid, glasses: !kid && r(7) < 0.2, bag: !kid && r(8) < 0.25 ? TOPS[Math.floor(r(9) * TOPS.length)] : null,
      balloon: kid && r(10) < 0.35 ? TOPS[Math.floor(r(11) * TOPS.length)] : null };
    return W.building.look(l, r);          // shoppers, hotel guests, space travellers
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
    if (look.hat === 'cap') { const c = look.capColor || top; b.ball(hr * 1.05, c, 0, hy + hr * 0.4, 0, 1, 1, 0.55, 1); b.box(hr * 1.2, 0.04, hr * 0.8, LL.dark(c, 0.2), 0, hy + hr * 0.42, hr * 0.85); }
    if (look.hat === 'sun') { b.cyl(hr * 1.55, hr * 1.7, 0.035, 12, '#f3d48a', 0, hy + hr * 0.5, -0.03, -0.12); b.ball(hr * 0.95, '#f3d48a', 0, hy + hr * 0.62, -0.03, 1, 1, 0.75, 1); b.cyl(hr * 0.98, hr * 1.0, 0.05, 10, top, 0, hy + hr * 0.6, -0.03, -0.12); }
    if (look.hat === 'crown') { b.cyl(hr * 0.72, hr * 0.62, 0.1, 8, '#ffc93a', 0, hy + hr * 0.82, 0); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.3; b.cyl(0.0, 0.045, 0.11, 4, '#ffc93a', Math.sin(a) * hr * 0.6, hy + hr * 0.82 + 0.09, Math.cos(a) * hr * 0.6); } b.ball(0.03, '#ff6b5c', 0, hy + hr * 1.0, hr * 0.7, 0); }
    if (look.hat === 'top') { b.cyl(hr * 1.35, hr * 1.35, 0.035, 12, '#2f2850', 0, hy + hr * 0.66, 0); b.cyl(hr * 0.82, hr * 0.75, hr * 1.2, 10, '#2f2850', 0, hy + hr * 0.66, 0); b.cyl(hr * 0.78, hr * 0.78, 0.06, 10, '#ff6b5c', 0, hy + hr * 0.75, 0); }
    if (look.nose) b.ball(0.055 * k, look.nose, 0, hy - 0.01, hr * 1.02, 1);
    if (look.gown) b.cyl(0.18 * k, 0.32 * k, 0.4 * k, 10, top, 0, 0.1 * k, 0);
    if (look.ring) { for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; b.ball(0.085, i % 2 ? '#ffffff' : look.ring, Math.sin(a) * 0.27 * k, 0.46 * k, Math.cos(a) * 0.27 * k, 0); } }
    if (look.suitcase) { b.box(0.3, 0.26, 0.13, look.suitcase, 0.36 * k, 0.05, 0.04); b.box(0.1, 0.12, 0.03, LL.dark(look.suitcase, 0.3), 0.36 * k, 0.3, 0.04); b.box(0.04, 0.265, 0.135, LL.dark(look.suitcase, 0.2), 0.29 * k, 0.05, 0.04); }
    if (look.cone) { b.cyl(0.07, 0.01, 0.17, 6, '#e0a860', 0.28 * k, 0.42 * k, 0.12); b.ball(0.085, '#ff8fab', 0.28 * k, 0.42 * k + 0.2, 0.12, 1); }
    if (look.flower) { b.cyl(0.015, 0.015, 0.26, 4, '#4fae5e', 0.28 * k, 0.4 * k, 0.12); b.ball(0.085, '#ff6b5c', 0.28 * k, 0.4 * k + 0.3, 0.12, 0); b.ball(0.07, '#ffd45c', 0.2 * k, 0.4 * k + 0.24, 0.13, 0); }
    if (look.teddy) { b.ball(0.1, '#c98a5e', 0.27 * k, 0.48 * k, 0.12, 1); b.ball(0.08, '#c98a5e', 0.27 * k, 0.48 * k + 0.13, 0.13, 1); b.ball(0.035, '#c98a5e', 0.21 * k, 0.48 * k + 0.2, 0.13, 0); b.ball(0.035, '#c98a5e', 0.33 * k, 0.48 * k + 0.2, 0.13, 0); }
    if (look.bag2) { b.box(0.22, 0.24, 0.1, look.bag2, -0.32 * k, 0.24 * k, 0.03); b.box(0.12, 0.09, 0.03, LL.dark(look.bag2, 0.25), -0.32 * k, 0.24 * k + 0.24, 0.03); }
    // friendly visitors at the Space Tower: feelers, a robot's box head, an astronaut's collar and backpack
    if (look.kind === 'alien') { for (const s of [-1, 1]) { b.cyl(0.014, 0.018, 0.22, 4, LL.dark(look.skin, 0.15), s * 0.1 * k, hy + hr * 0.85, 0, 0, -s * 0.35); b.ball(0.055, '#ffd45c', s * 0.15 * k, hy + hr * 0.85 + 0.23, 0, 0); b.ball(0.07 * k, '#ffffff', s * 0.095 * k, hy + 0.03 * k, hr * 0.84, 1, 1, 1, 0.5); b.ball(0.036 * k, '#3a2a3c', s * 0.09 * k, hy + 0.03 * k, hr * 0.99, 0); } }
    if (look.kind === 'robot') { b.box(hr * 1.9, hr * 1.55, hr * 1.5, look.skin, 0, hy - hr * 0.8, -0.02); b.box(hr * 1.5, hr * 0.72, 0.03, '#4a4f86', 0, hy - hr * 0.22, hr * 0.74); for (const s of [-1, 1]) { b.ball(0.045 * k, '#8ff5e4', s * 0.09 * k, hy + 0.03 * k, hr * 0.8, 1); b.ball(0.055, look.top, s * hr * 1.0, hy, 0, 0); } b.cyl(0.015, 0.015, 0.16, 4, '#7d84bd', 0, hy + hr * 0.75, 0); b.ball(0.05, '#ff7ad0', 0, hy + hr * 0.75 + 0.18, 0, 0); b.box(0.2 * k, 0.03, 0.03, '#ff9aa8', 0, hy - hr * 0.5, hr * 0.74); }
    if (look.kind === 'astro') { b.cyl(0.2 * k, 0.22 * k, 0.08, 10, look.suit, 0, 0.84 * k, 0); b.box(0.32 * k, 0.4 * k, 0.16, '#c3c8ea', 0, 0.42 * k, -0.24 * k); b.box(0.16 * k, 0.1 * k, 0.03, look.suit, 0, 0.6 * k, 0.19 * k); b.ball(hr * 1.24, '#f3f5ff', 0, hy + hr * 0.12, -hr * 0.5, 1, 1.05, 1.0, 0.72); b.cyl(0.24 * k, 0.24 * k, 0.05, 10, look.suit, 0, 0.36 * k, 0); }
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
  const DAY_SKY = [
    [0.00, '#ffd9c2', '#fff1e0'], [0.08, '#8fd3f5', '#e6f6ff'], [0.45, '#6cc4f2', '#d9f2ff'], [0.68, '#8ab8ef', '#ffe3bf'],
    [0.76, '#f59a7a', '#ffd29a'], [0.83, '#2c3570', '#6f5a9a'], [0.9, '#1e2756', '#4a3f80'], [0.95, '#7a6aa8', '#f5b8a8'], [1.0, '#ffd9c2', '#fff1e0'],
  ];
  let SKY = DAY_SKY;                       // (the Space Tower has its own: buildings.js)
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
    const S = W.building, st = Math.max(night, S.stars || 0);
    starMat.opacity = st; stars.visible = st > 0.01;
    // the sun crosses the sky in the day, the moon at night
    const sa = LL.clamp(t / 0.8, 0, 1) * Math.PI;
    sunM.position.set(-70 + 140 * (sa / Math.PI), 20 + Math.sin(sa) * 45, -105); sunM.visible = !S.noSun && night < 0.6 && t < 0.82;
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
    let YAW = W.view === 'home' ? -0.24 : 0.2;
    const PITCH = W.view === 'home' ? 0.06 : LL.ui.cardUp() ? 0.24 : 0.12;     // (a question: a little more from above, over the front row)
    const fr = LL.ui.free();
    const fw = Math.max(80, fr.x1 - fr.x0), fh = Math.max(80, fr.y1 - fr.y0);
    let rx0, rx1, ry0, ry1;
    const cy = car.y, asking = LL.ui.cardUp();
    if (W.view === 'home') { rx0 = X0 - 2.2; rx1 = X1 + 1; ry0 = -1.2; ry1 = NF * FH + W.building.roofH; }
    else if (W.view === 'shop') { rx0 = CX - 2.6; rx1 = CX + 2.6; ry0 = cy - 0.7; ry1 = cy + 3.5; }
    // a question is on: closer, so the people to count are big and clear above the card
    else if (asking) { rx0 = fw < fh * 1.4 ? 0.1 : -1.4; rx1 = SH1 + 0.3; ry0 = cy - (fh < 220 ? 0.15 : 0.35); ry1 = cy + (fh < 220 ? 2.7 : 3.1); }
    // riding: the queue and our lift as big as can be, and what width is left over shows the first friend's shaft
    else {
      ry0 = cy - 0.7; ry1 = cy + FH + 0.4; rx0 = -1.95;
      const fit = Math.min(fw / 7.8, fh / (ry1 - ry0)), big = Math.min(fit, LL.ui.L.small ? 46 : 92);
      rx1 = rx0 + LL.clamp(fw / big, 7.8, 10.9);
    }
    if (LL.net) rx1 = LL.net.viewX(rx0, rx1, fw / fh * (ry1 - ry0));     // (a friend's lift next door: look a little further right)
    const k = Math.min(fw / (rx1 - rx0), fh / (ry1 - ry0));             // pixels per unit
    const vfov = camera.fov * Math.PI / 180, d = innerHeight / (2 * k * Math.tan(vfov / 2));
    const cx = (rx0 + rx1) / 2, cyy = (ry0 + ry1) / 2;
    const dx = (fr.x0 + fr.x1) / 2 - innerWidth / 2, dy = (fr.y0 + fr.y1) / 2 - innerHeight / 2;
    // With the floor panel on the right the camera stands further to the right to put the lift in the free part; it turns
    // back by as much, so our lift is always seen from the same gentle angle and the wall or post on its right never
    // hides the people in it (checked with rays for every place at every size: NOTES.md).
    if (W.view === 'play') YAW = Math.max(-0.2, YAW - Math.atan(Math.max(0, cx - dx / k - CX) / d));
    right.set(Math.cos(YAW), 0, -Math.sin(YAW));
    want.look.set(cx, cyy, 0).addScaledVector(right, -dx / k);
    want.look.y += dy / k;
    want.pos.set(want.look.x + Math.sin(YAW) * d * Math.cos(PITCH), want.look.y + Math.sin(PITCH) * d, Math.cos(YAW) * d * Math.cos(PITCH));
    want.pos.y = Math.max(1.5, want.pos.y);                             // never under the grass (the shop on a phone held upright)
  }
  W.snapCamera = () => { frameWant(); cam.pos.copy(want.pos); cam.look.copy(want.look); cam.ready = true; applyCam(); };
  function applyCam() {
    camera.position.copy(cam.pos); camera.lookAt(cam.look);
    // (the wide shot of a tall building is from far away: the haze starts behind it)
    const d = cam.pos.distanceTo(cam.look); scene.fog.near = Math.max(60, d + 8); scene.fog.far = scene.fog.near + 130;
  }
  function updateCamera(dt) {
    frameWant();
    if (!cam.ready) { cam.pos.copy(want.pos); cam.look.copy(want.look); cam.ready = true; }
    const k = 1 - Math.exp(-dt * (car.moving ? Math.max(4.5, car.v / 2) : 3));     // (a fast ride: the camera keeps up)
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
    updatePet(dt);
    updatePop(dt);
    if (disco.visible) disco.rotation.y += dt * 1.2;
    if (lightSets.fairy.visible) lightSets.fairy.material.color.setScalar(0.85 + 0.15 * Math.sin(time * 5));
    updateCamera(dt);
  };
})();
