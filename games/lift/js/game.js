/* Little Lift: the game.
   Trips: three stops, then everybody rides down to floor 1. At each stop people get in (adding) or get out (taking
   away) and a question comes, in the Little Bus Captain style: numbers 0-10, a fair add/take-away mix (an empty lift
   always starts with people getting in), no repeats, difficulty that follows the child, three shuffled answers, and
   gentle teaching after a miss (count together, then Pip walks through it, then shows it all). Getting to a stop is
   either "press the glowing button" or a floor-reading task ("Take Granny to floor 7!"); the floors above 10 come in
   gently (floorPlan). Finished trips open new buildings (buildings.js). Coins: 1 per stop, 2 per trip. Callum mode: counting 1-5 only ("How many people got in?"). The question card is DOM, the people are 3D. */
(function () {
  'use strict';
  const LL = window.LL, W = LL.world, P = LL.P;
  const G = LL.game = { phase: 'idle', trip: null, question: null, teaching: false, riders: [], waiting: [] };
  const CALLUM = !!LL.callum;
  const COINS_STOP = 1, COINS_TRIP = 2;
  const say = (t, o) => LL.say(t, o), wait = (ms) => LL.wait(ms);
  let gen = 0;                                     // bumps when a trip is cancelled (Home, bedtime)
  G.busy = () => G.phase === 'stop' || G.phase === 'question' || G.phase === 'done';

  // ---------- difficulty (the same steps as Little Bus Captain) ----------
  // save.skill 0-4.6, its whole part is the level: +0.4 for a right answer at the first try, unchanged after one
  // wrong try, -0.6 when Pip had to walk through it. Nothing is shown or said about it.
  const LEVELS = [
    { kMax: 1, tot: 4, sub: 0 },                   // the very first questions: 2 + 1, then 3 + 1
    { kMax: 2, tot: 6, sub: 0 },
    { kMax: 2, tot: 7, sub: 0.45, subK: 1 },       // taking away starts gently: one gets out
    { kMax: 3, tot: 9, sub: 0.5 },
    { kMax: 4, tot: 10, sub: 0.5, zero: true },    // now and then everybody gets out: 0 left
  ];
  const SKILL_MAX = LEVELS.length - 1 + 0.6;
  LL.save.skill = LL.clamp(+LL.save.skill || 0, 0, SKILL_MAX);
  const level = () => LL.clamp(Math.floor(LL.save.skill + 1e-6), 0, LEVELS.length - 1);
  G.level = level;
  function learn(q) {
    if (q.callum) return;                          // Callum's answers leave the older child's level alone
    const t = q.tries | 0, s0 = +LL.save.skill || 0;
    LL.save.skill = LL.clamp(t === 0 ? s0 + 0.4 : t >= 2 ? s0 - 0.6 : s0, 0, SKILL_MAX);
    G.sinceZero = q.answer === 0 ? 0 : (G.sinceZero == null ? 9 : G.sinceZero) + 1;
  }
  const qKey = (q) => q.kind + q.n + '/' + q.k;

  // n0 = people in the lift now; hist = the kinds of the last questions (planned ones included); recent = their keys.
  // Returns {kind, n, k, answer, pre, choices}. pre: people who get in (> 0) or out (< 0) first, quietly, so the
  // question starts from a good group (taking away always starts from who is in the lift: pre 0).
  function makeQuestion(n0, hist, recent, first) {
    if (CALLUM) return callumQ(n0);
    const lv = level(), L = LEVELS[lv];
    const last = (k, c) => hist.length >= c && hist.slice(-c).every((x) => x === k);
    const want = !(L.sub > 0) || n0 === 0 || last('sub', 2) ? 'add' : last('add', 3) ? 'sub' : null;
    const zeroOk = G.sinceZero == null || G.sinceZero >= 4;
    let q = null;
    for (let tries = 0; tries < 80 && !q; tries++) {
      const free = tries > 10;
      let kind = want && tries < 60 ? want : Math.random() < L.sub ? 'sub' : 'add';
      let n = n0, k;
      const regroup = (lo, hi) => { const a = Math.max(lo, n0 - 4), b = Math.min(hi, n0 + 4); return a <= b ? LL.randInt(a, b) : LL.randInt(lo, hi); };
      if (kind === 'add') {
        const hiN = Math.min(8, L.tot - 1);
        if (n < 1 || n > hiN || (free && Math.random() < 0.6)) n = first ? 2 : regroup(1, Math.min(lv < 2 ? 3 : 6, hiN));
        k = LL.randInt(1, Math.max(1, Math.min(L.kMax, L.tot - n, 10 - n)));
      } else {
        if (n0 < 2 || n0 > L.tot) continue;        // taking away: from the people already in the lift
        k = LL.randInt(1, Math.max(1, Math.min(L.subK || L.kMax, L.zero ? n : n - 1)));
      }
      const c = { kind, n, k, answer: kind === 'add' ? n + k : n - k };
      if (c.answer < 0 || c.answer > 10 || c.n > 10) continue;
      if (c.answer === 0 && !zeroOk) continue;
      if (tries < 50 && recent.includes(qKey(c))) continue;      // not a sum from the last 5 questions, if we can help it
      if (c.n < n0 && tries < 55) continue;                        // people getting out first is confusing: avoid it
      q = c;
    }
    if (!q) q = { kind: 'add', n: Math.max(1, Math.min(n0, 7)), k: 1 }, q.answer = q.n + 1;
    q.pre = q.n - n0;
    q.choices = makeChoices(q);
    q.tries = 0;
    return q;
  }
  G.makeQuestion = makeQuestion;
  let callumLast = 0;
  function callumQ(n0) {
    let k; do k = LL.randInt(1, 5); while (k === callumLast && Math.random() < 0.85);
    callumLast = k;
    const q = { kind: 'add', n: 0, k, answer: k, pre: -(n0 | 0), tries: 0, callum: true };
    q.choices = makeChoices(q);
    return q;
  }
  // Three numbers in a row (e.g. 3 4 5) that contain the answer, all possible for this question, in a random order.
  function makeChoices(q) {
    const a = q.answer, tryRange = (lo, hi) => [a - 2, a - 1, a].filter((s) => s >= lo && s + 2 <= hi);
    if (q.callum) { const c0 = LL.pick(tryRange(1, 5)); return LL.shuffle([c0, c0 + 1, c0 + 2]); }
    let starts = q.kind === 'add' ? tryRange(q.n, 10) : tryRange(0, q.n);
    if (!starts.length) starts = tryRange(0, 10);
    const s = LL.pick(starts);
    return LL.shuffle([s, s + 1, s + 2]);
  }
  G.makeChoices = makeChoices;

  // ---------- words ----------
  const nPhrase = (n) => n === 0 ? 'The lift is empty.' : n === 1 ? '1 person is in the lift.' : `${n} people are in the lift.`;
  const kPhrase = (q) => q.kind === 'add' ? (q.k === 1 ? '1 more gets in.' : `${q.k} more get in.`) : (q.k === 1 ? '1 gets out. Bye bye!' : `${q.k} get out. Bye bye!`);
  const askPhrase = (q) => q.callum ? 'How many people got in?' : q.kind === 'add' ? 'How many are in the lift now?' : 'How many are left?';
  G.sentence = (q) => q.callum ? askPhrase(q) : `${nPhrase(q.n)} ${kPhrase(q)} ${askPhrase(q)}`;
  const sumWords = (q) => q.callum ? `${q.answer}!` : q.kind === 'add' ? `${q.n} plus ${q.k} makes ${q.answer}!` : `${q.n} take away ${q.k} leaves ${q.answer}!`;
  const PRAISE = ['Well done!', 'Super counting!', 'Hooray!', 'You got it!', 'Clever you!', 'Great job!'];
  const HELLOS = ['Hello! In you come!', 'Step in!', 'Going up!', 'Hello, hello!', 'Welcome to the lift!'];
  let lastP = '', lastH = '';
  const praise = () => { let p; do p = LL.pick(PRAISE); while (p === lastP); return (lastP = p); };
  const hello = () => { let h; do h = LL.pick(HELLOS); while (h === lastH); return (lastH = h); };

  // ---------- planning a trip ----------
  // Every stop and every person's floor is known when the trip starts, so the people waiting on a landing show
  // where they want to go. People who leave are always the last ones in (the top of the ten-frame).
  let seedN = 1;
  // Which of the three stops may be above floor 10, and how high. The big numbers come in gently: the first two trips
  // stay on floors 2-10; then one stop a trip is on 11-15 until the child has been up there four times; after that
  // one or two are anywhere up to the top. Callum rides on the low floors only.
  const metAll = () => { let n = 0; for (const k in LL.save.met) n += LL.save.met[k]; return n; };
  function floorPlan() {
    const top = LL.topFloor(W.building), hi = [false, false, false];
    if (top <= 10 || LL.save.trips < 2) return { hi, top: Math.min(top, 10) };
    const known = metAll() >= 4, order = LL.shuffle([0, 1, 2]);
    hi[order[0]] = true;
    if (known && Math.random() < 0.5) hi[order[1]] = true;
    return { hi, top: known ? top : Math.min(top, 15) };
  }
  // A floor number is only something to find without a glow once the child knows it: 2-10 from the second trip on,
  // a bigger one when they have ridden to that very floor before and have been up there four times in all.
  const readable = (f) => !CALLUM && LL.save.trips >= 1 && (f <= 10 || ((LL.save.met[f] | 0) >= 1 && metAll() >= 4));
  function pickFloor(from, used, high, top) {
    const opts = [];
    for (let f = high ? 11 : 2; f <= (high ? top : Math.min(top, 10)); f++) if (f !== from && !used.includes(f)) opts.push(f);
    const far = opts.filter((f) => Math.abs(f - from) >= 2);
    const meet = LL.net && LL.net.meetFloor(far.length ? far : opts, used);      // now and then: where a friend is
    if (meet) return meet;
    return LL.pick(far.length ? far : opts.length ? opts : [from === 5 ? 6 : 5]);
  }
  function planTrip() {
    const hist = (G.kinds || []).slice(), recent = (G.recent || []).slice(), stops = [], used = [];
    let tokens = G.riders.map((p) => ({ look: p.look, dest: null, rider: p }));
    let from = W.car.to;
    const friendsLeft = LL.shuffle(Object.keys(W.FRIENDS));
    const plan = floorPlan();
    for (let s = 0; s < 3; s++) {
      const q = makeQuestion(tokens.length, hist, recent, s === 0 && !(LL.save.questions | 0));
      const floor = pickFloor(from, used, plan.hi[s], plan.top), reading = readable(floor); used.push(floor);
      const st = { floor, q, kind: q.kind, waiting: [], leaving: [], preOut: [] };
      if (q.kind === 'add') {
        if (q.pre < 0) { st.preOut = tokens.splice(tokens.length + q.pre); st.preOut.forEach((t) => { t.dest = floor; }); }
        const nIn = Math.max(0, q.pre) + q.k;
        for (let i = 0; i < nIn; i++) {
          let look = W.randomLook(seedN++ + Math.random() * 1000);
          if (Math.random() < 0.18 && friendsLeft.length > 2) { const id = friendsLeft.pop(); look = Object.assign({ id }, W.FRIENDS[id]); }
          const t = { look, dest: null, pre: i < Math.max(0, q.pre) };
          st.waiting.push(t); tokens.push(t);
        }
        st.read = reading && Math.random() < 0.35;     // "Some people are waiting on floor 6! Can you find 6?"
      } else {
        st.leaving = tokens.splice(tokens.length - q.k);
        st.leaving.forEach((t) => { t.dest = floor; });
        // a floor-reading task: one of them asks for their floor by name
        if (reading && Math.random() < 0.7) {
          st.read = true;
          let t = st.leaving.find((x) => x.look.id);
          if (!t) {
            const id = friendsLeft.length ? friendsLeft.pop() : 'granny', look = Object.assign({ id }, W.FRIENDS[id]);
            t = st.leaving[st.leaving.length - 1];
            if (!t.rider) t.look = look;           // (someone already in the lift keeps their look and is "our friend")
          }
          st.speaker = t;
        }
      }
      if (!q.callum) { hist.push(q.kind); recent.push(qKey(q)); }
      while (recent.length > 5) recent.shift();
      from = floor;
      stops.push(st);
    }
    tokens.forEach((t) => { t.dest = 1; });
    const fin = { floor: 1, final: true, leaving: tokens.slice(), read: readable(1) && Math.random() < 0.5 };
    return { stops, fin, index: 0, coins: 0 };
  }
  G.planTrip = planTrip;

  // ---------- running a trip ----------
  G.start = async function () {
    if (G.trip || LL.bedtime) return;
    if (LL.hub.timeUp()) { LL.emit('trip:blocked'); return; }      // never a new trip once time is up
    const g = ++gen, alive = () => g === gen && !LL.bedtime;
    const saved = G.saved; G.saved = null;                         // Home in the middle of a trip: carry on with it
    const trip = G.trip = saved || planTrip();
    LL.emit('trip:start', trip);
    if (!LL.save.seen.intro) {
      LL.save.seen.intro = true; LL.saveNow();
      await say(CALLUM ? "Hello! I'm Pip! Let's count the people in the lift!" : "Hello! I'm Pip! People need the lift. Let's give them a ride!");
      if (!alive()) return;
    }
    for (let i = trip.index; i < trip.stops.length; i++) {
      trip.index = i;
      LL.emit('trip:progress', trip);
      if (LL.hub.timeUp()) { G.phase = 'idle'; return; }          // bedtime: main.js says goodnight
      const st = trip.stops[i];
      if (!await travel(st, alive)) return;
      if (!await runStop(st, alive)) return;
    }
    trip.index = trip.stops.length;
    LL.emit('trip:progress', trip);
    if (LL.hub.timeUp()) { G.phase = 'idle'; return; }
    if (!await travel(trip.fin, alive)) return;
    if (!await finalStop(trip.fin, alive)) return;
    await tripDone(trip, alive);
  };
  // Cancel the trip (Home, bedtime): people waiting go home, the card goes. ridersStay: keep who is in the lift.
  // keep: the child went Home and may come back: the next Play carries on with this trip, from the start of the stop
  // it was at (or from the next one if its question was already answered).
  G.stop = function (ridersStay, keep) {
    gen++;
    const trip = G.trip, going = !keep ? null : trip ? (G.phase !== 'done' ? trip : null) : G.saved;
    let inside = null;
    if (going) {
      const st = going.stops[going.index], done = !!(st && st.q.done);
      inside = done ? G.riders.map(tokenOf) : going.inside || [];
      if (done) going.index++;
      going.inside = inside;
    }
    G.saved = going;
    hideQuestion();
    if (tripBanner) { tripBanner.close(); tripBanner = null; }
    if (openedCard) { openedCard.close(); openedCard = null; }
    if (bigCard) { bigCard.close(); bigCard = null; }
    LL.ui.panelGlow(null); LL.ui.panelTarget(null);
    for (const p of G.waiting.slice()) p.remove();
    G.waiting = [];
    if (!ridersStay) { for (const p of W.people.slice()) p.remove(); G.riders = []; }   // (also anyone just walking out)
    if (inside) seat(inside);                                      // everyone back where they stood in the lift
    LL.cancelLater(nagT);
    if (G.pressWait) { G.pressWait = null; }
    G.trip = null; G.phase = 'idle'; G.target = null;
    LL.emit('trip:stopped');
  };

  function seat(tokens) {
    tokens.forEach((t, i) => {
      W.spot(i, tmpS);
      const p = W.person(t.look, tmpS.x, W.car.y, tmpS.z);
      p.inCar = true; p.spot = i; p.dest = t.dest; p.token = t; G.riders.push(p);
    });
  }
  // A trip saved for later (Home in the middle) belongs to its building: it waits there, with its people, while the
  // lift is somewhere else, and is back when the child comes back to that building.
  const saves = {};
  LL.on('building:leave', (d) => {
    if (G.trip) G.stop(false, true);
    LL.cancelLater(nagT);
    saves[d.id] = G.saved; G.saved = null; G.riders = []; G.waiting = [];
  });
  LL.on('building:changed', (d) => {
    G.saved = saves[d.id] || null; saves[d.id] = null;
    if (G.saved) seat(G.saved.inside || []);
  });

  const tokenOf = (p) => p.token || { look: p.look, dest: p.dest };
  // A child who does nothing for a while hears it again (three times at most; then the lift waits quietly).
  let nagT = null;
  function nag(again, n = 0) {
    LL.cancelLater(nagT);
    if (n < 3) nagT = LL.later(n ? 16000 : 11000, () => { if (again(n)) nag(again, n + 1); });
  }

  // People waiting on a landing come out of their flat's door and queue up by the lift.
  function spawnWaiting(st) {
    const y = W.floorY(st.floor);
    st.people = st.waiting.map((t, i) => {
      const p = W.person(t.look, W.DOOR_X, y, -1.2);
      p.dest = t.dest; p.token = t; p.pre = t.pre; p.back = i & 1 ? st.waiting.length : 0;     // (back: in the back row, of so many: ui.js holds its number higher)
      const out = W.queueSpot(i, { x: 0, z: 0 }, st.waiting.length);                  // (its own object: it is read later, when they walk)
      p.scale = 0.2;
      p.spawnT = LL.later(i * 450, () => { p.spawnT = null; p.scale = 1; p.walk([{ x: W.DOOR_X + 0.3, z: -0.3 }, { x: out.x, z: out.z }], 2.6).then(() => { if (!p.inCar && G.waiting.includes(p)) p.faceTo(Math.PI / 2); }); });
      G.waiting.push(p);
      return p;
    });
  }

  // Getting there: "press the glowing button" or, for a floor-reading task, find the number. Resolves true on arrival.
  async function travel(st, alive) {
    const f = st.floor;
    G.phase = 'call'; G.target = f; G.read = !!st.read; G.wrongPress = 0;
    G.trip.inside = G.riders.map(tokenOf);
    const there = W.car.to === f;                                  // (back from Home, the lift may be here already)
    LL.ui.panelTarget(null);
    if (st.waiting && st.waiting.length) spawnWaiting(st);
    // who is going there shows their floor
    // (one bubble for the people going there: the one who asks, or the last one in)
    G.riders.forEach((p) => { p.showDest = false; });
    const going = G.riders.filter((p) => p.dest === f), rep = going.find((p) => st.speaker && p.token === st.speaker) || going[going.length - 1];
    if (rep) rep.showDest = true;
    LL.ui.panelGlow(st.read || there ? null : f);
    let line;
    if (st.final) line = st.read ? 'Everybody wants floor 1! Can you find 1?' : 'Time to go down! Everybody out on floor 1! Press 1!';
    else if (st.kind === 'add' || CALLUM) line = st.read ? `Some people are waiting on floor ${f}! Can you find ${f}?` : (W.car.floor === 1 && !G.riders.length && LL.save.trips === 0 && st === G.trip.stops[0] ? `People are waiting on floor ${f}! Press the glowing ${f}!` : `People are waiting on floor ${f}! Press ${f}!`);
    else if (st.read && st.speaker) line = `Take ${friendName(st.speaker)} to floor ${f}!`;
    else line = `These friends want floor ${f}! Press ${f}!`;
    if (st.read && !LL.save.seen.reading) { LL.save.seen.reading = true; LL.saveNow(); line += ` Find the number ${f} on the buttons!`; }
    G.callLine = line;
    if (st.read && st.speaker) { const p = G.riders.find((r) => r.token === st.speaker || r === st.speaker.rider); if (p) p.hop(0.3); }
    if (there) {
      await say(`Here we are! Floor ${f}!`);
      while (alive() && W.car.moving) await wait(150);
    } else {
      say(line);
      nag((n) => {
        if (!alive() || G.phase !== 'call') return false;
        if (n > 0) LL.ui.panelGlow(f);                             // still looking for the number: a hint
        say(line, { queue: true });
        return true;
      });
      // wait for the right button (ui.js calls G.press)
      await new Promise((res) => { G.pressWait = res; });
      LL.cancelLater(nagT);
    }
    if (!alive()) return false;
    G.phase = 'moving';
    LL.ui.panelGlow(null); LL.ui.panelTarget(f);
    if (W.doorsOpen() && !there) await W.doors(false);
    if (!alive()) return false;
    await W.moveTo(f);
    if (!alive()) return false;
    LL.sfx.bell();
    if (f > 10 && !CALLUM && !there) await arriveHigh(f, alive);
    else await wait(450);
    if (!alive()) return false;
    if (!W.doorsOpen()) await W.doors(true);
    if (!alive()) return false;
    LL.ui.panelTarget(null);
    G.riders.forEach((p) => { p.showDest = false; });
    if (f === W.CAT_FLOOR) W.catHop();
    if (st.people) st.people.forEach((p, i) => LL.later(i * 120, () => p.hop()));     // the people waiting wave hello
    return alive();
  }
  // The numbers above 10 are the new thing to learn: the floor's number shows big, with a full ten and the rest in dots,
  // and is said clearly while the doors open ("Floor 13! 10 and 3!" the first times).
  let bigCard = null;
  async function arriveHigh(f, alive) {
    const n = LL.save.met[f] | 0;
    LL.save.met[f] = n + 1; LL.saveNow();
    const big = bigCard = LL.ui.floorCard(f);
    await wait(350);
    if (alive()) await Promise.all([W.doors(true), say(n < 2 ? `Floor ${f}! 10 and ${f - 10}!` : `Floor ${f}!`), wait(900)]);
    if (big === bigCard) { bigCard = null; big.close(); }
  }
  const friendName = (t) => (t.look && t.look.name) || 'our friend';
  // A floor button was pressed (ui.js)
  G.press = function (f) {
    if (G.phase === 'call') {
      if (f === G.target) { LL.sfx.press(); const r = G.pressWait; G.pressWait = null; if (r) r(); return true; }
      LL.sfx.wrong();
      if (f === W.car.floor) say(`We are on floor ${f}! Let's go to floor ${G.target}!`);
      else if (G.read) {
        G.wrongPress++;
        say(`That's floor ${f}. Try ${G.target}!`);
        if (G.wrongPress >= 2) LL.ui.panelGlow(G.target);            // a hint: the right button glows
      } else say(`Let's go to floor ${G.target}! Press the glowing ${G.target}!`);
      return false;
    }
    if (G.phase === 'idle' && !G.trip && !LL.bedtime && !W.car.moving && f !== W.car.floor) {   // free ride before a trip
      LL.sfx.press(); LL.ui.panelTarget(f);
      const go = async () => { if (W.doorsOpen()) await W.doors(false); await W.moveTo(f); if (G.trip || LL.bedtime || W.car.floor !== f) return; LL.sfx.bell(); LL.ui.panelTarget(null); if (f === W.CAT_FLOOR) W.catHop(); };
      go();
      return true;
    }
    LL.sfx.tick();
    return false;
  };

  // Where people go inside the lift and back out
  const tmpS = { x: 0, z: 0 };
  function boardOne(p, onSpot) {
    const i = G.riders.length;
    G.riders.push(p); p.spot = i; p.back = 0;
    W.spot(i, tmpS);
    const sx = tmpS.x, sz = tmpS.z;
    G.waiting = G.waiting.filter((x) => x !== p);
    if (p.spawnT) { LL.cancelLater(p.spawnT); p.spawnT = null; }
    p.scale = 1;
    return p.walk([{ x: W.SH0 - 0.3, z: 0 }, { x: W.SH0 + 0.5, z: 0 }], 2.6).then(() => {
      p.inCar = true;
      return p.walk([{ x: sx, z: sz }], 2.2);
    }).then(() => { p.faceTo(0); if (onSpot) onSpot(i); });
  }
  // the last rider walks out to their flat door (or the lobby's way out on floor 1) and goes in
  function alightOne(onOut, f) {
    const p = G.riders.pop(); if (!p) return Promise.resolve();
    const i = p.spot;
    if (onOut) onOut(i);
    const lobby = f === 1, home = lobby ? { x: W.OUT_X, z: 0.8 } : { x: W.DOOR_X, z: -1.25 };
    return p.walk([{ x: W.SH0 + 0.5, z: 0 }], 2.4).then(() => {
      p.inCar = false; p.y = W.floorY(f);
      return p.walk([{ x: W.SH0 - 0.4, z: 0.1 }, { x: lobby ? W.DOOR_X : W.DOOR_X + 0.6, z: lobby ? 0.8 : -0.2 }, home], 2.6);
    }).then(() => { p.hop(0.2); return wait(300); }).then(() => p.remove());
  }
  async function boardAll(list, onSpot, alive, gap = 420) {
    const runs = [];
    for (const p of list) {
      if (!alive()) return;                                        // (Home in the middle: nobody else gets in)
      runs.push(boardOne(p, onSpot)); await wait(gap);
    }
    await Promise.all(runs);
  }
  async function alightN(n, onOut, f, gap = 420, alive) {
    const runs = [];
    for (let i = 0; i < n; i++) {
      if (alive && !alive()) return;
      runs.push(alightOne(onOut, f)); await wait(gap);
    }
    await Promise.all(runs);
  }

  // ---------- a stop: people get in or out, then the question ----------
  async function runStop(st, alive) {
    G.phase = 'stop';
    const q = st.q;
    await wait(250);
    if (!alive()) return false;
    // first, quietly: people who leave (or get in) before the story, so the question starts from a good group
    if (q.pre < 0) await alightN(-q.pre, null, st.floor, 300, alive);
    if (!alive()) return false;
    const people = st.people || [];
    if (q.pre > 0) {
      const pre = people.filter((p) => p.pre);
      await Promise.all([say(hello()), boardAll(pre, null, alive)]);
      if (!alive()) return false;
    }
    buildCard(q);
    G.question = q;
    await wait(200);
    if (!alive()) return false;
    if (!q.callum) {
      for (let i = 0; i < q.n; i++) light(i, true);
      showSum('n1'); litSum('n1');
      await say(nPhrase(q.n));
      for (let i = 0; i < q.n; i++) light(i, false);
      litSum(null);
      if (!alive()) return false;
    } else { await say('Here come some friends!'); if (!alive()) return false; }
    showSum('n2'); litSum('n2');
    if (q.kind === 'add') {
      const list = people.filter((p) => !p.pre);
      await Promise.all([q.callum ? Promise.resolve() : say(kPhrase(q)), boardAll(list, (i) => setCell(i, 'new'), alive)]);
    } else {
      await Promise.all([say(kPhrase(q)), alightN(q.k, (i) => { setCell(i, 'gone'); if (cells[i]) cells[i].classList.add('bye'); }, st.floor, 420, alive)]);
    }
    litSum(null);
    if (!alive() || !card) return false;
    cells.forEach((c) => c.classList.remove('bye'));
    G.phase = 'question';
    showSum('ask'); litSum('ask');
    card.classList.remove('wait');               // a child who knows already may answer while it is still being asked
    const right = new Promise((res) => { q.onRight = res; });
    say(askPhrase(q)).then(() => litSum(null));
    let quiet = seq;
    const askAgain = (n) => {
      if (!alive() || q.done || !card) return false;
      // (busy counting, or Pip is helping: start waiting again)
      if (seq !== quiet || G.teaching || card.classList.contains('wait')) { quiet = seq; nag(askAgain); return false; }
      say(askPhrase(q), { queue: true });
      return true;
    };
    nag(askAgain);
    await right;
    LL.cancelLater(nagT);
    return alive();
  }
  // The last stop: everybody gets out on floor 1 and waves goodbye (no question).
  async function finalStop(st, alive) {
    G.phase = 'stop';
    await wait(300);
    if (!alive()) return false;
    const n = G.riders.length;
    if (n) {
      say(n === 1 ? 'Bye bye! Thank you!' : 'Everybody out! Bye bye!');
      await alightN(n, null, 1, 380, alive);
    }
    return alive();
  }
  // The trip is done: a banner, the trip's coins, and (every 5 trips) a trophy. Then the next trip.
  let tripBanner = null, openedCard = null;
  async function tripDone(trip, alive) {
    G.phase = 'done';
    if (W.doorsOpen()) W.doors(false);
    LL.save.trips = (LL.save.trips | 0) + 1;
    LL.save.coins += COINS_TRIP;
    LL.saveNow();
    LL.emit('trip:done', { trips: LL.save.trips });
    const n = LL.save.trips, trophy = n % 5 === 0;
    const banner = tripBanner = LL.ui.tripBanner(n, COINS_TRIP);
    await say(trophy ? `Trip done! You won a trophy! ${n} trips!` : LL.pick(['Trip done! Well done!', 'Trip done! Super lift driving!', 'Hooray! Trip done!']));
    // the trip that opens a new building (not in Callum mode: everything is open for him); else a word when one is near
    const opened = CALLUM ? null : W.BUILDINGS.find((b) => b.trips === n && !LL.save.seen['b:' + b.id]);
    const near = CALLUM || opened ? null : W.BUILDINGS.find((b) => b.trips === n + 1);
    if (near && alive()) await say(`One more trip to open ${near.the}!`, { queue: true });
    else if (!trophy && !opened && alive() && n % 5 === 4) await say('One more trip for a trophy!', { queue: true });
    await wait(900);
    banner.close();
    if (!alive()) return;
    if (opened) {
      openedCard = LL.ui.newBuilding(opened);
      const go = await openedCard.choice;                          // "Let's go!", or stay (also when nobody taps, or it is bedtime)
      openedCard = null;
      if (!alive()) return;
      if (go) { G.trip = null; G.phase = 'idle'; LL.emit('trip:end'); LL.ui.moveTo(opened.id); return; }
    }
    G.trip = null; G.phase = 'idle';
    LL.emit('trip:end');
    await wait(900);
    if (!alive() || !LL.ui.playing()) return;
    G.start();
  }

  // ---------- the question card (DOM) ----------
  LL.css(`
  .llq { position: absolute; left: var(--qx, 50%); bottom: var(--sb); transform: translateX(var(--qtx, -50%));
    --cell: 52px; --pip: 84px; --btn: 86px; background: #fff6e0; border: 4px solid #d9b57f; border-radius: 28px;
    box-shadow: 0 8px 0 rgba(120,80,40,.18); padding: 10px 18px 14px; display: flex; gap: 20px; align-items: flex-end;
    pointer-events: auto; font-family: 'Fredoka', system-ui, sans-serif; color: #3a2a3c; box-sizing: border-box;
    animation: llq-in .4s cubic-bezier(.2,1.4,.5,1); touch-action: manipulation; z-index: 8; }
  @keyframes llq-in { from { translate: 0 140%; } }
  .llq.out { animation: llq-out .3s ease-in forwards; }
  @keyframes llq-out { to { translate: 0 140%; opacity: 0; } }
  .llq-pic { position: relative; padding-top: calc(var(--pip) * .5); padding-right: calc(var(--pip) * .36); }
  .llq-frame { display: grid; grid-template-columns: repeat(5, var(--cell)); gap: 6px; padding: 8px; background: #8e62c8;
    border-radius: 18px; box-shadow: inset -4px -5px 0 #6f47a8; }
  .llq-cell { width: var(--cell); height: var(--cell); border-radius: 13px; background: #ece2fa; position: relative;
    display: flex; align-items: center; justify-content: center; transition: transform .2s, background .25s, box-shadow .25s; }
  .llq-cell:nth-child(n+6) { background: #ffe8c2; }
  .llq-cell svg { width: 84%; height: 84%; opacity: 0; transition: opacity .35s, transform .35s; }
  .llq-cell.full svg { opacity: 1; animation: llq-sit .35s cubic-bezier(.2,1.6,.5,1); }
  @keyframes llq-sit { from { transform: translateY(-40%) scale(.5); opacity: 0; } }
  .llq-cell.new { box-shadow: inset 0 0 0 4px #19a79b; }
  .llq-cell.gone { box-shadow: inset 0 0 0 3px #ff6b5c; background: #fff6e0 !important; }
  .llq-cell.gone svg { opacity: .22; filter: grayscale(.6); }
  .llq-cell.bye svg { animation: llq-bye .5s ease-in-out 2; }
  @keyframes llq-bye { 25% { transform: rotate(-14deg); } 75% { transform: rotate(14deg); } }
  .llq-cell.lit { background: #ffd45c !important; transform: scale(1.1); box-shadow: 0 0 0 4px #ffb81f, 0 0 16px #ffb81f; z-index: 1; }
  .llq-cell .num { position: absolute; left: -7px; top: -9px; z-index: 4; min-width: 26px; height: 26px; padding: 0 3px; box-sizing: border-box;
    border-radius: 13px; background: #ff6b5c; color: #fff; font: 700 19px/26px 'Fredoka', system-ui, sans-serif; text-align: center;
    box-shadow: 0 2px 0 #c84a3c; animation: llq-pop .35s cubic-bezier(.2,1.6,.5,1); pointer-events: none; }
  .llq-cell .num.big { background: #19a79b; box-shadow: 0 2px 0 #127a71; }
  @keyframes llq-pop { from { transform: scale(.2); } }
  .llq.hint .llq-cell.full:not(.lit) { animation: llq-glow .9s infinite alternate; }
  @keyframes llq-glow { to { box-shadow: 0 0 0 5px #ffd45c, 0 0 18px #ffb81f; } }
  .llq-pip { position: absolute; width: var(--pip); height: var(--pip); left: 0; top: 0; pointer-events: none; z-index: 3;
    transition: transform .42s cubic-bezier(.3,1.3,.5,1); }
  .llq-pip svg { width: 100%; height: 100%; display: block; transform-origin: 50% 90%; }
  .llq-pip.hop svg { animation: llq-hop .42s ease-out; }
  @keyframes llq-hop { 40% { transform: translateY(-30%) scaleY(1.06); } 80% { transform: translateY(0) scaleY(.9); } }
  .llq-pip.talk svg { animation: llq-talk .5s ease-in-out infinite alternate; }
  @keyframes llq-talk { to { transform: rotate(-6deg); } }
  .llq-side { display: flex; flex-direction: column; gap: 10px; align-items: center; padding-bottom: 4px; }
  .llq-row { display: flex; gap: 12px; align-items: center; }
  .llq-ask { display: flex; gap: 12px; align-items: center; }
  .llq.wait .llq-ask { opacity: .45; }
  .llq.listen .llq-ask { animation: llq-nudge .35s; }
  @keyframes llq-nudge { 50% { transform: translateY(-5px); } }
  .llq-sum { display: flex; align-items: flex-start; gap: 6px; min-height: 76px; font: 700 46px/1 'Fredoka', system-ui, sans-serif; }
  .llq-term { display: flex; flex-direction: column; align-items: center; gap: 5px; opacity: 0; transform: scale(.4);
    transition: opacity .3s, transform .35s cubic-bezier(.2,1.6,.5,1); }
  .llq-term.show { opacity: 1; transform: none; }
  .llq-term b { display: block; min-width: .9em; height: 54px; line-height: 56px; padding: 0 9px; border-radius: 16px; text-align: center;
    box-sizing: border-box; transition: background .2s, transform .2s, box-shadow .2s; }
  .llq-term.lit b { background: #ffd45c; transform: scale(1.15); box-shadow: 0 0 0 4px #ffb81f; }
  .llq-term.op b { color: #a08a70; padding: 0 2px; }
  .llq-term.n1 b { color: #6f47a8; }
  .llq-term.n2.add b { color: #19a79b; }
  .llq-term.n2.sub b { color: #ff6b5c; border: 3px dashed #ff6b5c; line-height: 50px; }
  .llq-term.ans b { min-width: 62px; border: 4px solid #ffb81f; background: #fff; color: #d98700; line-height: 48px; animation: llq-ask 1.1s ease-in-out infinite alternate; }
  @keyframes llq-ask { to { box-shadow: 0 0 0 6px rgba(255,212,92,.6); transform: scale(1.06); } }
  .llq-term.ans.filled b { animation: llq-pop .5s; background: #ffd45c; color: #fff; text-shadow: 0 2px 0 #d98700; }
  .llq-dots { display: grid; grid-template-columns: repeat(5, 24px); gap: 2px 3px; --pc: #8e62c8; }
  .llq-dots i { width: 24px; height: 28px; background:
    radial-gradient(circle at 50% 27%, var(--pc) 0 26%, transparent 28%),
    radial-gradient(ellipse 50% 42% at 50% 100%, var(--pc) 0 98%, transparent 100%); }
  .llq-term.n2.add .llq-dots { --pc: #19a79b; }
  .llq-term.n2.sub .llq-dots { --pc: #ff6b5c; } .llq-term.n2.sub .llq-dots i { opacity: .45; }
  .llq-btn { width: var(--btn); height: var(--btn); border-radius: 26px; border: none; font: 700 calc(var(--btn) * .57)/1 'Fredoka', system-ui, sans-serif;
    color: #fff; background: #4fa3e0; box-shadow: inset -5px -6px 0 rgba(0,0,0,.12), 0 6px 0 #2f7fbc; cursor: pointer;
    touch-action: manipulation; padding: 0; transition: opacity .3s, transform .15s; }
  .llq-btn:nth-child(2) { background: #f5b83d; box-shadow: inset -5px -6px 0 rgba(0,0,0,.12), 0 6px 0 #c98f1c; }
  .llq-btn:nth-child(3) { background: #ff8f6b; box-shadow: inset -5px -6px 0 rgba(0,0,0,.12), 0 6px 0 #d9684a; }
  .llq-btn.pressed { transform: translateY(4px); }
  .llq-btn.shake { animation: llq-shake .4s; }
  @keyframes llq-shake { 20%, 60% { transform: translateX(-7px); } 40%, 80% { transform: translateX(7px); } }
  .llq-btn.yes { box-shadow: 0 0 0 6px #ffd45c, 0 6px 0 rgba(0,0,0,.2); transform: scale(1.08); }
  .llq-say { width: 54px; height: 54px; border-radius: 50%; border: none; background: #fff; box-shadow: inset -3px -4px 0 rgba(217,181,127,.45), 0 4px 0 rgba(120,80,40,.15);
    padding: 9px; cursor: pointer; touch-action: manipulation; }
  .llq-say svg { width: 100%; height: 100%; display: block; }
  .llq.callum .llq-btn { width: calc(var(--btn) * 1.18); height: calc(var(--btn) * 1.28); font-size: calc(var(--btn) * .6); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; }
  .llq-bdots { display: flex; flex-wrap: wrap; justify-content: center; gap: 5px; width: 66px; pointer-events: none; }
  .llq-bdots i { width: 14px; height: 14px; border-radius: 50%; background: #fff; box-shadow: inset -2px -2px 0 rgba(0,0,0,.12); }
  .llq.callum .llq-sum { min-height: 0; }
  .llq-coin { position: fixed; left: 0; top: 0; width: 40px; height: 40px; z-index: 40; pointer-events: none; }
  /* narrow screens (a phone held upright): the ten-frame on top, the sum and the answers under it */
  .llq.tall { flex-direction: column; align-items: center; gap: 6px; padding: 8px 12px 12px; left: var(--sl); right: var(--sr); transform: none;
    box-sizing: border-box; width: min(100vw - var(--sl) - var(--sr), 540px); margin: 0 auto; }
  .llq.tall .llq-side { gap: 6px; }
  .llq.tall .llq-sum { min-height: 60px; font-size: 38px; }
  .llq.tall .llq-term b { height: 46px; line-height: 48px; }
  .llq.tall .llq-term.ans b { line-height: 40px; }
  .llq.tall .llq-dots { grid-template-columns: repeat(5, 18px); } .llq.tall .llq-dots i { width: 18px; height: 22px; }
  html.narrow .llq.tall .llq-dots { grid-template-columns: repeat(5, 13px); gap: 2px; } html.narrow .llq.tall .llq-dots i { width: 13px; height: 17px; }
  html.narrow .llq.tall .llq-sum { gap: 4px; min-height: 56px; }
  .llq.short { padding: 6px 12px 8px; gap: 12px; }
  .llq.short .llq-sum { min-height: 0; font-size: 34px; } .llq.short .llq-term b { height: 42px; line-height: 44px; }
  .llq.short .llq-term.ans b { line-height: 36px; } .llq.short .llq-dots { display: none; } .llq.short .llq-side { gap: 6px; }
  .llq.short .llq-say { width: 44px; height: 44px; padding: 7px; } .llq.short .llq-row, .llq.short .llq-ask { gap: 8px; }
  `);
  // Pip: a round little hamster with a red bellhop cap (our own helper), paper-cut style
  const PIP = '<svg viewBox="0 0 100 100" aria-hidden="true">'
    + '<ellipse cx="50" cy="92" rx="26" ry="5" fill="rgba(60,40,30,.18)"/>'
    + '<circle cx="31" cy="34" r="10" fill="#c97b3d"/><circle cx="69" cy="34" r="10" fill="#c97b3d"/><circle cx="31" cy="34" r="5.5" fill="#ffb3a8"/><circle cx="69" cy="34" r="5.5" fill="#ffb3a8"/>'
    + '<ellipse cx="51.5" cy="62.5" rx="31" ry="29" fill="#c97b3d"/><ellipse cx="50" cy="61" rx="30" ry="28" fill="#eba35d"/>'
    + '<ellipse cx="49" cy="70" rx="19" ry="17" fill="#fff1dc"/>'
    + '<circle cx="40" cy="54" r="4.2" fill="#3a2a3c"/><circle cx="60" cy="54" r="4.2" fill="#3a2a3c"/><circle cx="41.3" cy="52.6" r="1.4" fill="#fff"/><circle cx="61.3" cy="52.6" r="1.4" fill="#fff"/>'
    + '<ellipse cx="50" cy="62" rx="4" ry="3" fill="#ff8fa0"/><path d="M45 66 Q50 70 55 66" stroke="#3a2a3c" stroke-width="2" fill="none" stroke-linecap="round"/>'
    + '<ellipse cx="34" cy="64" rx="5" ry="3.5" fill="#ffb3a8" opacity=".8"/><ellipse cx="66" cy="64" rx="5" ry="3.5" fill="#ffb3a8" opacity=".8"/>'
    + '<ellipse cx="34" cy="84" rx="8" ry="5" fill="#c97b3d"/><ellipse cx="66" cy="84" rx="8" ry="5" fill="#c97b3d"/>'
    + '<path d="M36 33 L38 22 Q50 17 62 22 L64 33 Q50 37 36 33 Z" fill="#c8332b"/><path d="M35 31 L37 21 Q50 15 61 20 L63 31 Q50 35 35 31 Z" fill="#ef4d41"/>'
    + '<path d="M36.5 28 Q50 31.5 62 27.5" stroke="#ffd45c" stroke-width="3" fill="none"/><circle cx="50" cy="16" r="3.2" fill="#ffd45c"/></svg>';
  const SPEAKER = '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#8e62c8"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="#8e62c8" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>';
  const personSVG = (c) => `<svg viewBox="0 0 40 40"><circle cx="20" cy="13" r="8" fill="${c}"/><path d="M6 38 Q6 22 20 22 Q34 22 34 38 Z" fill="${c}"/><circle cx="17" cy="12" r="1.3" fill="#3a2a3c"/><circle cx="23" cy="12" r="1.3" fill="#3a2a3c"/></svg>`;

  let card = null, frame = null, pipEl = null, cells = [], btnEls = [], sumEl = null, seq = 0, tapped = [];
  function buildCard(q) {
    hideQuestion(true);
    card = LL.el('div', 'llq wait ' + LL.ui.cardClass(), LL.ui.root);
    const pic = LL.el('div', 'llq-pic', card);
    frame = LL.el('div', 'llq-frame', pic);
    cells = [];
    for (let i = 0; i < 10; i++) {
      const c = LL.el('div', 'llq-cell', frame); c.dataset.i = i;
      cells.push(c);
    }
    pipEl = LL.el('div', 'llq-pip', pic, PIP);
    const side = LL.el('div', 'llq-side', card);
    sumEl = LL.el('div', 'llq-sum', side);
    buildSum(q);
    const row = LL.el('div', 'llq-row', side), ask = LL.el('div', 'llq-ask', row);
    const sayBtn = LL.el('button', 'llq-say', row, SPEAKER);
    sayBtn.setAttribute('aria-label', 'Say it again');
    LL.tap(sayBtn, () => { if (G.phase === 'question' && !G.teaching && !q.done) { seq++; wake(); say(G.sentence(q)); } });
    if (q.callum) card.classList.add('callum');
    btnEls = q.choices.map((v) => {
      const b = LL.el('button', 'llq-btn', ask, q.callum ? `${v}<span class="llq-bdots">${'<i></i>'.repeat(v)}</span>` : String(v));
      b.dataset.v = v;
      LL.tap(b, () => answer(q, v, b));
      return b;
    });
    for (let i = 0; i < q.n; i++) setCell(i, 'full');
    card.addEventListener('pointerup', (e) => {
      if (!card || e.target.closest('button')) return;
      LL.audio.unlock();
      if (G.teaching) { skipTeach(); return; }
      if (card.classList.contains('wait') && !q.done && e.target.closest('.llq-ask')) { listenFirst(); return; }
      const c = e.target.closest('.llq-cell');
      if (c && G.phase === 'question' && !q.done) countTap(+c.dataset.i);
    });
    LL.ui.cardChanged(card);
    pipTo(null);                                     // (after the sizes are set)
    LL.emit('question:show', { q });
  }
  // the people icons take the colour of the person in that place
  function cellLook(i) {
    const p = G.riders[i];
    return p ? p.look.top === '#ffffff' || p.look.top === '#eaf6ff' ? '#9aa6c8' : p.look.top : P.plum;
  }
  function setCell(i, state) {
    const c = cells[i]; if (!c) return;
    if ((state === 'full' || state === 'new') && !c.firstChild) c.innerHTML = personSVG(cellLook(i));
    else if ((state === 'full' || state === 'new') && c.querySelector('svg')) c.querySelector('svg').outerHTML = personSVG(cellLook(i));
    c.dataset.state = state;
    c.classList.toggle('full', state === 'full' || state === 'new' || state === 'gone');
    c.classList.toggle('new', state === 'new');
    c.classList.toggle('gone', state === 'gone');
  }
  const isFull = (i) => { const s = cells[i] && cells[i].dataset.state; return s === 'full' || s === 'new'; };
  function light(i, on) { if (cells[i]) cells[i].classList.toggle('lit', on); }
  function badge(i, num, big) {
    const c = cells[i]; if (!c) return;
    let b = c.querySelector('.num');
    if (!b) b = LL.el('span', 'num', c);
    b.textContent = String(num); b.classList.toggle('big', !!big);
  }
  function clearCounting() { tapped = []; cells.forEach((c) => { c.classList.remove('lit'); const b = c.querySelector('.num'); if (b) b.remove(); }); clearMarks(); }
  let pipAt = null;
  G.cardResized = () => pipTo(pipAt);
  // Pip hops to cell i (null: back to the corner)
  function pipTo(i) {
    if (!pipEl || !frame) return;
    pipAt = i;
    if (i == null) { pipEl.style.transform = `translate(${frame.offsetWidth - pipEl.offsetWidth * 0.45}px, ${-pipEl.offsetHeight * 0.2}px)`; }
    else {
      const c = cells[i]; if (!c) return;
      // (just right of the cell, so the person and the number being counted stay in view)
      pipEl.style.transform = `translate(${c.offsetLeft + c.offsetWidth * 0.8}px, ${c.offsetTop + c.offsetHeight - pipEl.offsetHeight * 0.94}px)`;
    }
    pipEl.classList.remove('hop'); void pipEl.offsetWidth; pipEl.classList.add('hop');
  }
  // the written sum: 3 + 2 = ?, each number over its own little group of people
  function buildSum(q) {
    sumEl.innerHTML = '';
    if (q.callum) { term('ans', 'ans', '?'); return; }
    term('n1', 'n1', String(q.n), q.n); term('op', 'op', q.kind === 'add' ? '+' : '\u2212'); term('n2 ' + q.kind, 'n2', String(q.k), q.k);
    term('op', 'eq', '='); term('ans', 'ans', '?');
    function term(cls, part, txt, dots) {
      const t = LL.el('div', 'llq-term ' + cls, sumEl);
      t.dataset.part = part;
      LL.el('b', '', t, txt);
      if (dots != null) { const d = LL.el('div', 'llq-dots', t); for (let i = 0; i < dots; i++) LL.el('i', '', d); }
    }
  }
  // show the parts told so far: 'n1' (the first number), 'n2' (+ and the second), 'ask' (= ?)
  const SHOWS = { n1: ['n1'], n2: ['op', 'n2'], ask: ['eq', 'ans'] };
  function showSum(...parts) {
    if (!sumEl) return;
    const on = new Set(); parts.forEach((p) => (SHOWS[p] || []).forEach((x) => on.add(x)));
    for (const t of sumEl.children) if (on.has(t.dataset.part) || (G.question && G.question.callum)) t.classList.add('show');
  }
  function litSum(part) { if (!sumEl) return; for (const t of sumEl.children) t.classList.toggle('lit', part != null && t.dataset.part === (part === 'ask' ? 'ans' : part)); }
  function fillSum(a) { if (!sumEl) return; const t = [...sumEl.children].find((x) => x.dataset.part === 'ans'); if (t) { t.classList.add('show', 'filled'); t.firstChild.textContent = String(a); } }

  // number badges over the people in the lift while counting (DOM, placed every frame by ui.js)
  const marks = new Map();
  function mark(i, num) { const p = G.riders[i]; if (!p) return; marks.set(p, String(num)); p.hop(0.25); LL.ui.marksChanged(marks); }
  function clearMarks() { marks.clear(); LL.ui.marksChanged(marks); }
  G.marks = marks;

  let listenAt = 0;
  function listenFirst() {
    const now = performance.now(); if (now - listenAt < 700 || !card) return; listenAt = now;
    LL.sfx.tick();
    if (pipEl) { pipEl.classList.remove('hop'); void pipEl.offsetWidth; pipEl.classList.add('hop'); }
    card.classList.remove('listen'); void card.offsetWidth; card.classList.add('listen');
  }
  // The child taps the cells to count: each person not counted yet gets the next number, said aloud.
  function countTap(i) {
    if (!isFull(i)) return;
    if (tapped.includes(i)) {
      const full = cells.filter((c, j) => isFull(j)).length;
      if (tapped.length < full) return;
      clearCounting();
    }
    tapped.push(i);
    light(i, true); badge(i, tapped.length); mark(i, tapped.length);
    LL.sfx.tick();
    seq++; wake(); say(String(tapped.length));
    const q = G.question;
    if (q) litSum(q.kind === 'add' && i >= q.n ? 'n2' : 'n1');
    if (card && card.classList.contains('counting')) {
      pipTo(i);
      const all = cells.filter((c, j) => isFull(j)).length;
      if (tapped.length === all && q) { card.classList.remove('counting'); LL.later(700, () => litSum('ask')); say(q.kind === 'sub' ? 'So how many are left?' : 'So how many now?', { queue: true }).then(() => litSum(null)); }
    }
  }

  function hideQuestion(now) {
    seq++;
    G.teaching = false;
    clearMarks();
    if (card) {
      const c = card;
      card = null; pipEl = null; frame = null; cells = []; btnEls = []; sumEl = null;
      if (now) c.remove(); else { c.classList.add('out'); LL.later(350, () => c.remove()); }
      LL.ui.cardChanged(null);
      LL.emit('question:hide');
    }
  }
  G.hideQuestion = () => hideQuestion();

  async function answer(q, v, btn) {
    if (!card || G.teaching || q.done || card.classList.contains('wait')) return;
    seq++;
    if (v === q.answer) {
      q.done = true;
      card.classList.add('wait'); card.classList.remove('hint', 'counting');
      btn.classList.add('yes'); LL.sfx.right();
      LL.save.questions = (LL.save.questions | 0) + 1; learn(q);
      G.recent = (G.recent || []).concat(qKey(q)).slice(-5);
      if (!q.callum) G.kinds = (G.kinds || []).concat(q.kind).slice(-3);
      clearMarks();
      cells.forEach((c, i) => { if (isFull(i)) { c.classList.add('lit'); LL.later(160 + i * 60, () => c.classList.remove('lit')); } });
      G.riders.forEach((p, i) => LL.later(i * 70, () => p.hop(0.3)));
      showSum('n1', 'n2', 'ask'); litSum(null); fillSum(q.answer);
      const coins = flyCoins(btn, COINS_STOP);
      await Promise.all([say(`Yes! ${sumWords(q)} ${praise()}`), wait(1400), coins]);
      if (G.question !== q || !card) return;                          // (went Home meanwhile)
      hideQuestion();
      if (q.onRight) q.onRight();
    } else {
      q.tries++;
      btn.classList.remove('shake'); void btn.offsetWidth; btn.classList.add('shake');
      LL.sfx.wrong();
      if (q.callum) await teach(q, 'show');
      else if (q.tries === 1) await countTogether(q);
      else await teach(q, q.tries === 2 ? 'wrong' : 'show');
    }
  }
  G.answer = (v) => { const q = G.question; if (!q || !card) return; const b = btnEls.find((x) => +x.dataset.v === v); if (b) answer(q, v, b); };

  // First wrong try: the cells glow and Pip invites the child to tap and count them.
  async function countTogether(q) {
    const s = ++seq;
    clearCounting(); litSum(null);
    card.classList.add('hint', 'counting', 'wait');
    const first = cells.findIndex((c, i) => isFull(i));
    pipTo(first >= 0 ? first : null);
    if (pipEl) pipEl.classList.add('talk');
    await say("Let's count together! Tap each person and count.");
    if (s === seq) wake();
  }
  // The buttons work again after Pip's invitation, also when the child cuts it short by counting or asking again.
  function wake() {
    if (!card || G.teaching || G.phase !== 'question' || (G.question && G.question.done)) return;
    if (pipEl) pipEl.classList.remove('talk');
    card.classList.remove('wait');
  }

  // Coins fly from the right answer to the coin counter; they are added as they land.
  function flyCoins(fromEl, n) {
    return new Promise((resolve) => {
      let added = false;
      const add = () => { if (added) return; added = true; LL.save.coins += n; LL.saveNow(); LL.emit('coins:changed', LL.save.coins); if (G.trip) G.trip.coins += n; resolve(); };
      const safety = LL.later(1800, add);
      const target = LL.ui.coinTarget();
      const r0 = fromEl.getBoundingClientRect(), r1 = target ? target.getBoundingClientRect() : { left: 20, top: 20, width: 40, height: 40 };
      const x0 = r0.left + r0.width / 2 - 20, y0 = r0.top + r0.height / 2 - 20, x1 = r1.left + r1.width / 2 - 20, y1 = r1.top + r1.height / 2 - 20;
      for (let i = 0; i < n; i++) {
        const c = LL.ui.coinCanvas(40); c.className = 'llq-coin';
        LL.ui.root.appendChild(c);
        const mx = (x0 + x1) / 2 + (i - 1) * 40, my = Math.max(10, Math.min(y0, y1) - 60);
        if (!c.animate) { c.remove(); continue; }
        const a = c.animate([
          { transform: `translate(${x0}px, ${y0}px) scale(.4)`, opacity: 0 },
          { transform: `translate(${x0}px, ${Math.max(10, y0 - 50)}px) scale(1.15)`, opacity: 1, offset: 0.25 },
          { transform: `translate(${mx}px, ${my}px) scale(1)`, opacity: 1, offset: 0.6 },
          { transform: `translate(${x1}px, ${y1}px) scale(.8)`, opacity: 1 },
        ], { duration: 900, delay: 120 + i * 150, easing: 'ease-in', fill: 'both' });
        a.onfinish = () => { c.remove(); if (i === 0) { LL.cancelLater(safety); LL.sfx.coin(); add(); } };
      }
      if (!document.body.animate) { LL.cancelLater(safety); add(); }
    });
  }

  // ---------- the teaching scene ----------
  // Pip walks through it on the card, cell by cell (the person being counted hops in the lift with their number):
  //   adding:      "We have 3." "2 more got in. Let's count on!" 4, 5 ... "3 and 2 more make 5!"
  //   taking away: "We had 6." "2 got out. Bye bye!" "Who is left? Let's count." 1, 2, 3 ...
  // mode 'wrong': (2nd wrong try) stops one short: the last one glows with a "?" and Pip asks "So how many now?"
  // mode 'show':  (3rd wrong try and after, and every miss in Callum mode) counts all the way and says the total.
  // A tap on the card skips to the end.
  async function teach(q, mode) {
    if (!card) return;
    const s = ++seq;
    G.teaching = true;
    card.classList.add('teaching', 'wait'); card.classList.remove('counting');
    clearCounting();
    if (pipEl) pipEl.classList.add('talk');
    const ok = () => s === seq && !!card;
    const step = async (text, minMs = 0) => { if (!ok()) return false; await Promise.all([say(text), wait(minMs)]); return ok(); };
    const countCell = async (i, num, big) => {
      if (!ok()) return false;
      pipTo(i); light(i, true); badge(i, num, big); mark(i, num); LL.sfx.tick();
      await Promise.all([say(String(num)), wait(700)]);
      return ok();
    };
    const quiz = (i) => { pipTo(i); light(i, true); badge(i, '?', true); clearMarks(); };
    const n = q.n, k = q.k, a = q.answer, full = mode !== 'wrong';
    const run = async () => {
      if (q.callum) {
        if (!await step("Let's count together!")) return;
        for (let i = 0; i < a; i++) if (!await countCell(i, i + 1)) return;
        if (!await step(`${a}! Can you find ${a}?`, 300)) return;
        if (ok()) await finishTeach(q);
        return;
      }
      if (!await step("Let's count together!")) return;
      if (q.kind === 'add') {
        for (let i = 0; i < n; i++) light(i, true);
        badge(n - 1, n, true); mark(n - 1, n); pipTo(n - 1); litSum('n1');
        if (!await step(`We have ${n}.`, 700)) return;
        litSum('n2');
        if (!await step(`${k} more got in. Let's count on!`, 300)) return;
        const last = full ? a : a - 1;
        for (let i = n; i < last; i++) if (!await countCell(i, i + 1)) return;
        if (full) {
          litSum(null); fillSum(a);
          if (!await step(`${n} and ${k} more make ${a}!`, 400)) return;
          if (a > 5 && a < 10) { for (let i = 0; i < 5; i++) light(i, true); if (!await step(`A full row of 5, and ${a - 5} more!`, 300)) return; }
        } else { quiz(a - 1); litSum('ans'); }
      } else {
        for (let i = 0; i < n; i++) light(i, true);
        badge(n - 1, n, true); pipTo(n - 1); litSum('n1');
        if (!await step(`We had ${n}.`, 600)) return;
        clearCounting();
        for (let i = a; i < n; i++) cells[i].classList.add('bye');
        pipTo(a < 10 ? a : null); litSum('n2');
        if (!await step(`${k} got out. Bye bye!`, 600)) return;
        litSum('ans');
        if (a === 0) { if (full && !await step('Nobody is left!', 300)) return; }
        else {
          if (!await step("Who is left? Let's count.", 200)) return;
          const last = full ? a : a - 1;
          let from = 0;
          if (last >= 5 && a > 5) {
            for (let i = 0; i < 5; i++) light(i, true);
            badge(4, 5, true); mark(4, 5); pipTo(4);
            if (!await step(full ? `A full row of 5, and ${a - 5} more!` : 'A full row of 5!', 400)) return;
            from = 5;
          }
          for (let i = from; i < last; i++) if (!await countCell(i, i + 1)) return;
          if (!full) quiz(a - 1);
        }
        if (full) { litSum(null); fillSum(a); if (!await step(`${n} take away ${k} leaves ${a}!`, 400)) return; }
      }
      if (ok()) await finishTeach(q);
    };
    await run();
  }
  G.teach = teach;
  function endTeach(keepQuiz) {
    if (!card) return;
    G.teaching = false;
    card.classList.remove('teaching'); litSum(null);
    if (pipEl) pipEl.classList.remove('talk');
    cells.forEach((c) => c.classList.remove('bye'));
    const quizCell = keepQuiz ? cells.findIndex((c) => { const b = c.querySelector('.num'); return b && b.textContent === '?'; }) : -1;
    clearCounting();
    // (a filled-in answer from the walk-through goes back to "?", so the child still answers)
    const t = sumEl && [...sumEl.children].find((x) => x.dataset.part === 'ans'); if (t) { t.classList.remove('filled'); t.firstChild.textContent = '?'; }
    if (quizCell >= 0) { light(quizCell, true); badge(quizCell, '?', true); pipTo(quizCell); }
    else pipTo(null);
  }
  async function finishTeach(q) {
    if (!card) return;
    endTeach(true);
    card.classList.add('hint'); card.classList.remove('wait');
    await say(q.callum ? askPhrase(q) : q.kind === 'sub' ? 'So how many are left?' : 'So how many now?');
  }
  function skipTeach() {
    if (!G.teaching || !card) return;
    seq++; LL.hush();
    if (G.question && G.phase === 'question') finishTeach(G.question); else endTeach();
  }

  // ---------- goodnight helpers (main.js) ----------
  // Everyone still waiting walks home; the people in the lift get out on floor 1 (called once the lift is there).
  G.sendWaitingHome = function () {
    for (const p of G.waiting) {
      if (p.spawnT) { LL.cancelLater(p.spawnT); p.remove(); continue; }     // (not out of their door yet)
      p.walk([{ x: W.DOOR_X + 0.3, z: -0.4 }, { x: W.DOOR_X, z: -1.25 }], 2.6).then(() => p.remove());
    }
    G.waiting = [];
  };
  G.allOut = async function () { const n = G.riders.length; if (n) await alightN(n, null, 1, 350); };
})();
