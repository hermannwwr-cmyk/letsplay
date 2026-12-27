/* Little Lift: playing together (always on, like Little Bus Captain's games/bus3d/js/net.js, whose design this follows).
   Each child runs their own lift (own trips, questions and coins) and sees the others: up to two friends in the SAME
   building are real lifts gliding in the shafts beside ours (W.FRIEND_SHAFTS), and every friend who is playing is a
   little chip at the top right (their lift's colour, their building, the floor they are on). Tapping a chip or a
   friend's lift rings their bell: a "ding!" and a wave; on the other device our lift flashes and rings softly, and
   that child can ring back. Lifts standing at the same floor wave to each other. Gentle: no racing, no scores.
   No names, no chat, no free text, no codes: only the building id, the lift's height and target, how many people are
   in it (and three colours each), the decoration ids and bells are sent. Nothing personal.

   Everything that comes in is checked: known ids only, floors inside that friend's building, 0-10 people, colours as
   digits, per-sender limits (states 20/s, people 5/s, looks every 2 s, bells every 1.5 s, the sky once a second);
   anything else is dropped. A friend's message can only change that friend's lift and chip (and, from the one who
   keeps the sky, the time of day): never our trip, question, coins, or a line being said.

   Rooms: 'lift-world-1', -2, ... of up to 10 on the owner's relay (relay/worker.js, the same one as the bus; nothing
   there is changed). Start at the last room that worked (lift.worldroom); full -> the next one at once; alone in a
   higher room for a minute -> from room 1 again, so players gather. Offline or unreachable is SILENT: play alone,
   retry with backoff (2 s doubling to 60 s, at once on 'online' or when the page shows again). Alone in a room only the
   ping goes out (every 20 s); hidden for a minute we leave the room (the relay is on a free plan with a daily limit).

   Messages (small JSON; the relay adds {from}):
     {t:'s', d:[building, height in floors (4.25), floor aimed at, people, flags]}   about 8/s while moving, else on
         a change and every 3 s (put away: every 20 s, hidden: once); flags 1 doors open, 2 moving, 4 busy (a stop or a question), 8 asleep, 16 parked
         (held by the hub or the page hidden), 32 in the shop, 64 on the home screen
     {t:'p', p:['f65420fdb0', ...]}   the people in the lift: top, hair and skin (3 hex digits each) and kid 0/1;
         on a change and with every 'hi'
     {t:'hi', look:{pa, li, wa, be}}  paint, lights, wallpaper and bell ids: on arrival, on a change, every 20 s
     {t:'bell'} (to one member)       ding!
     {t:'sky', d}                     the time of day (or -1), from whoever has been in the room longest, every 3 s;
                                      our own bedtime night (hub mode) always wins and is never sent
     {t:'bye', why}                   'sleep' | 'home', just before leaving

   Spoken lines are short, rare (LINE_GAP) and only at a calm moment (G.phase 'call'); in Callum mode only
   an answer to his own tap. Bells never sound while a stop or a question is on: they wait a few seconds or are let go.

   API: LL.net.status() 'offline'|'connecting'|'alone'|'together', room(), friends() [{id, building, floor, people,
   playing, paint}], ring(id), init(), update(dt), leave(why), and two small helpers other files call:
     viewX(rx0, rx1, freeW)   world.js: how far right the play camera should look, so a friend's lift next door shows
     meetFloor(floors, used)  game.js: now and then a trip's first stop is the floor a friend is at or heading for
   Event: 'net:friends' {n}.
   Test only: ?relay=ws://127.0.0.1:8787 (a local `wrangler dev`; only localhost addresses are accepted). */
