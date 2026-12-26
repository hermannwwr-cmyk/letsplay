/* Little Lift: core.
   The LL namespace, palette, a tiny event bus, storage (lift.*), hold-aware timers, a low-poly mesh builder,
   WebAudio sound effects and an original looping tune, speech, and hub mode (the Let's Play! app protocol, see
   /CLAUDE.md "Hub <-> game protocol"). Loaded first (after three.js); every other file only adds to window.LL. */
(function () {
  'use strict';
  const LL = window.LL = window.LL || {};

  LL.HUB = /[?&]hub=1\b/.test(location.search) && window.parent !== window;
  // Callum mode (the hub asked "Are you Callum?", a 3-year-old): counting 1-5 only, every decoration free (never
  // saved as bought); only in the hub, so the game opened on its own never changes
  LL.callum = LL.HUB && /[?&]callum=1\b/.test(location.search);
  LL.held = false;                       // true while the hub covers us or the page is hidden

  LL.FH = 3.2;                           // floor height in world units

  // Warm palette close to the hub's P (index.html) and the bus game's.
  LL.P = {
    ink: '#3a2a3c', cream: '#fff6e0', paper: '#fdebc8', tan: '#e2c08d', rim: '#d9b57f',
    honey: '#ffb81f', honeyLight: '#ffd45c', honeyDark: '#d98700',
    coral: '#ff6b5c', rose: '#ff8fab', teal: '#19a79b', mint: '#8fe0c4',
    leaf: '#6fc45a', grass: '#7cc95f', grassDark: '#5aa848', pine: '#2a8f6c',
    sky: '#63c2f0', berry: '#5d73e8', plum: '#8e62c8', wood: '#c58a55',
  };

  // ---------- events ----------
  const handlers = Object.create(null);
  LL.on = (name, fn) => { (handlers[name] || (handlers[name] = [])).push(fn); return fn; };
  LL.emit = (name, data) => {
    const l = handlers[name]; if (!l) return;
    for (const fn of l.slice()) { try { fn(data); } catch (e) { console.error('[LL] ' + name, e); } }
  };

  // ---------- storage (every access in try/catch; works without storage) ----------
  LL.store = {
    get(key, def) { try { const v = localStorage.getItem('lift.' + key); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
    set(key, val) { try { localStorage.setItem('lift.' + key, JSON.stringify(val)); } catch (e) { /* no storage */ } },
  };
  const DEFAULT_LOOK = () => ({ paint: 'cream', buttons: 'round', lights: 'plain', paper: 'plain', bell: 'dingdong' });
  const DEFAULT_SAVE = () => ({
    coins: 0,            // never taken away except by buying
    trips: 0,            // finished trips (the launcher's stars)
    questions: 0,        // answered questions
    skill: 0,            // how the sums are going (game.js: 0-4.6, its whole part is the level)
    owned: [],           // decorations bought ('paint:coral', 'lights:fairy', ...); the free ones are always owned
    look: DEFAULT_LOOK(),
    callumLook: DEFAULT_LOOK(),   // Callum mode keeps its own look: everything is free for him, nothing is bought
    building: 'flats',   // where the lift is (buildings.js); Callum's own choice is kept apart, like his look
    callumBuilding: 'flats',
    met: {},             // how often each floor above 10 was visited ({12: 2}): the floor-reading tasks wait for this
    seen: {},            // first-time things ({intro: true, reading: true, 'b:mall': true})
  });
  LL.DEFAULT_LOOK = DEFAULT_LOOK;
  LL.save = (function () {
    const s = DEFAULT_SAVE(), got = LL.store.get('save', null);
    if (got && typeof got === 'object') {
      s.coins = Math.max(0, Math.min(9999, +got.coins | 0));
      s.trips = Math.max(0, +got.trips | 0);
      s.questions = Math.max(0, +got.questions | 0);
      s.skill = typeof got.skill === 'number' && isFinite(got.skill) ? got.skill : 0;
      s.owned = Array.isArray(got.owned) ? got.owned.filter((v) => typeof v === 'string') : [];
      for (const lk of ['look', 'callumLook']) if (got[lk] && typeof got[lk] === 'object') for (const k in s[lk]) if (typeof got[lk][k] === 'string') s[lk][k] = got[lk][k];
      for (const k of ['building', 'callumBuilding']) if (typeof got[k] === 'string') s[k] = got[k];
      if (got.met && typeof got.met === 'object') for (const k in got.met) if (+k > 10 && +k <= 20) s.met[+k] = Math.max(0, +got.met[k] | 0);
      if (got.seen && typeof got.seen === 'object' && !Array.isArray(got.seen)) s.seen = got.seen;
    }
    return s;
  })();
  LL.saveNow = () => LL.store.set('save', LL.save);
  // the lift's decorations in use: Callum's own (all free) in Callum mode, else the ones chosen and bought
  LL.look = () => (LL.callum ? LL.save.callumLook : LL.save.look);

  // ---------- small helpers ----------
  LL.css = (text) => { const s = document.createElement('style'); s.textContent = text; document.head.appendChild(s); return s; };
  LL.el = (tag, cls, parent, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    if (parent) parent.appendChild(e);
    return e;
  };
  // A button that fires on pointerup (iOS only allows sound and speech to start when the finger lifts).
  LL.tap = (el, fn) => {
    let down = false;
    el.addEventListener('pointerdown', (e) => { down = true; el.classList.add('pressed'); e.preventDefault(); });
    el.addEventListener('pointerup', (e) => { if (!down) return; down = false; el.classList.remove('pressed'); LL.audio.unlock(); fn(e); });
    el.addEventListener('pointerleave', () => { down = false; el.classList.remove('pressed'); });
    el.addEventListener('pointercancel', () => { down = false; el.classList.remove('pressed'); });
    return el;
  };
  LL.rand = (a, b) => a + Math.random() * (b - a);
  LL.randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  LL.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  LL.shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; };
  LL.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  LL.smooth = (t) => { t = LL.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const hexN = (c) => { c = String(c || '#000000').replace('#', ''); if (c.length === 3) c = c.replace(/./g, '$&$&'); return parseInt(c.slice(0, 6), 16) || 0; };
  const toHex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(LL.clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  LL.mix = (a, b, t) => { const A = hexN(a), Z = hexN(b), m = (s) => ((A >> s) & 255) * (1 - t) + ((Z >> s) & 255) * t; return toHex(m(16), m(8), m(0)); };
  LL.dark = (c, t = 0.22) => LL.mix(c, '#000000', t);
  LL.light = (c, t = 0.35) => LL.mix(c, '#ffffff', t);
  // "1 person", "3 people"
  LL.pl = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  // Timers that stand still while the game is held (the hub's cards, a hidden page) and then carry on with the
  // time they had left. Use LL.later for every game-flow timer; LL.cancelLater(handle) stops one.
  const timers = new Set();
  LL.later = (ms, fn) => {
    const t = { ms: Math.max(0, +ms || 0), start: performance.now(), id: 0 };
    t.fire = () => { if (!timers.delete(t)) return; try { fn(); } catch (e) { console.error(e); } };
    timers.add(t);
    if (!LL.held) t.id = setTimeout(t.fire, t.ms);
    return t;
  };
  LL.cancelLater = (t) => { if (t && t.fire) { clearTimeout(t.id); timers.delete(t); } };
  LL.wait = (ms) => new Promise((r) => LL.later(ms, r));
  function freezeTimers(on) {
    const now = performance.now();
    for (const t of timers) {
      if (on) { clearTimeout(t.id); t.ms = Math.max(0, t.ms - (now - t.start)); }
      else { t.start = now; t.id = setTimeout(t.fire, t.ms); }
    }
  }

  // ---------- low-poly mesh builder ----------
  // Collects small parts (a flat colour and a transform each) and merges them into ONE flat-shaded, vertex-coloured
  // geometry, so a whole floor of the building is part of a single draw call.
  // y in box/cyl is the BOTTOM of the part.
  const UNIT = {
    box: new THREE.BoxGeometry(1, 1, 1),
  };
  const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
  class Builder {
    constructor() { this.parts = []; }
    add(geo, color, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
      _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e);
      this.parts.push({ geo, color: new THREE.Color(color), m: new THREE.Matrix4().compose(_v.set(x, y, z), _q, _s.set(sx, sy, sz)) });
      return this;
    }
    box(w, h, d, color, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) { return this.add(UNIT.box, color, x, y + h / 2, z, ry, rx, rz, w, h, d); }
    cyl(rTop, rBot, h, seg, color, x = 0, y = 0, z = 0, rx = 0, rz = 0) {
      const m = Math.max(rTop, rBot), key = 'c' + seg + '_' + (rTop / m).toFixed(3) + '_' + (rBot / m).toFixed(3);
      const g = UNIT[key] || (UNIT[key] = new THREE.CylinderGeometry(rTop / m, rBot / m, 1, seg));
      return this.add(g, color, x, y + h / 2, z, 0, rx, rz, m, h, m);
    }
    ball(r, color, x = 0, y = 0, z = 0, detail = 1, sx = 1, sy = 1, sz = 1) {
      const key = 'i' + detail, g = UNIT[key] || (UNIT[key] = new THREE.IcosahedronGeometry(1, detail));
      return this.add(g, color, x, y, z, 0, 0, 0, r * sx, r * sy, r * sz);
    }
    // a flat rectangle facing +z (w x h), its middle at (x, y, z)
    quad(w, h, color, x, y, z, ry = 0) {
      const g = UNIT.quad || (UNIT.quad = new THREE.PlaneGeometry(1, 1));
      return this.add(g, color, x, y, z, ry, 0, 0, w, h, 1);
    }
    geometry() {
      let total = 0;
      for (const p of this.parts) total += p.geo.index ? p.geo.index.count : p.geo.attributes.position.count;
      const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3();
      let o = 0;
      for (const p of this.parts) {
        const src = p.geo.attributes.position, idx = p.geo.index, cnt = idx ? idx.count : src.count;
        for (let i = 0; i + 2 < cnt; i += 3) {
          a.fromBufferAttribute(src, idx ? idx.getX(i) : i).applyMatrix4(p.m);
          b.fromBufferAttribute(src, idx ? idx.getX(i + 1) : i + 1).applyMatrix4(p.m);
          c.fromBufferAttribute(src, idx ? idx.getX(i + 2) : i + 2).applyMatrix4(p.m);
          ab.subVectors(b, a); ac.subVectors(c, a); ab.cross(ac);
          const len = ab.length(); if (len === 0) continue;
          ab.multiplyScalar(1 / len);
          for (const v of [a, b, c]) {
            pos[o] = v.x; pos[o + 1] = v.y; pos[o + 2] = v.z;
            nor[o] = ab.x; nor[o + 1] = ab.y; nor[o + 2] = ab.z;
            col[o] = p.color.r; col[o + 1] = p.color.g; col[o + 2] = p.color.b;
            o += 3;
          }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos.slice(0, o), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor.slice(0, o), 3));
      g.setAttribute('color', new THREE.BufferAttribute(col.slice(0, o), 3));
      g.computeBoundingSphere();
      return g;
    }
    mesh(material) { return new THREE.Mesh(this.geometry(), material || LL.mat); }
  }
  LL.builder = () => new Builder();
  LL.mat = new THREE.MeshLambertMaterial({ vertexColors: true });

  // ---------- audio ----------
  // One AudioContext with a master gain -> {sfx, music}. Sound setting: mute (all sound) and music.
  // Standalone it is saved as lift.sound; in hub mode the hub owns it (time messages), see CLAUDE.md.
  const A = LL.audio = { ctx: null, master: null, sfxBus: null, musicBus: null, unlocked: false, mute: false, music: true, ducked: false };
  if (!LL.HUB) { const s = LL.store.get('sound', null); if (s) { A.mute = !!s.mute; A.music = s.music !== false; } }
  A.ensure = function () {
    if (A.ctx) return A.ctx;
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    try { A.ctx = new C(); } catch (e) { return null; }
    A.master = A.ctx.createGain(); A.master.connect(A.ctx.destination);
    A.sfxBus = A.ctx.createGain(); A.sfxBus.connect(A.master);
    A.musicBus = A.ctx.createGain(); A.musicBus.connect(A.master);
    A.apply();
    return A.ctx;
  };
  A.apply = function () {
    if (!A.ctx) return;
    const t = A.ctx.currentTime;
    A.master.gain.setTargetAtTime(A.mute ? 0 : 1, t, 0.03);
    A.musicBus.gain.setTargetAtTime(A.music ? (A.ducked ? 0.35 : 1) : 0, t, 0.1);
  };
  // Change the sound setting. fromChild: the child tapped our own button (hub mode then tells the hub).
  A.setSound = function (mute, music, fromChild) {
    A.mute = !!mute; A.music = !!music;
    A.apply();
    if (A.mute) { try { speechSynthesis.cancel(); } catch (e) { /* none */ } }
    if (LL.HUB) { if (fromChild) { soundSent = { mute: A.mute, music: A.music, until: performance.now() + 2000 }; LL.hub.post({ hub: 'sound', mute: A.mute, music: A.music }); } }
    else LL.store.set('sound', { mute: A.mute, music: A.music });
    LL.emit('sound:changed', { mute: A.mute, music: A.music });
  };
  A.unlock = function () {
    const ctx = A.ensure();
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older iOS */ }
    if (ctx && ctx.state !== 'running' && !LL.held) { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ } }
    if (!A.unlocked && ctx) {
      A.unlocked = true;
      try { const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0); } catch (e) { /* ignore */ }
      try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) { /* no speech */ }
      LL.emit('audio:unlocked');
    }
  };
  for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, () => A.unlock(), { passive: true });
  A.suspend = () => { if (A.ctx && A.ctx.state === 'running') { try { A.ctx.suspend(); } catch (e) { /* ignore */ } } };
  A.resume = () => { if (A.ctx && A.unlocked && A.ctx.state !== 'running') { try { const p = A.ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ } } };

  // tone(freq, dur, opts): one synth note into the sfx bus (or opts.bus). Peaks: effects <= 0.14.
  function tone(freq, dur, o = {}) {
    const ctx = A.ctx; if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + (o.at || 0);
    if (freq > 0) while (freq < 130) freq *= 2;          // phone speakers don't play much below ~130 Hz
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, o.slide), t + dur);
    const v = Math.min(0.14, o.vol == null ? 0.1 : o.vol);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (o.attack || 0.012));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(o.bus || A.sfxBus);
    osc.start(t); osc.stop(t + dur + 0.05);
  }
  LL.tone = tone;
  const N = (semi) => 440 * Math.pow(2, (semi - 9) / 12);   // semitones from C4 (0 = C4)
  LL.N = N;
  // The lift's bells (the Bell decoration picks one; all our own little phrases)
  const BELLS = {
    dingdong() { tone(N(19), 0.5, { type: 'sine', vol: 0.11 }); tone(N(15), 0.7, { type: 'sine', vol: 0.11, at: 0.32 }); },
    chime() { [24, 28, 31].forEach((s, i) => tone(N(s), 0.6, { type: 'sine', vol: 0.08, at: i * 0.14 })); },
    xylo() { [12, 16, 19, 24, 19].forEach((s, i) => tone(N(s + 12), 0.16, { type: 'triangle', vol: 0.09, at: i * 0.09 })); },
    cuckoo() { tone(N(21), 0.22, { type: 'sine', vol: 0.11 }); tone(N(17), 0.32, { type: 'sine', vol: 0.11, at: 0.26 }); tone(N(21), 0.22, { type: 'sine', vol: 0.09, at: 0.7 }); tone(N(17), 0.32, { type: 'sine', vol: 0.09, at: 0.96 }); },
  };
  LL.sfx = {
    click() { tone(N(19), 0.06, { type: 'square', vol: 0.05 }); },
    pop() { tone(N(12), 0.09, { vol: 0.09, slide: N(24) }); },
    press() { tone(N(24), 0.07, { type: 'sine', vol: 0.09 }); tone(N(31), 0.09, { type: 'sine', vol: 0.06, at: 0.05 }); },
    coin() { tone(N(23), 0.08, { type: 'square', vol: 0.06 }); tone(N(28), 0.22, { type: 'square', vol: 0.06, at: 0.07 }); },
    right() { [0, 4, 7, 12].forEach((s, i) => tone(N(12 + s), 0.2, { vol: 0.1, at: i * 0.08 })); },
    wrong() { tone(N(7), 0.18, { vol: 0.08 }); tone(N(4), 0.26, { vol: 0.08, at: 0.16 }); },  // a soft "hmm"
    door() { tone(N(7), 0.3, { type: 'sine', vol: 0.06, slide: N(2) }); tone(N(19), 0.08, { type: 'sine', vol: 0.03, at: 0.25 }); },
    bell(kind) { (BELLS[kind] || BELLS[LL.look().bell] || BELLS.dingdong)(); },
    floor() { tone(N(31), 0.05, { type: 'sine', vol: 0.045 }); },          // passing a floor: a tiny tick
    tick() { tone(N(31), 0.04, { type: 'sine', vol: 0.05 }); },
    cheer() { [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => tone(N(12 + s), 0.18, { type: 'square', vol: 0.05, at: i * 0.07 })); },
    jingle() { [19, 23, 26, 31].forEach((s, i) => tone(N(s), 0.12, { type: 'square', vol: 0.045, at: i * 0.07 })); tone(N(36), 0.4, { type: 'sine', vol: 0.09, at: 0.3 }); },
    sparkle() { [31, 35, 38, 43].forEach((s, i) => tone(N(s), 0.14, { type: 'sine', vol: 0.05, at: i * 0.06 })); },
    meow() { tone(N(21), 0.35, { type: 'sine', vol: 0.07, slide: N(14), attack: 0.06 }); },
    woof() { tone(N(10), 0.13, { type: 'triangle', vol: 0.1, slide: N(3) }); tone(N(12), 0.15, { type: 'triangle', vol: 0.1, slide: N(4), at: 0.22 }); },
    squawk() { [26, 31, 24].forEach((s, i) => tone(N(s), 0.13, { type: 'triangle', vol: 0.07, slide: N(s - 5), at: i * 0.15 })); },
    beep() { [24, 31, 28, 36].forEach((s, i) => tone(N(s), 0.09, { type: 'square', vol: 0.04, at: i * 0.1 })); },
    whoosh() { tone(N(0), 0.55, { type: 'sine', vol: 0.09, slide: N(28), attack: 0.08 }); [24, 28, 31].forEach((s, i) => tone(N(s), 0.3, { type: 'sine', vol: 0.06, at: 0.4 + i * 0.07 })); },
    boing() { tone(N(0), 0.2, { type: 'sine', vol: 0.09, slide: N(14) }); },
    lullaby() { [[16, 0], [12, 0.5], [14, 1.0], [7, 1.5], [12, 2.2], [9, 2.7], [7, 3.2], [0, 3.9]].forEach(([s, at]) => tone(N(s), 0.7, { type: 'sine', vol: 0.07, at, attack: 0.08 })); },
    snore() { tone(N(0), 0.9, { type: 'sine', vol: 0.04, slide: N(5), attack: 0.3 }); },
  };
  LL.bells = Object.keys(BELLS);
  // The lift's soft hum while it moves, level 0..1 (main loop). Kept above 130 Hz for phone speakers.
  let hum = null;
  LL.sfx.hum = function (level) {
    const ctx = A.ctx; if (!ctx || ctx.state !== 'running') return;
    if (!hum) {
      const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'triangle'; f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0;
      o.connect(f); f.connect(g); g.connect(A.sfxBus); o.start();
      hum = { o, f, g };
    }
    const t = ctx.currentTime;
    hum.g.gain.setTargetAtTime(0.035 * level, t, 0.12);
    hum.o.frequency.setTargetAtTime(150 + 60 * level, t, 0.2);
  };

  // ---------- music: an original, gentle 4-bar loop (F major, a little lilting tune) ----------
  const SONG = {
    bpm: 104,
    // 8th-note steps, semitones from C4, null = rest
    lead: [17, null, 21, 24, 22, null, 21, 19, 17, null, 19, 21, 19, null, null, null,
           21, null, 24, 26, 24, 22, 21, null, 19, 21, 17, null, 17, null, null, null],
    bass: [5, null, 12, null, 10, null, 12, null, 0, null, 7, null, 7, null, 4, null,
           5, null, 12, null, 10, null, 9, null, 7, null, 0, null, 5, null, 12, null],
  };
  const M = LL.music = { on: false, step: 0, next: 0, timer: null };
  M.start = function () {
    if (M.on || LL.hub.paused) return; M.on = true;
    const ctx = A.ensure(); if (!ctx) return;
    M.next = ctx.currentTime + 0.1;
    M.timer = setInterval(M.tick, 90);
  };
  M.stop = function () { M.on = false; clearInterval(M.timer); M.timer = null; };
  M.tick = function () {
    const ctx = A.ctx; if (!ctx || ctx.state !== 'running' || LL.held) return;
    if (M.next < ctx.currentTime - 0.2) M.next = ctx.currentTime + 0.05;   // skip notes missed while paused
    while (M.next < ctx.currentTime + 0.25) {
      const dur = 60 / SONG.bpm / 2, len = SONG.lead.length;
      if (M.step >= len) M.step = 0;
      const at = M.next - ctx.currentTime, l = SONG.lead[M.step], b = SONG.bass[M.step];
      if (l != null) {
        tone(N(l), dur * 1.6, { type: 'sine', vol: 0.04, at, bus: A.musicBus, attack: 0.01 });
        tone(N(l + 12), dur * 0.6, { type: 'triangle', vol: 0.01, at, bus: A.musicBus });
      }
      if (b != null) tone(N(b), dur * 1.8, { type: 'sine', vol: 0.06, at, bus: A.musicBus });
      M.step++; M.next += dur;
    }
  };

  // ---------- speech ----------
  // LL.say(text, {queue}) -> Promise resolved when done (or after a safety timeout). Cuts current speech unless queue.
  // Hold-aware: while held nothing is spoken (requests wait for the release); a line cut off by a hold is said again
  // afterwards and its promise only resolves then, so flows that await speech carry on exactly where they were.
  const heard = new Set();
  LL.heard = (text) => heard.has(String(text));
  const active = new Set();
  let heldItems = [], waiting = [];
  LL.pending = (text) => { text = String(text); for (const it of active) if (it.text === text) return true; return heldItems.some((it) => it.text === text) || waiting.some((it) => it.text === text); };
  LL.spoken = [];                        // the last lines asked for (for tests and tools)
  function speak(item) {
    LL.spoken.push(item.text); if (LL.spoken.length > 60) LL.spoken.shift();
    if (A.mute || !window.speechSynthesis) { LL.later(300 + item.text.length * 40, item.resolve); return; }
    item.held = false; item.finished = false;
    const token = item.token = {};
    const done = () => {
      if (item.finished || item.token !== token) return;
      item.finished = true; LL.cancelLater(item.safety);
      active.delete(item);
      if (!active.size) { A.ducked = false; A.apply(); }
      if (!item.held) item.resolve();
    };
    try {
      if (!item.queue) speechSynthesis.cancel();
      speechSynthesis.resume();
      const u = new SpeechSynthesisUtterance(item.text);
      u.rate = 0.88; u.pitch = 1.1; u.lang = 'en-GB';
      try { const v = kidVoice(); if (v) { u.voice = v; u.lang = v.lang; } } catch (e) { /* the default voice */ }
      const t0 = performance.now();
      u.onend = () => { if (performance.now() - t0 > 700 && !item.held) heard.add(item.text); done(); };
      u.onerror = done;
      u.onstart = () => { heard.add(item.text); };
      active.add(item);
      item.safety = LL.later(1500 + item.text.length * 90, done);
      A.ducked = true; A.apply();
      speechSynthesis.speak(u);
    } catch (e) { done(); }
  }
  // The friendliest voice the device offers (the same list as the bus game), else the default voice.
  const KID_VOICES = ['Samantha', 'Karen', 'Moira', 'Serena', 'Kate', 'Tessa', 'Catherine', 'Martha', 'Stephanie', 'Ava',
    'Google UK English Female', 'Google US English', 'Microsoft Libby', 'Microsoft Sonia', 'Microsoft Aria', 'Microsoft Jenny'];
  let kidV, kidVTried = false;
  function kidVoice() {
    if (kidV !== undefined && kidVTried) return kidV;
    let list = []; try { list = (window.speechSynthesis && speechSynthesis.getVoices()) || []; } catch (e) { /* none */ }
    if (!list.length) return null;
    kidVTried = true; kidV = null;
    const en = list.filter((v) => /^en/i.test(v.lang || ''));
    for (const name of KID_VOICES) { const v = en.find((x) => x.name.indexOf(name) >= 0); if (v) { kidV = v; break; } }
    return kidV;
  }
  try { if (window.speechSynthesis && speechSynthesis.addEventListener) speechSynthesis.addEventListener('voiceschanged', () => { kidVTried = false; kidV = undefined; }); } catch (e) { /* ignore */ }
  LL.say = function (text, opts = {}) {
    return new Promise((resolve) => {
      const item = { text: String(text), queue: !!opts.queue, resolve };
      if (LL.held) { waiting.push(item); return; }
      // the same line asked for again while it is still being said: let it finish instead of starting over
      if (!item.queue) for (const it of active) if (it.text === item.text && !it.finished && !it.held) { const r0 = it.resolve; it.resolve = () => { r0(); resolve(); }; return; }
      speak(item);
    });
  };
  LL.hush = () => { try { speechSynthesis.cancel(); } catch (e) { /* none */ } };
  function holdSpeech(on, short) {
    if (on) {
      heldItems = [...active].filter((it) => !it.finished);
      for (const it of heldItems) { it.held = true; LL.cancelLater(it.safety); }
      active.clear(); A.ducked = false;
      LL.hush();
      return;
    }
    let again = heldItems; heldItems = [];
    let next = waiting; waiting = [];
    const cut = next.map((it) => !it.queue).lastIndexOf(true);
    if (cut >= 0) { for (const it of again.concat(next.slice(0, cut))) it.resolve(); again = []; next = next.slice(cut); }
    if (short) { for (const it of again) it.resolve(); again = []; }
    again.concat(next).forEach((it, i) => { it.queue = i > 0; speak(it); });
  }

  // ---------- hub mode ----------
  // The protocol plumbing (time, hold, pause, sound) lives here; the flow on top of it (clock chip, last-minute
  // warning, goodnight, stars) is in main.js and ui.js.
  LL.hub = {
    on: LL.HUB, limit: 0, left: null, used: 0, share: 0, slept: false, paused: false, gotTime: false,
    post(msg) { if (!LL.HUB) return; try { window.parent.postMessage(msg, '*'); } catch (e) { /* ignore */ } },
    timeUp() { return LL.HUB && this.limit > 0 && this.left != null && this.left <= 0; },
    sleep() { if (!LL.HUB || this.slept) return; this.slept = true; this.post({ hub: 'sleep' }); },
  };
  // For a moment after the child taps our own sound button, an older value still on its way doesn't undo the tap.
  let soundSent = null;
  if (LL.HUB) {
    document.documentElement.classList.add('hub', 'hub-sound-wait');
    addEventListener('message', (e) => {
      if (e.source !== window.parent) return;
      const d = e.data;
      if (!d || typeof d !== 'object' || typeof d.hub !== 'string') return;
      const H = LL.hub;
      if (d.hub === 'time') {
        H.limit = Math.max(0, +d.limit || 0);
        H.left = H.limit > 0 && d.left != null && isFinite(+d.left) ? Math.max(0, Math.floor(+d.left)) : null;
        H.used = +d.used || 0;
        H.share = H.limit > 0 ? LL.clamp(+d.share || 0, 0, 1) : 0;
        H.gotTime = true;
        if (typeof d.mute === 'boolean' && typeof d.music === 'boolean') {
          let ok = true;
          if (soundSent) {
            if (soundSent.mute === d.mute && soundSent.music === d.music) soundSent = null;
            else if (performance.now() < soundSent.until) ok = false;
            else soundSent = null;
          }
          if (ok && (d.mute !== A.mute || d.music !== A.music)) A.setSound(d.mute, d.music, false);
        }
        document.documentElement.classList.remove('hub-sound-wait');
        LL.emit('hub:time', H);
      } else if (d.hub === 'hold') {
        LL.setHeld('hub', !!d.on);
      } else if (d.hub === 'pause') {
        H.paused = true;
        LL.setHeld('pause', true);         // never released: the frame is about to be removed
        M.stop(); LL.hush();
      }
    });
  }
  // Several reasons can hold the game (a hub card, a hidden page, pause); it runs only when none do.
  // Held: no updates (main.js), no LL.later timers, no speech, audio suspended. Released: everything carries on.
  const holds = new Set();
  let heldAt = 0;
  LL.setHeld = function (why, on) {
    if (on) holds.add(why); else holds.delete(why);
    const was = LL.held; LL.held = holds.size > 0;
    if (LL.held === was) return;
    if (LL.held) { heldAt = performance.now(); freezeTimers(true); holdSpeech(true); A.suspend(); }
    else { freezeTimers(false); A.resume(); holdSpeech(false, performance.now() - heldAt < 500); }
    LL.emit('held', { on: LL.held });
  };
})();