(function () {
  'use strict';
  const LL = window.LL, W = LL.world, G = LL.game, U = LL.ui;
  const N = LL.net = { self: -1, MAX: 10 };
  const FONT = "'Fredoka', ui-rounded, system-ui, sans-serif";
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const nowS = () => performance.now() / 1000;

  const RELAY = 'wss://bus-captain-rooms.hermannwwr.workers.dev';
  const RELAY_TEST = (location.search.match(/[?&]relay=(wss?:\/\/(?:127\.0\.0\.1|localhost)(?::\d{2,5})?)(?=[&#/]|$)/) || [])[1] || null;
  const RELAY_URL = RELAY_TEST || RELAY;

  // ================= the relay transport (a WebSocket to a room; the same as the bus game's) =================
  function wsTransport(base) {
    const T = {};
    let ws = null, state = 'idle', openT = 0, pingT = 0, probeT = 0, heard = 0, pongs = 0;
    const call = (fn, ...a) => { if (T[fn]) { try { T[fn](...a); } catch (e) { console.error(e); } } };
    const offline = () => end('lost');                         // the device says the network went away
    function cleanup() {
      clearTimeout(openT); clearInterval(pingT); clearTimeout(probeT); openT = pingT = probeT = 0;
      removeEventListener('offline', offline);
      if (ws) { const w = ws; ws = null; w.onopen = w.onmessage = w.onclose = w.onerror = null; try { w.close(1000, 'bye'); } catch (e) { /* closed */ } }
    }
    const fail = (k) => { if (state === 'done') return; state = 'done'; cleanup(); call('onError', k); };
    const end = (why) => { if (state !== 'open') return; state = 'done'; cleanup(); call('onClose', why); };
    T.connect = function (room) {
      state = 'opening';
      try { ws = new WebSocket(base.replace(/\/+$/, '') + '/room/' + room); } catch (e) { setTimeout(() => fail('offline'), 0); return; }
      openT = setTimeout(() => fail('offline'), 10000);
      ws.onmessage = (e) => {
        heard = performance.now();
        if (typeof e.data !== 'string' || e.data.length > 8192) return;
        let m; try { m = JSON.parse(e.data); } catch (err) { return; }
        if (!m || typeof m !== 'object' || Array.isArray(m)) return;
        if ('from' in m) {                                   // a friend's message
          if (state !== 'open' || !Number.isInteger(m.from)) return;
          call('onMessage', m.from, m);
          return;
        }
        if (m.t === 'welcome' && state === 'opening') {
          clearTimeout(openT); state = 'open';
          pingT = setInterval(() => {
            if (performance.now() - heard > 50000) { end('lost'); return; }   // no pong: the link is dead
            T.send({ t: 'ping' });
          }, 20000);
          addEventListener('offline', offline);
          call('onOpen', { self: m.id | 0, peers: (Array.isArray(m.members) ? m.members : []).filter(Number.isInteger) });
        } else if (m.t === 'full') fail('full');
        else if (state !== 'open') return;
        else if (m.t === 'pong') pongs++;
        else if (m.t === 'join' && Number.isInteger(m.id)) call('onPeerJoin', m.id);
        else if (m.t === 'leave' && Number.isInteger(m.id)) call('onPeerLeave', m.id);
      };
      ws.onclose = (e) => { if (state === 'open') end('lost'); else fail(e && e.code === 4001 ? 'full' : 'offline'); };
      ws.onerror = () => { /* onclose follows */ };
    };
    T.send = function (msg) {
      if (state !== 'open' || !ws || ws.readyState !== 1 || ws.bufferedAmount > 65536) return;
      try { ws.send(JSON.stringify(msg)); } catch (e) { /* dropped */ }
    };
    // the page was away (a tablet that slept): is the link still there? No pong in 6 s: start again (messages that were
    // waiting from before the sleep prove nothing)
    T.probe = function () {
      if (state !== 'open' || probeT) return;
      const h = pongs; T.send({ t: 'ping' });
      probeT = setTimeout(() => { probeT = 0; if (pongs === h) end('lost'); }, 6000);
    };
    T.close = function () { state = 'done'; cleanup(); };
    return T;
  }
  const canTry = () => navigator.onLine !== false && typeof WebSocket === 'function';

  // ================= buildings (buildings.js has the list) =================
  function floorsOf(id) { const l = W.BUILDINGS; for (let i = 0; i < l.length; i++) if (l[i].id === id) return l[i].floors; return 0; }      // 0 = a building we don't know
  const myBuilding = () => W.building.id;
  const shaft = (i) => W.FRIEND_SHAFTS[i] || null;
  const floorH = () => W.floorY(2) - W.floorY(1);
  const heightNow = () => 1 + (W.car.y - W.floorY(1)) / floorH();       // our lift's height, counted in floors

  // ================= what we send =================
  const F_DOORS = 1, F_MOVE = 2, F_BUSY = 4, F_SLEEP = 8, F_PARK = 16, F_SHOP = 32, F_HOME = 64;
  const F_AWAY = F_SLEEP | F_PARK | F_SHOP | F_HOME;                       // not out with their lift: not drawn
  let T = null, link = 'offline', members = new Set(), tickT = 0;           // link: offline | connecting | open
  let lastKey = '', lastAt = 0, lastHi = '', hiAt = 0, lastPpl = '', skyAt = 0, staleAt = 0, newcomer = false, parkAt = 0;
  const send = (msg) => { if (T && link === 'open') T.send(msg); };
  // Who keeps the sky: the one who has been in the room longest (not the lowest id: a newcomer gets the lowest FREE id,
  // so everybody's sky would run back to the newcomer's morning). elders = the members who were here before us; we keep
  // it when none of them is awake. Just after coming in we don't know that yet, so we wait and listen first.
  let elders = new Set(), openAt = 0;
  function keeper() {
    if (!elders.size) return true;
    if (performance.now() - openAt < 12000) return false;
    for (const id of elders) { const r = remotes.get(id), s = r && latest(r); if (s && !(s.fl & F_PARK) && nowS() - r.heard < 12) return false; }
    return true;
  }

  function aboard() { let n = 0; for (const p of G.riders) if (p.inCar) n++; return Math.min(10, n); }
  function myState() {
    const car = W.car, y = Math.round(heightNow() * 100) / 100, fl = W.building.floors;
    const here = LL.clamp(car.floor | 0, 1, fl);
    const aim = (G.phase === 'call' || G.phase === 'moving') && G.target ? G.target : car.moving ? car.to : here;
    let f = 0;
    if (W.doorsOpen()) f |= F_DOORS;
    if (car.moving) f |= F_MOVE;
    if (G.busy()) f |= F_BUSY;
    if (LL.bedtime) f |= F_SLEEP;
    if (LL.held || document.hidden) f |= F_PARK;
    if (!U.playing()) f |= U.homeShown() ? F_HOME : F_SHOP;
    return [myBuilding(), y, LL.clamp(aim | 0, 1, fl), aboard(), f];
  }
  function myLook() { const l = LL.look(); return { pa: l.paint, li: l.lights, wa: l.paper, be: l.bell }; }
  function sendHi(force) {
    const look = myLook(), key = JSON.stringify(look);
    if (!force && key === lastHi) return;
    lastHi = key; hiAt = performance.now(); send({ t: 'hi', look });
  }
  const hex3 = (c) => { const m = /^#([0-9a-f])[0-9a-f]([0-9a-f])[0-9a-f]([0-9a-f])[0-9a-f]$/i.exec(c || ''); return m ? (m[1] + m[2] + m[3]).toLowerCase() : 'aac'; };
  function sendPeople(force) {
    let key = ''; const out = [];
    for (const p of G.riders) if (p.inCar && out.length < 10) { const s = hex3(p.look.top) + hex3(p.look.hair) + hex3(p.look.skin) + (p.look.kid ? 1 : 0); out.push(s); key += s; }
    if (!force && key === lastPpl) return;
    lastPpl = key; send({ t: 'p', p: out });
  }

  // ================= what comes in: checked, or dropped =================
  const cat = (id) => { const c = (U.SHOP || []).find((x) => x.id === id); return c ? c.items.map((i) => i[0]) : []; };
  function cleanLook(l) {
    if (!l || typeof l !== 'object' || Array.isArray(l)) return null;
    // an id we don't know (a newer game?) becomes the plain one
    const known = (c, v, def) => (typeof v === 'string' && cat(c).includes(v) ? v : def);
    return { pa: typeof l.pa === 'string' && has(W.PAINTS, l.pa) ? l.pa : 'cream', li: known('lights', l.li, 'plain'), wa: known('paper', l.wa, 'plain'), be: known('bell', l.be, 'dingdong') };
  }
  function cleanState(d) {
    if (!Array.isArray(d) || d.length < 5 || d.length > 8 || typeof d[0] !== 'string') return null;
    const fl = floorsOf(d[0]); if (!fl) return null;
    for (let i = 1; i < 5; i++) if (typeof d[i] !== 'number' || !isFinite(d[i])) return null;
    if (d[1] < 0.5 || d[1] > fl + 0.5) return null;                         // outside the building: ignored
    return { b: d[0], y: LL.clamp(d[1], 1, fl), to: LL.clamp(Math.round(d[2]), 1, fl), n: LL.clamp(Math.round(d[3]), 0, 10), fl: d[4] & 127, t: 0 };                       // (a newer game's extra flags are left out)
  }
  function cleanPeople(a) {
    if (!Array.isArray(a) || a.length > 10) return null;
    for (const s of a) if (typeof s !== 'string' || !/^[0-9a-f]{9}[01]$/.test(s)) return null;
    return a.slice();
  }

  const remotes = new Map();              // friends by member id
  const rate = new Map();                 // per-sender message limits
  let list = [];                          // the friends here, lowest id first (rebuilt when one comes or goes)
  function onMsg(from, m) {
    if (!Number.isInteger(from) || from === N.self) return;
    if (!members.has(from)) { if (members.size >= N.MAX - 1) return; members.add(from); }   // (a message can arrive just before its join)
    const now = performance.now();
    let lim = rate.get(from);
    if (!lim) rate.set(from, lim = { s: 0, sN: 0, p: 0, pN: 0, hi: -1e9, bell: -1e9, sky: -1e9 });
    let r = remotes.get(from);
    switch (m.t) {
      case 's': {
        if (now - lim.s > 1000) { lim.s = now; lim.sN = 0; }
        if (++lim.sN > 20) return;
        const s = cleanState(m.d); if (!s) return;
        if (!r) r = addRemote(from);
        pushSnap(r, s); break;
      }
      case 'p': {
        if (now - lim.p > 1000) { lim.p = now; lim.pN = 0; }
        if (++lim.pN > 5) return;
        const p = cleanPeople(m.p); if (!p) return;
        if (!r) r = addRemote(from);
        r.ppl = p; r.pplV++; break;
      }
      case 'hi': {
        const look = cleanLook(m.look); if (!look) return;
        if (!r) r = addRemote(from);
        const same = r.look && look.pa === r.look.pa && look.li === r.look.li && look.wa === r.look.wa && look.be === r.look.be;
        r.heard = nowS();
        if (same || (r.look && now - lim.hi < 2000)) return;                 // no rapid look changes
        lim.hi = now; r.look = look; r.lookV++; break;
      }
      case 'bell': if (r && now - lim.bell > 1500) { lim.bell = now; bellIn(r); } break;
      case 'sky': if (elders.has(from) && now - lim.sky > 1000) { lim.sky = now; applySky(m.d); } break;
      case 'bye': if (r) r.bye = m.why === 'sleep' ? 'sleep' : 'home'; break;
    }
  }
  function addRemote(id) {
    const t = nowS();
    const r = { id, look: null, lookV: 0, ppl: [], pplV: 0, snaps: [], heard: t, born: t, gone: false, bye: null, met: false, waveAt: -1e9, ringAt: -1e9, news: false };
    remotes.set(id, r); relist(); return r;
  }
  function removeRemote(id) {
    const r = remotes.get(id); if (!r) return;
    r.gone = true; remotes.delete(id); relist();
    if (r.news && r.bye && link === 'open') { byeAt = performance.now(); byeSleep = r.bye === 'sleep'; }
  }
  function relist() { list = [...remotes.values()].sort((a, b) => a.id - b.id); }
  function pushSnap(r, s) {
    const t = s.t = nowS(), l = r.snaps, a = l[l.length - 1];
    // (standing still sends little: a glide that starts after a pause starts from where the lift stood just now)
    if (a && t - a.t > 0.3) l.push({ b: a.b, y: a.y, to: a.to, n: a.n, fl: a.fl, t: t - 0.13 });
    l.push(s); if (l.length > 24) l.splice(0, l.length - 24);
    r.heard = t;
  }
  const latest = (r) => (r.snaps.length ? r.snaps[r.snaps.length - 1] : null);
  // (nothing heard for 15 s, five states missed: a tablet that died or lost its Wi-Fi. Its lift goes quietly, and is
  // back at once with its next message; or it comes back as a new member, and must not stand there twice)
  const awake = (r) => nowS() - r.heard < 15;
  const playing = (r) => { const s = latest(r); return !!(s && r.look && !(s.fl & F_AWAY) && awake(r)); };
  const present = (r) => { const s = latest(r); return !!(s && r.look && !(s.fl & (F_SLEEP | F_PARK)) && awake(r)); };

  // ================= ten times or so a second: our state out, small things kept up to date =================
  const TICK = 125;
  function tick() {
    try { tidy(); } catch (e) { console.error(e); }
    if (LL.bedtime) { N.leave('sleep'); return; }                          // goodnight: a polite goodbye, no coming back
    if (!T || link !== 'open') return;
    const now = performance.now(), d = myState(), key = d.join(','), parked = d[4] & F_PARK;
    // alone (most of the time): not a word but the ping, so the room on the relay can sleep. Put away: said once, then
    // now and then while the page still shows, not at all while it is hidden.
    if (members.size && (key !== lastKey || (!document.hidden && now - lastAt > (parked ? 20000 : 3000)))) { lastKey = key; lastAt = now; send({ t: 's', d }); }
    if (parked) { if (!parkAt) parkAt = Date.now(); return; }
    if (parkAt) {                                                           // back: our day stood still meanwhile, the friends' didn't
      const away = (Date.now() - parkAt) / 1000; parkAt = 0;
      if (members.size && away > 1 && W.day.hold == null) W.setDay(W.day.t + away / DAY_LEN);
    }
    if (members.size) {
      const all = newcomer || now - hiAt > 20000; newcomer = false;         // (together, so a lost message mends itself)
      sendPeople(all); sendHi(all);
      if (keeper()) { skyWant = -1; if (all || now - skyAt > 3000) { skyAt = now; sendSky(); } }
      else if (now - skyHeard > 12000) skyWant = -1;                        // (silent: our own clock just carries on)
    }
    if (worldN > 1 && !list.length) {                                       // alone in a higher room: look lower again
      if (!aloneAt) aloneAt = now; else if (now - aloneAt > 60000) { aloneAt = 0; gather(); }
    } else aloneAt = 0;
  }
  function tidy() {
    const now = nowS();
    // a friend not heard from for a long while is forgotten
    if (now - staleAt > 1) {
      staleAt = now;
      for (let i = list.length - 1; i >= 0; i--) { const r = list[i]; if (now - r.heard > 90) { r.bye = null; removeRemote(r.id); } }
    }
    assign(); meet(); syncChips(); syncHome(); flushBell(); flushLines();
  }

  // ================= the sky: one time of day for everyone in the room =================
  const DAY_LEN = 360;                                                     // seconds, as in world.js
  let skyHeard = -1e9, skyWant = -1, skyWantAt = 0, skyBig = -1e9;
  function sendSky() { if (!LL.bedtime) send({ t: 'sky', d: W.day.hold != null ? -1 : Math.round(W.day.t * 10000) / 10000 }); }
  function applySky(d) {
    skyHeard = performance.now();
    if (typeof d !== 'number' || !isFinite(d) || d < 0 || d >= 1) { skyWant = -1; return; }
    // a big change (we just came, or another one keeps it now) at most every 20 s: the sky can't be made to flicker
    if (Math.abs(skyGap(skyWant < 0 ? W.day.t : skyNow(), d)) > 0.05) { if (skyHeard - skyBig < 20000) return; skyBig = skyHeard; }
    skyWant = d; skyWantAt = skyHeard;
  }
  const skyNow = () => (skyWant + (performance.now() - skyWantAt) / 1000 / DAY_LEN) % 1;       // (their clock ran on meanwhile)
  const skyGap = (from, to) => ((to - from) % 1 + 1.5) % 1 - 0.5;
  // a small step at once; a big one (we just came) is a jump on the home screen and a quick smooth turn while playing
  function followSky(dt) {
    if (skyWant < 0) return;
    if (W.day.hold != null || LL.bedtime) { skyWant = -1; return; }          // our own bedtime night always wins
    const want = skyNow(), diff = skyGap(W.day.t, want), ad = Math.abs(diff);
    if (ad < 0.003) return;
    if (ad < 0.012 || !U.playing()) { W.setDay(want); return; }
    W.setDay(W.day.t + Math.sign(diff) * Math.min(ad, dt * 0.06));
  }

  // ================= always on: connect, reconnect, leave =================
  const WORLD_MAX = 200;
  let worldN = LL.clamp(LL.store.get('worldroom', 1) | 0, 1, WORLD_MAX), fullTries = 0, aloneAt = 0;
  let backoff = 0, retryT = 0, lostT = 0, hideT = 0, hidAt = 0, stopped = false;
  N.room = () => 'lift-world-' + worldN;
  function gather() { unlink('home'); worldN = 1; backoff = 0; connect(); }
  function connect() {
    clearTimeout(retryT); retryT = 0;
    if (T || stopped || LL.bedtime || LL.hub.paused) return;
    if (!canTry() || document.hidden) { link = 'offline'; return; }        // ('online', or the page showing, brings us back)
    const t = T = wsTransport(RELAY_URL);
    link = 'connecting';
    t.onOpen = ({ self, peers }) => {
      if (T !== t) return;
      clearTimeout(lostT); lostT = 0;
      N.self = self; members = new Set(peers); elders = new Set(peers); openAt = performance.now(); link = 'open'; fullTries = 0; aloneAt = 0;
      LL.store.set('worldroom', worldN);
      for (const r of list.slice()) if (!members.has(r.id)) { r.bye = null; removeRemote(r.id); }
      lastKey = ''; skyAt = 0; skyHeard = performance.now(); skyWant = -1; skyBig = -1e9; rate.clear(); newcomer = true;
      tick();
    };
    t.onPeerJoin = (id) => {
      if (T !== t) return;
      members.add(id); rate.delete(id);
      const r = remotes.get(id); if (r) { r.bye = null; removeRemote(id); }
      elders.delete(id); newcomer = true; lastKey = '';                     // (all of it goes out with the next tick: once, however many came)
    };
    t.onPeerLeave = (id) => { if (T !== t) return; members.delete(id); elders.delete(id); rate.delete(id); removeRemote(id); };
    t.onMessage = (from, msg) => { if (T === t) onMsg(from, msg); };
    t.onError = (k) => {
      if (T !== t) return; T = null;
      // a full room: straight on to the next one (round to 1 after the last)
      if (k === 'full' && ++fullTries < WORLD_MAX) { worldN = worldN >= WORLD_MAX ? 1 : worldN + 1; link = 'connecting'; retryT = setTimeout(connect, 150); return; }
      fullTries = 0; link = 'offline'; retry(k === 'full' ? 60000 : 0);
    };
    t.onClose = () => {
      if (T !== t) return; T = null;
      // our link dropped: friends' lifts stand still for a moment while we try again; gone quietly if we can't
      members = new Set(); link = 'offline'; skyWant = -1;
      clearTimeout(lostT); lostT = setTimeout(() => { lostT = 0; if (link !== 'open') clearFriends(); }, 12000);
      if (performance.now() - openAt > 20000) backoff = 0;                  // (a link that keeps dropping at once: wait longer and longer)
      retry(backoff ? 0 : 1500);
    };
    t.connect(N.room());
  }
  function retry(ms) {
    clearTimeout(retryT); retryT = 0;
    if (stopped) return;
    const wait = ms || Math.min(60000, 2000 * Math.pow(2, backoff));
    backoff = Math.min(backoff + 1, 6);
    retryT = setTimeout(connect, wait * (0.8 + Math.random() * 0.4));
  }
  function clearFriends() { for (const r of list.slice()) { r.bye = null; removeRemote(r.id); } hiNews = byeAt = 0; bells.length = 0; }
  function unlink(why) {
    clearTimeout(retryT); clearTimeout(lostT); clearTimeout(hideT); retryT = lostT = hideT = 0;
    if (T) { const t = T; T = null; if (link === 'open') t.send({ t: 'bye', why: why === 'sleep' ? 'sleep' : 'home' }); t.close(); }
    link = 'offline'; members = new Set(); skyWant = -1;
    clearFriends();
  }
  // The page is hidden: friends see our lift put away. Hidden for a minute (another app, a tablet that sleeps, a
  // forgotten tab): we leave the room, so nothing is sent for hours; showing it again is a fresh start at once.
  const AWAY = 60000;
  function hidden() { clearTimeout(hideT); hidAt = Date.now(); hideT = setTimeout(() => { hideT = 0; if (document.hidden && !stopped) unlink('home'); }, AWAY); tick(); }
  function shown() {
    clearTimeout(hideT); hideT = 0;
    if (stopped) return;
    if (T && hidAt && Date.now() - hidAt > AWAY) unlink('home');            // (it slept: that link is dead, or as good as)
    hidAt = 0;
    if (T) { T.probe(); tick(); } else { backoff = 0; connect(); }
  }
  // bedtime, or the hub taking the frame away: a goodbye, and no reconnecting
  N.leave = function (why) {
    if (stopped) return;
    stopped = true; unlink(why); clearInterval(tickT); tickT = 0;
    try { assign(); syncChips(); syncHome(); } catch (e) { console.error(e); }
  };

  N.status = () => (link === 'open' ? (list.some(present) ? 'together' : 'alone') : link);
  N.friends = () => list.filter(present).map((r) => { const s = latest(r); return { id: r.id, building: s.b, floor: Math.round(s.y), people: s.n, playing: playing(r), paint: r.look.pa }; });

  // ================= meeting: the same floor at the same time =================
  function wave(r) { const c = carOf(r.id); if (c) { c.hop = 1; puff('hand', c); } chipFx(r.id, 'hand'); }
  function weWave() { if (!G.busy()) for (const p of G.riders) if (p.inCar) p.hop(0.3); }
  let greetAt = 0;                                                         // a hello waiting for a calm moment
  function meet() {
    const car = W.car, b = myBuilding(), here = U.playing() && !car.moving && !LL.bedtime ? car.floor : 0, now = performance.now();
    for (const r of list) {
      const s = latest(r);
      const same = !!(here && s && s.b === b && playing(r) && !(s.fl & F_MOVE) && Math.abs(s.y - here) < 0.03);
      if (same && !r.met && now - r.waveAt > 12000) { r.waveAt = now; wave(r); weWave(); greetAt = now; }
      r.met = same;
    }
  }
  // A trip's first stop, now and then: the floor a friend next door is at or heading for (game.js, pickFloor). Only
  // ever one of the floors the trip planner allows; null = its own pick.
  N.meetFloor = function (floors, used) {
    if (used.length || Math.random() > 0.6) return null;
    const b = myBuilding();
    for (const r of list) { const s = latest(r); if (s && s.b === b && playing(r) && floors.includes(s.to)) return s.to; }
    return null;
  };

  // ================= spoken lines: short, rare, at a calm moment =================
  const LINE_GAP = 45000;
  let lineAt = -1e9, hiNews = 0, byeAt = 0, byeSleep = false, bellTold = false, bellLine = 0;
  const quiet = () => LL.bedtime || LL.held || G.busy() || G.teaching || U.cardUp();   // no sounds of ours now
  // lines: only while the lift waits for a floor button, a moment after the game has said which one (ours is queued)
  const calm = () => !quiet() && U.playing() && G.phase === 'call' && performance.now() - callAt > 1500;
  let callAt = 0, lastPhase = '';
  function flushLines() {
    const now = performance.now();
    if (G.phase !== lastPhase) { lastPhase = G.phase; callAt = now; }
    for (const r of list) if (!r.news && playing(r)) { r.news = true; hiNews = now; }
    if (LL.callum) { hiNews = byeAt = greetAt = bellLine = 0; return; }       // no extra talking for the youngest
    if (hiNews && now - hiNews > 20000) hiNews = 0;                         // (too late to be news)
    if (byeAt && now - byeAt > 15000) byeAt = 0;
    if (greetAt && now - greetAt > 20000) greetAt = 0;
    if (bellLine && now - bellLine > 10000) bellLine = 0;
    if (!(hiNews || byeAt || greetAt || bellLine) || now - lineAt < LINE_GAP || !calm()) return;
    let line;
    if (bellLine) { bellTold = true; line = 'Ding dong! A friend says hello! Tap to ring back!'; }
    else if (greetAt) line = 'Hello, neighbour!';
    else if (hiNews) line = 'A friend is here!';
    else line = byeSleep ? 'Goodnight, friend!' : 'Bye bye, friend!';
    hiNews = byeAt = greetAt = bellLine = 0; lineAt = now;
    LL.say(line, { queue: true });
  }
  const countLine = (n) => (n === 1 ? 'A friend is here!' : `${n} friends are here!`);

  // ================= bells =================
  const BELLS = {                                                          // each bell, softer: [semitone, start, length]
    dingdong: [[19, 0, 0.5], [15, 0.3, 0.7]], chime: [[24, 0, 0.6], [28, 0.14, 0.6], [31, 0.28, 0.7]],
    xylo: [[24, 0, 0.18], [28, 0.09, 0.18], [31, 0.18, 0.18], [36, 0.27, 0.3]], cuckoo: [[21, 0, 0.24], [17, 0.26, 0.4]],
  };
  function chime(kind, vol) { for (const [s, at, len] of BELLS[has(BELLS, kind) ? kind : 'dingdong']) LL.tone(LL.N(s), len, { type: 'sine', vol, at }); }
  let ringAny = -1e9;
  N.ring = function (id) {
    const r = remotes.get(id), now = performance.now();
    if (!r || !r.look || quiet() || link !== 'open' || now - r.ringAt < 1600 || now - ringAny < 400) return false;
    r.ringAt = ringAny = now;
    send({ t: 'bell', to: id });
    chime(r.look.be, 0.09); wave(r);
    const c = carOf(id); if (c) c.flash = 1;
    return true;
  };
  // a friend rang ours. While a stop or a question is on it waits (up to 15 s) or is let go: never over the sum.
  const bells = [];
  function bellIn(r) { if (!playing(r)) return; for (const b of bells) if (b.r === r) return; if (bells.length < 4) bells.push({ r, at: performance.now() }); flushBell(); }
  function flushBell() {
    while (bells.length) {
      const b = bells[0];
      if (b.r.gone || performance.now() - b.at > 15000) { bells.shift(); continue; }
      if (quiet() || !U.playing()) return;
      bells.shift();
      chime(b.r.look.be, 0.05);
      const c = carOf(b.r.id); if (c) { c.flash = 1; c.hop = 1; puff('bell', c); }
      chipFx(b.r.id, 'bell'); weWave();
      if (!bellTold) bellLine = performance.now();
    }
  }

  // ================= friends' lifts: three instanced meshes for both of them =================
  // The car (panels in the friend's paint, trim, the chosen lights, the cables), its wallpaper and the people; each
  // vertex carries what it is (aK), each instance its colours. 3 draw calls while a friend is next door, none
  // otherwise, plus a little picture (a hand, a bell) for a moment after a wave.
  const cars = [null, null];                                               // the two shafts: {id, r, pop, y, ...}
  const carOf = (id) => (cars[0] && cars[0].id === id && cars[0].on ? cars[0] : cars[1] && cars[1].id === id && cars[1].on ? cars[1] : null);
  let M = null;
  const LIGHT = { plain: 0, fairy: 2, lanterns: 3, disco: 4 };
  function merged(parts) {                                                 // [[builder, kind], ...] -> one geometry with aK
    const gs = parts.map(([b, k]) => [b.geometry(), k]);
    let n = 0; for (const [g] of gs) n += g.attributes.position.count;
    const out = new THREE.BufferGeometry(), k = new Float32Array(n);
    for (const name of ['position', 'normal', 'color']) {
      const a = new Float32Array(n * 3); let o = 0;
      for (const [g] of gs) { a.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
      out.setAttribute(name, new THREE.BufferAttribute(a, 3));
    }
    let o = 0; for (const [g, kind] of gs) { const c = g.attributes.position.count; k.fill(kind, o, o + c); o += c; g.dispose(); }
    out.setAttribute('aK', new THREE.BufferAttribute(k, 1));
    return out;
  }
  function inst(geo, name, size, count) { const a = new THREE.InstancedBufferAttribute(new Float32Array(size * count), size); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; }
  function carGeo() {
    const p = LL.builder(), t = LL.builder(), fa = LL.builder(), la = LL.builder(), di = LL.builder(), c = LL.builder(), WH = '#ffffff';
    p.box(3.2, 2.75, 0.1, WH, 0, 0, -1.35); p.box(0.1, 2.75, 2.8, WH, 1.55, 0, 0); p.box(3.3, 0.22, 2.9, WH, 0, 2.75, 0);
    p.box(0.14, 2.75, 0.14, WH, -1.55, 0, 1.33); p.box(0.14, 2.75, 0.14, WH, 1.55, 0, 1.33); p.box(0.14, 2.75, 0.14, WH, -1.55, 0, -1.33);
    p.box(3.3, 0.3, 2.9, WH, 0, -0.3, 0);
    t.box(3.0, 0.04, 2.6, '#c9a676', 0, 0, 0); t.box(3.0, 0.3, 0.84, '#c9a676', 0, 0.02, -0.88); t.box(2.84, 0.03, 0.7, '#e0bf8a', 0, 0.32, -0.9);
    t.box(2.6, 0.07, 0.07, '#d9b57f', 0, 0.95, -1.22); t.cyl(0.5, 0.6, 0.06, 10, '#fff7dc', 0, 2.68, 0); t.box(3.3, 0.08, 0.1, '#a99bc4', 0, 2.95, 1.42);
    const COL = ['#ff6b5c', '#ffd45c', '#6fc45a', '#5d9df7', '#ff8fab'];
    for (let i = 0; i < 12; i++) fa.ball(0.09, COL[i % 5], -1.4 + i * 2.8 / 11, 2.5 - 0.06 * Math.abs(Math.sin(i * 1.7)), -1.15, 0);
    [-0.9, 0.9].forEach((x, i) => { la.cyl(0.02, 0.02, 0.3, 4, '#8a7a9a', x, 2.38, -0.5); la.ball(0.24, i ? '#ff6b5c' : '#ffb81f', x, 2.2, -0.5, 1, 1, 1.15, 1); la.cyl(0.12, 0.12, 0.05, 6, '#d98700', x, 1.92, -0.5); });
    di.cyl(0.02, 0.02, 0.3, 4, '#8a7a9a', 0, 2.45, 0); di.ball(0.26, '#dfe6f2', 0, 2.25, 0, 1);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; di.box(0.08, 0.08, 0.02, COL[i % 5], Math.cos(a) * 0.25, 2.25 + Math.sin(a * 2) * 0.1, Math.sin(a) * 0.25, a); }
    c.box(0.06, 1, 0.06, '#8a7a9a', 0, 0, 0);
    return merged([[t, 0], [p, 1], [fa, 2], [la, 3], [di, 4], [c, 5]]);
  }
  function personGeo() {                                                   // world.js's people, simpler: about 300 triangles
    const f = LL.builder(), top = LL.builder(), skin = LL.builder(), hair = LL.builder(), WH = '#ffffff';
    f.box(0.13, 0.4, 0.15, '#4a4a72', -0.09, 0, 0); f.box(0.13, 0.4, 0.15, '#4a4a72', 0.09, 0, 0);
    top.cyl(0.15, 0.22, 0.5, 7, WH, 0, 0.36, 0);
    top.cyl(0.05, 0.055, 0.4, 4, WH, -0.24, 0.42, 0, 0, -0.18); top.cyl(0.05, 0.055, 0.4, 4, WH, 0.24, 0.42, 0, 0, 0.18);
    skin.ball(0.25, WH, 0, 1.08, 0, 1);
    skin.ball(0.055, WH, -0.27, 0.4, 0, 0); skin.ball(0.055, WH, 0.27, 0.4, 0, 0);
    hair.ball(0.26, WH, 0, 1.14, -0.09, 1, 1.05, 0.95, 1);
    f.ball(0.034, '#3a2a3c', -0.085, 1.1, 0.23, 0); f.ball(0.034, '#3a2a3c', 0.085, 1.1, 0.23, 0);
    f.ball(0.04, '#ff9aa8', -0.15, 1.02, 0.2, 0, 1, 0.7, 0.5); f.ball(0.04, '#ff9aa8', 0.15, 1.02, 0.2, 0, 1, 0.7, 0.5);
    return merged([[f, 0], [top, 1], [skin, 2], [hair, 3]]);
  }
  function build() {
    if (M || !LL.scene) return M;
    const night = { value: 0 }, papers = cat('paper'), nP = Math.max(1, papers.length);
    const cg = carGeo(), cPaint = inst(cg, 'aPaint', 3, 2), cI = inst(cg, 'aI', 3, 2);            // aI: light set, cable length, flash
    const carMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    carMat.onBeforeCompile = (sh) => {
      sh.uniforms.uNight = night;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aK;\nattribute vec3 aPaint;\nattribute vec3 aI;\nvarying float vK;\nvarying float vF;')
        .replace('#include <color_vertex>', '#include <color_vertex>\nif (aK > 0.5 && aK < 1.5) vColor *= aPaint;\nvK = aK; vF = aI.z;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (aK > 4.5) transformed.y = 2.95 + position.y * aI.y;\nelse if (aK > 1.5 && abs(aK - aI.x) > 0.5) transformed = vec3(0.0);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uNight;\nvarying float vK;\nvarying float vF;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vK > 0.5 && vK < 1.5) totalEmissiveRadiance += vec3(0.29, 0.21, 0.1) * uNight + vec3(0.5, 0.36, 0.08) * vF;\nelse if (vK > 1.5 && vK < 4.5) totalEmissiveRadiance += diffuseColor.rgb * 0.6;');
    };
    const car = new THREE.InstancedMesh(cg, carMat, 2);
    // the wallpapers side by side in one small picture; each instance picks its own
    const atlas = document.createElement('canvas'); atlas.width = 128 * nP; atlas.height = 96;
    const ax = atlas.getContext('2d'); papers.forEach((id, i) => { const im = W.paperTex(id).image; if (im) ax.drawImage(im, i * 128, 0, 128, 96); });
    const tex = new THREE.CanvasTexture(atlas); tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
    const pg = new THREE.PlaneGeometry(2.96, 2.55); pg.translate(0, 1.35, -1.29);
    const pSlot = inst(pg, 'aSlot', 1, 2);
    const paperMat = new THREE.MeshLambertMaterial({ map: tex });
    paperMat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSlot;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>\nvUv.x = (vUv.x * 0.98 + 0.01 + aSlot) / ${nP.toFixed(1)};`);
    };
    const paper = new THREE.InstancedMesh(pg, paperMat, 2);
    const mg = personGeo(), pTop = inst(mg, 'aTop', 3, 20), pSkin = inst(mg, 'aSkin', 3, 20), pHair = inst(mg, 'aHair', 3, 20);
    const pplMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    pplMat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aK;\nattribute vec3 aTop;\nattribute vec3 aSkin;\nattribute vec3 aHair;')
        .replace('#include <color_vertex>', '#include <color_vertex>\nif (aK > 2.5) vColor *= aHair; else if (aK > 1.5) vColor *= aSkin; else if (aK > 0.5) vColor *= aTop;');
    };
    const ppl = new THREE.InstancedMesh(mg, pplMat, 20);
    car.name = 'friendLifts'; paper.name = 'friendPapers'; ppl.name = 'friendPeople';
    for (const m of [car, paper, ppl]) { m.frustumCulled = false; m.count = 0; m.visible = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); LL.scene.add(m); }
    // the little pictures over a lift (a small pool)
    const puffs = [];
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: null, transparent: true, depthWrite: false, depthTest: false, fog: false }));
      s.visible = false; s.renderOrder = 5; LL.scene.add(s); puffs.push({ s, t: 9, c: null });
    }
    M = { car, paper, ppl, cPaint, cI, pSlot, pTop, pSkin, pHair, night, papers, puffs, tex, pics: { hand: new THREE.CanvasTexture(picture('hand')), bell: new THREE.CanvasTexture(picture('bell')) } };
    for (const p of puffs) p.s.material.map = M.pics.hand;
    // compile now, at a quiet moment, not when the first friend glides past
    try { LL.renderer.compile(LL.scene, LL.camera); } catch (e) { /* on first use, then */ }
    return M;
  }
  function dispose() {
    if (!M) return;
    for (const m of [M.car, M.paper, M.ppl]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); m.dispose(); }
    for (const p of M.puffs) { p.s.removeFromParent(); p.s.material.dispose(); }
    M.tex.dispose(); M.pics.hand.dispose(); M.pics.bell.dispose();
    M = null; cars[0] = cars[1] = null;
  }

  // who stands in which shaft: a friend keeps theirs while they are here; the lowest ids first
  const drawable = (r, b) => { const s = latest(r); return !!(s && s.b === b && playing(r) && !r.gone); };
  function assign() {
    const b = myBuilding();
    for (const c of cars) if (c) c.on = c.b === b && drawable(c.r, b);
    for (const r of list) {
      if (!drawable(r, b) || (cars[0] && cars[0].r === r) || (cars[1] && cars[1].r === r)) continue;
      const i = !cars[0] ? 0 : !cars[1] ? 1 : -1;
      if (i < 0 || !shaft(i)) break;
      build(); if (!M) return;
      cars[i] = { id: r.id, r, b, on: true, pop: 0, y: latest(r).y, n: 0, hop: 0, flash: 0, lookV: -1, pplV: -1, sc: new Float32Array(10), x: 0, wy: 0, s: 1 };
    }
  }

  const col = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _z = new THREE.Vector3(0, 0, 1), _p = new THREE.Vector3(), _s = new THREE.Vector3(), spot = { x: 0, z: 0 };
  function setCol(attr, i, hex) { col.set(hex); attr.setXYZ(i, col.r, col.g, col.b); attr.needsUpdate = true; }
  const long = (s, i) => '#' + s[i] + s[i] + s[i + 1] + s[i + 1] + s[i + 2] + s[i + 2];
  const PLAIN = ['1a9642fdb0', '57e321eb80', 'fb1c83c850', '86c212fca0', '6c5432fdb1'];     // (people whose colours haven't come yet)
  const DELAY = 0.25;                                                       // seconds behind: room for the states to arrive
  function sample(c, t) {
    const s = c.r.snaps;
    while (s.length > 2 && s[1].t <= t) s.shift();
    const a = s[0], b = s[1];
    if (!a) return;
    if (!b || t <= a.t) { c.y = a.y; c.n = a.n; return; }
    const k = LL.clamp((t - a.t) / Math.max(0.001, b.t - a.t), 0, 1);
    // (a jump, not a glide: a new building or a new game)
    c.y = a.b !== b.b || Math.abs(b.y - a.y) > 3 ? b.y : a.y + (b.y - a.y) * k;
    c.n = k > 0.5 ? b.n : a.n;
  }
  function drawCars(dt) {
    if (!M) return;
    const t = nowS() - DELAY, b = myBuilding(), topY = W.floorY(W.building.floors + 1) + 0.3;
    let nc = 0, np = 0;
    for (let i = 0; i < 2; i++) {
      const c = cars[i]; if (!c) continue;
      if (c.b !== b) { cars[i] = null; continue; }                           // we went to another building
      c.pop = LL.clamp(c.pop + (c.on ? dt : -dt) * 2.5, 0, 1);
      const sh = shaft(i);
      if ((!c.on && c.pop <= 0) || !sh) { cars[i] = null; continue; }
      if (c.on) sample(c, t);
      const r = c.r, k = c.s = Math.min(1, (sh.x1 - sh.x0 - 0.2) / 3.3) * LL.smooth(c.pop);
      if (k < 0.01) continue;
      c.x = sh.cx; c.wy = W.floorY(1) + (c.y - 1) * floorH();
      c.hop = Math.max(0, c.hop - dt * 0.75); c.flash = Math.max(0, c.flash - dt * 0.7);
      _m.makeScale(k, k, k).setPosition(c.x, c.wy, 0);
      M.car.setMatrixAt(nc, _m); M.paper.setMatrixAt(nc, _m);
      if (c.lookV !== r.lookV || c.ci !== nc) {
        c.lookV = r.lookV; c.ci = nc;
        setCol(M.cPaint, nc, W.PAINTS[r.look.pa] || '#fff6e0');
        M.pSlot.setX(nc, Math.max(0, M.papers.indexOf(r.look.wa))); M.pSlot.needsUpdate = true;
      }
      M.cI.setXYZ(nc, LIGHT[r.look.li] || 0, Math.max(0, (topY - c.wy) / k - 2.95), c.flash > 0 ? 0.5 + 0.5 * Math.sin(c.flash * 26) : 0);
      M.cI.needsUpdate = true;
      nc++;
      for (let j = 0; j < 10; j++) {
        c.sc[j] = LL.clamp(c.sc[j] + (j < c.n ? dt : -dt) * 4, 0, 1);
        if (c.sc[j] <= 0) continue;
        const who = r.ppl[j] || PLAIN[(j + r.id) % PLAIN.length], kid = who[9] === '1' ? 0.8 : 1;
        W.spot(j, spot);
        const phase = c.hop > 0 ? c.hop * 13 + j * 0.9 : 0, up = c.hop > 0 ? Math.abs(Math.sin(phase)) * 0.28 * Math.min(1, c.hop * 4) : 0;
        _p.set(c.x + (spot.x - W.CX) * k, c.wy + (0.04 + (j < 5 ? 0.31 : 0) + up) * k, spot.z * k);
        _q.setFromAxisAngle(_z, c.hop > 0 ? Math.sin(phase) * 0.14 : 0);
        const e = k * kid * LL.smooth(c.sc[j]); _s.set(e, e, e);
        M.ppl.setMatrixAt(np, _m.compose(_p, _q, _s));
        if (pplKey[np] !== who) { pplKey[np] = who; setCol(M.pTop, np, long(who, 0)); setCol(M.pHair, np, long(who, 3)); setCol(M.pSkin, np, long(who, 6)); }
        np++;
      }
    }
    if (M.car.count !== nc) { M.car.count = M.paper.count = nc; M.car.visible = M.paper.visible = nc > 0; }
    if (M.ppl.count !== np) { M.ppl.count = np; M.ppl.visible = np > 0; }
    if (nc) { M.car.instanceMatrix.needsUpdate = M.paper.instanceMatrix.needsUpdate = true; M.night.value = W.day.night || 0; }
    if (np) M.ppl.instanceMatrix.needsUpdate = true;
    for (const p of M.puffs) {
      if (p.t > 1.5) { if (p.s.visible) p.s.visible = false; continue; }
      p.t += dt;
      p.s.position.set(p.c.x, p.c.wy + 3.3 + p.t * 0.5, 1.6);
      p.s.scale.setScalar(1.1 * LL.smooth(p.t * 5)); p.s.material.rotation = Math.sin(p.t * 12) * 0.3;
      p.s.material.opacity = LL.clamp((1.5 - p.t) * 3, 0, 1); p.s.visible = p.c.pop > 0.5;
    }
    if (stopped && !nc) dispose();                                          // (after bedtime: all of it is freed)
  }
  const pplKey = new Array(20).fill('');
  function puff(kind, c) {
    if (!M) return;
    let best = M.puffs[0]; for (const p of M.puffs) if (p.c === c || p.t > best.t) { best = p; if (p.c === c) break; }
    best.c = c; best.t = 0; best.s.material.map = M.pics[kind];
  }

  // world.js asks how far right the play camera should look: far enough for a friend's lift that is near our floor
  // (within two floors, so it is in the picture), but never making our own lift more than a quarter smaller (freeW:
  // the width that costs nothing). It eases out and back slowly, and only goes back a few seconds after they left.
  let wide = 0, wideX = 0, nearAt = -1e9;
  function look(dt) {
    const h = heightNow(), now = performance.now(); let x = 0;
    for (let i = 0; i < 2; i++) { const c = cars[i], sh = shaft(i); if (c && c.on && sh && Math.abs(c.y - h) < 2.2) x = Math.max(x, sh.x1 + 0.2); }
    if (x) { nearAt = now; wideX += (Math.max(x, wideX || x) - (wideX || x)) * Math.min(1, dt * 2); if (!wideX) wideX = x; }
    wide = LL.clamp(wide + (now - nearAt < 4000 ? dt : -dt) * 0.6, 0, 1);
    if (!wide) wideX = 0;
  }
  N.viewX = function (rx0, rx1, freeW) {
    if (!wide || W.view !== 'play' || U.cardUp() || LL.bedtime) return rx1;
    const sh = shaft(0); if (sh && rx1 >= sh.x0 + (sh.x1 - sh.x0) * 0.72) return rx1;      // (the picture already has room for the first friend)
    const to = Math.min(wideX, rx0 + Math.max((rx1 - rx0) / 0.75, freeW || 0));
    return to > rx1 ? rx1 + (to - rx1) * LL.smooth(wide) : rx1;
  };

  // ================= pictures (paper-cut: a flat shape, a deeper crescent on the lower right) =================
  function paperShape(x, path, fill) { const p = new Path2D(); path(p); x.fillStyle = LL.dark(fill, 0.22); x.fill(p); x.save(); x.clip(p); x.translate(-3, -4); x.fillStyle = fill; x.fill(p); x.restore(); }
  const box = (p, X, Y, w, h, r) => { if (p.roundRect) p.roundRect(X, Y, w, h, r); else p.rect(X, Y, w, h); };
  function picture(kind) {
    const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d');
    x.fillStyle = '#fff6e0'; x.beginPath(); x.arc(48, 48, 45, 0, 7); x.fill(); x.strokeStyle = '#d9b57f'; x.lineWidth = 4; x.stroke();
    if (kind === 'hand') {
      const S = '#ffcf8f';
      [[30, 24, -0.25], [42, 18, -0.08], [54, 19, 0.08], [65, 26, 0.25]].forEach(([X, Y, a]) => { x.save(); x.translate(X, Y + 16); x.rotate(a); paperShape(x, (p) => box(p, -5.5, -16, 11, 34, 5.5), S); x.restore(); });
      x.save(); x.translate(27, 56); x.rotate(-0.9); paperShape(x, (p) => box(p, -5.5, -16, 11, 28, 5.5), S); x.restore();
      paperShape(x, (p) => box(p, 27, 40, 43, 38, 17), S);
    } else {
      paperShape(x, (p) => { p.moveTo(24, 66); p.quadraticCurveTo(28, 20, 48, 20); p.quadraticCurveTo(68, 20, 72, 66); p.closePath(); }, '#ffb81f');
      paperShape(x, (p) => box(p, 19, 62, 58, 9, 4), '#ffb81f'); paperShape(x, (p) => p.arc(48, 77, 7, 0, 7), '#d98700'); paperShape(x, (p) => p.arc(48, 18, 5, 0, 7), '#d98700');
    }
    return c;
  }
  // a chip's picture: the friend's building and, in front, their lift in its colour
  const chipPics = new Map();
  function chipPic(b, paint) {
    const key = b + ':' + paint; let src = chipPics.get(key);
    if (!src) {
      src = document.createElement('canvas'); src.width = src.height = 104; const x = src.getContext('2d');
      const wins = (X, Y, cols, rows, dx, dy, f) => { x.fillStyle = f; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) x.fillRect(X + i * dx, Y + j * dy, 8, 8); };
      if (b === 'mall') {
        paperShape(x, (p) => box(p, 8, 26, 78, 70, 5), '#ffc2d1'); wins(18, 52, 4, 2, 17, 16, '#fff6e0');
        for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? '#fff6e0' : '#ff6b5c'; x.fillRect(8 + i * 13, 34, 13, 11); }
        paperShape(x, (p) => box(p, 28, 10, 38, 18, 5), '#ffb81f');
      } else if (b === 'hotel') {
        paperShape(x, (p) => box(p, 20, 14, 52, 82, 5), '#8fd0f5'); wins(29, 26, 3, 5, 13, 13, '#fff3c4');
        paperShape(x, (p) => { for (let i = 0; i < 10; i++) { const R = i % 2 ? 5 : 12, a = -Math.PI / 2 + i * Math.PI / 5; p.lineTo(46 + Math.cos(a) * R, 13 + Math.sin(a) * R); } p.closePath(); }, '#ffd45c');
      } else if (b === 'space') {
        paperShape(x, (p) => box(p, 0, 0, 100, 100, 16), '#3d4890');
        for (const [X, Y, R] of [[16, 20, 3], [84, 16, 2.5], [78, 44, 2], [20, 60, 2.5]]) { x.fillStyle = '#ffe08a'; x.beginPath(); x.arc(X, Y, R, 0, 7); x.fill(); }
        paperShape(x, (p) => { p.moveTo(46, 6); p.quadraticCurveTo(66, 30, 62, 78); p.lineTo(30, 78); p.quadraticCurveTo(26, 30, 46, 6); }, '#fff6e0');
        paperShape(x, (p) => p.arc(46, 34, 8, 0, 7), '#4fa3e0'); paperShape(x, (p) => { p.moveTo(30, 60); p.lineTo(16, 86); p.lineTo(32, 78); p.closePath(); p.moveTo(62, 60); p.lineTo(76, 86); p.lineTo(60, 78); p.closePath(); }, '#ff6b5c');
      } else {
        paperShape(x, (p) => box(p, 14, 20, 64, 76, 5), '#ffe0b0'); paperShape(x, (p) => box(p, 10, 14, 72, 10, 4), '#ff8a7a'); wins(24, 32, 3, 4, 17, 15, '#7cc4f0');
      }
      const col2 = W.PAINTS[paint] || '#fff6e0';
      x.fillStyle = LL.dark(col2, 0.4); x.beginPath(); box(x, 45, 43, 52, 58, 9); x.fill();
      paperShape(x, (p) => box(p, 48, 46, 46, 52, 7), col2);
      x.fillStyle = '#fff3da'; x.fillRect(54, 54, 34, 38);
      for (const [X, f] of [[64, '#ff6b5c'], [79, '#19a79b']]) { x.fillStyle = f; x.beginPath(); x.arc(X, 90, 7.5, Math.PI, 0); x.fill(); x.fillStyle = '#e8b48e'; x.beginPath(); x.arc(X, 76, 6.5, 0, 7); x.fill(); }
      chipPics.set(key, src);
    }
    const c = document.createElement('canvas'); c.width = c.height = 104; c.getContext('2d').drawImage(src, 0, 0); return c;
  }

  // ================= the chips while playing, the count on the home screen, the badges on the building cards =================
  LL.css(`
  .lln-chips { position: absolute; z-index: 7; display: flex; flex-direction: row-reverse; gap: 7px; pointer-events: none; --c: 62px; }
  .lln-chips.small { --c: 52px; gap: 5px; }
  .lln-chips.off, .lln-home.off { display: none; }
  .lln-chip { position: relative; flex: none; width: var(--c); height: var(--c); box-sizing: border-box; padding: 3px; pointer-events: auto; cursor: pointer; touch-action: manipulation;
    background: #fff6e0; border: 3px solid #d9b57f; border-radius: 18px; box-shadow: inset -3px -4px 0 rgba(217,181,127,.35), 0 3px 0 rgba(120,80,40,.15); }
  .lln-chip.new { animation: lln-pop .3s cubic-bezier(.2,1.5,.5,1); }
  .lln-chip.same { border-color: #19a79b; }
  .lln-chip.pressed { transform: translateY(3px); }
  .lln-chip canvas { width: 100%; height: 100%; display: block; }
  .lln-chip b { position: absolute; left: -7px; bottom: -7px; min-width: 26px; height: 26px; box-sizing: border-box; padding: 0 5px; border-radius: 13px; background: #8e62c8; color: #fff;
    font: 700 18px/26px ${FONT}; text-align: center; box-shadow: 0 2px 0 #6f47a8; }
  .lln-chip.more { display: flex; align-items: center; justify-content: center; font: 700 24px/1 ${FONT}; color: #8e62c8; }
  .lln-chip .fx { position: absolute; left: 50%; top: 100%; width: 40px; height: 40px; margin: 2px 0 0 -20px; animation: lln-fx 1.5s ease-out forwards; pointer-events: none; }
  .lln-chip.ding { animation: lln-ding .5s ease-in-out 3; border-color: #ffb81f; }
  @keyframes lln-pop { from { transform: scale(.3); opacity: 0; } }
  @keyframes lln-ding { 25% { transform: rotate(-9deg) scale(1.1); } 75% { transform: rotate(9deg) scale(1.1); } }
  @keyframes lln-fx { 0% { transform: scale(.2); } 20%, 70% { transform: scale(1) rotate(-14deg); } 35% { transform: rotate(14deg); } 50% { transform: rotate(-14deg); } 100% { transform: translateY(10px); opacity: 0; } }
  .lln-home { position: absolute; right: var(--sr); top: calc(var(--st) + var(--bh) + 12px); display: flex; align-items: center; gap: 6px; height: 48px; padding: 0 14px 0 8px; pointer-events: auto;
    cursor: pointer; touch-action: manipulation; background: #fff6e0; border-radius: 18px; box-shadow: inset -3px -4px 0 rgba(217,181,127,.45), 0 4px 0 rgba(120,80,40,.15);
    font: 700 26px/1 ${FONT}; color: #3a2a3c; animation: lln-pop .3s cubic-bezier(.2,1.5,.5,1); }
  html.short .lln-home.row { top: calc(var(--st) + (var(--bh) - 48px) / 2); right: calc(var(--sr) + var(--lln-snd, 128px)); }
  .lln-home.pressed { transform: translateY(3px); }
  .lln-home svg { width: 40px; height: 36px; }
  html.narrow .lln-home { height: 40px; font-size: 21px; padding: 0 10px 0 6px; top: calc(var(--st) + var(--bh) + 8px); } html.narrow .lln-home svg { width: 32px; height: 29px; }
  .lln-bb { position: absolute; right: -8px; top: -8px; z-index: 2; display: flex; align-items: center; gap: 2px; height: 28px; padding: 0 8px 0 4px; border-radius: 14px; background: #19a79b; color: #fff;
    font: 700 17px/28px ${FONT}; box-shadow: 0 2px 0 #127a71; pointer-events: none; }
  .lln-bb svg { width: 22px; height: 20px; }
  `);
  const headSVG = (a, b) => `<svg viewBox="0 0 48 44" aria-hidden="true"><circle cx="16" cy="14" r="9" fill="${a}"/><path d="M2 42 Q2 25 16 25 Q30 25 30 42 Z" fill="${a}"/><circle cx="33" cy="17" r="8" fill="${b}"/><path d="M20 43 Q20 27 33 27 Q46 27 46 43 Z" fill="${b}"/>`
    + '<circle cx="13" cy="13" r="1.4" fill="#3a2a3c"/><circle cx="19" cy="13" r="1.4" fill="#3a2a3c"/><circle cx="30.5" cy="16" r="1.4" fill="#3a2a3c"/><circle cx="36" cy="16" r="1.4" fill="#3a2a3c"/></svg>';
  let chipsEl = null, moreEl = null, homeEl = null, homeN = null, homeCount = -1, homeAt = 0, chipKey = '';
  const chips = new Map();
  function layoutChips() {
    if (!chipsEl) return;
    const snd = U.root.querySelector('.llu-home .llu-snd');                  // (a phone held sideways: the count sits left of Sound, clear of the building cards)
    if (homeEl) homeEl.classList.toggle('row', !!U.root.querySelector('.llu-bcard'));
    if (snd && snd.offsetWidth && homeEl) { const rr = snd.parentNode.getBoundingClientRect(); homeEl.style.setProperty('--lln-snd', Math.round(rr.right - snd.getBoundingClientRect().left + 10) + 'px'); }
    const L = U.L, box = (q) => { const e = U.root.querySelector(q); return e && e.offsetWidth ? e.getBoundingClientRect() : null; };
    const panel = box('.llu-panel'), clock = box('.llu-hud .llu-clock'), dots = box('.llu-dots'), mus = box('.llu-top .llu-tile:last-child');
    let top = Math.max(L.top + 2, clock ? clock.bottom + 10 : 0), edge = panel ? panel.left - 8 : L.panel.x0 - 8;      // under Sound and Music (and the clock), left of the floor panel
    if (panel && panel.top > top + 60) {                                     // (an upright phone with the panel along the bottom: at the right edge, under the trip's dots)
      edge = mus ? mus.right : L.w - 12;
      if (dots && dots.right > L.w * 0.6) top = Math.max(top, dots.bottom + 10);
    }
    chipsEl.style.right = Math.round(L.w - edge) + 'px'; chipsEl.style.top = Math.round(top) + 'px';
    chipsEl.classList.toggle('small', L.small);
    chipKey = '';
  }
  function syncChips() {
    if (!chipsEl) return;
    const show = U.playing() && !U.cardUp() && !G.busy() && !LL.bedtime;     // (nothing to look at but the sum)
    if (show && chipsEl.classList.contains('off')) { chipsEl.classList.remove('off'); layoutChips(); }
    chipsEl.classList.toggle('off', !show);
    if (!show) return;
    // friends in our building first, then the others; what doesn't fit is a "+3"
    const b = myBuilding(), fr = list.filter(playing);
    fr.sort((p, q) => (latest(q).b === b) - (latest(p).b === b) || p.id - q.id);
    const max = U.L.w >= 900 ? 5 : U.L.w >= 700 ? 4 : 3, shown = fr.length > max ? fr.slice(0, max - 1) : fr;
    let key = '' + (fr.length - shown.length); for (const r of shown) key += ',' + r.id + ':' + r.lookV + latest(r).b;
    if (key !== chipKey) {
      chipKey = key;
      for (const [id, c] of chips) if (!shown.some((r) => r.id === id && r === c.r)) { c.el.remove(); chips.delete(id); }
      shown.forEach((r, i) => {
        const s = latest(r); let c = chips.get(r.id);
        if (!c) {
          c = { r, el: LL.el('div', 'lln-chip new', chipsEl), num: null, pic: '', floor: 0, pcv: null };
          const el = c.el; setTimeout(() => el.classList.remove('new'), 400);
          c.num = LL.el('b', '', c.el); c.el.setAttribute('role', 'button'); c.el.setAttribute('aria-label', "Ring a friend's bell");
          LL.tap(c.el, () => N.ring(r.id));
          chips.set(r.id, c);
        }
        const pk = s.b + r.look.pa;
        if (c.pic !== pk) { c.pic = pk; if (c.pcv) c.pcv.remove(); c.pcv = chipPic(s.b, r.look.pa); c.el.prepend(c.pcv); }
        c.el.classList.toggle('same', s.b === b); c.el.style.order = i;
      });
      const more = fr.length - shown.length;
      moreEl.style.display = more ? '' : 'none'; moreEl.style.order = 9; if (more) moreEl.textContent = '+' + more;
    }
    for (const c of chips.values()) { const f = Math.round(latest(c.r).y); if (f !== c.floor) { c.floor = f; c.num.textContent = String(f); } }
  }
  function chipFx(id, kind) {
    const c = chips.get(id); if (!c || chipsEl.classList.contains('off')) return;
    const old = c.el.querySelector('.fx'); if (old) old.remove();
    const p = picture(kind); p.className = 'fx'; c.el.appendChild(p);
    c.el.classList.remove('ding'); void c.el.offsetWidth; c.el.classList.add('ding');
    setTimeout(() => { p.remove(); if (!c.el.querySelector('.fx')) c.el.classList.remove('ding'); }, 1500);
  }
  function syncHome() {
    let n = 0; for (const r of list) if (present(r)) n++;
    if (n !== homeCount) {
      homeCount = n;
      if (homeEl) { homeEl.classList.toggle('off', !n); homeN.textContent = String(n); }
      LL.emit('net:friends', { n });
    }
    // the building cards (.llu-bcard, when there are any): how many friends are in each
    const now = performance.now(); if (now - homeAt < 500 || U.playing()) return; homeAt = now;
    for (const card of document.querySelectorAll('.llu-bcard[data-b]')) {
      let k = 0; for (const r of list) if (present(r) && latest(r).b === card.dataset.b) k++;
      let bb = card.querySelector('.lln-bb');
      if (!k) { if (bb) bb.remove(); continue; }
      if (!bb) { bb = LL.el('span', 'lln-bb', card, headSVG('#fff6e0', '#ffd45c') + '<i style="font-style:normal"></i>'); if (getComputedStyle(card).position === 'static') card.style.position = 'relative'; }
      const t = String(k); if (bb.lastChild.textContent !== t) bb.lastChild.textContent = t;
    }
  }

  // a tap on a friend's lift in the 3D picture (the finger lifts where it went down)
  const pr = { x: 0, y: 0, behind: false };
  function carAt(px, py) {
    for (const c of cars) {
      if (!c || !c.on || c.pop < 0.5) continue;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let i = 0; i < 4; i++) { W.project(c.x + (i & 1 ? 1.6 : -1.6) * c.s, c.wy + (i & 2 ? 2.95 : -0.3) * c.s, 1.4, pr); if (pr.behind) return null; x0 = Math.min(x0, pr.x); x1 = Math.max(x1, pr.x); y0 = Math.min(y0, pr.y); y1 = Math.max(y1, pr.y); }
      const m = Math.max(10, (56 - (x1 - x0)) / 2);                          // (small on the home screen: a finger-sized target)
      if (px > x0 - m && px < x1 + m && py > y0 - m && py < y1 + m) return c;
    }
    return null;
  }

  // ================= start, and every frame =================
  N.init = function () {
    chipsEl = LL.el('div', 'lln-chips off', U.root);
    moreEl = LL.el('div', 'lln-chip more', chipsEl); moreEl.style.display = 'none';
    const sayCount = () => { if (homeCount > 0) LL.say(countLine(homeCount)); };
    LL.tap(moreEl, sayCount);
    homeEl = LL.el('div', 'lln-home off', U.root.querySelector('.llu-home') || U.root, headSVG('#ff6b5c', '#19a79b'));
    homeN = LL.el('span', '', homeEl); homeEl.setAttribute('role', 'button'); homeEl.setAttribute('aria-label', 'Friends here now');
    LL.tap(homeEl, () => { LL.sfx.pop(); sayCount(); });
    layoutChips();
    addEventListener('resize', () => setTimeout(layoutChips, 0));
    LL.on('play:start', layoutChips);
    if (LL.HUB) { let had = null; LL.on('hub:time', (h) => { const on = h.left != null; if (on !== had) { had = on; setTimeout(layoutChips, 0); } }); }   // (the clock came or went)
    LL.on('building:changed', () => {
      for (const r of list) r.met = false;
      if (M) for (const m of [M.car, M.paper, M.ppl, ...M.puffs.map((p) => p.s)]) if (!m.parent) LL.scene.add(m);
      setTimeout(layoutChips, 0); lastKey = '';
    });
    const canvas = document.getElementById('c'); let down = null;
    canvas.addEventListener('pointerdown', (e) => { down = carAt(e.clientX, e.clientY); });
    canvas.addEventListener('pointerup', (e) => { const c = down; down = null; if (c && carAt(e.clientX, e.clientY) === c) { LL.audio.unlock(); N.ring(c.id); } });
    addEventListener('online', () => { backoff = 0; if (!T) connect(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) shown(); else if (!stopped) hidden(); });
    // held (a grown-up's panel, the sideways card): the others see our lift put away; the hub taking the frame: goodbye
    LL.on('held', () => { if (LL.hub.paused) N.leave('home'); else if (!stopped) tick(); });
    addEventListener('pagehide', (e) => { if (!e.persisted) N.leave('home'); });
    tickT = setInterval(tick, TICK);
    connect();
  };
  N.update = function (dt) {
    try { followSky(dt); drawCars(dt); look(dt); } catch (e) { console.error(e); }
  };
})();
