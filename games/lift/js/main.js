/* Little Lift: boot, renderer, resize, the main loop, and the hub-mode flow.
   The loop pauses while the page is hidden or the hub holds the game (LL.held); one error in a frame is logged and
   the next frame carries on. Hub mode (only with ?hub=1 in a frame, see /CLAUDE.md): hello, stars (trips done), the
   last-minute warning between stops, the sky easing into night in the last minute, and the goodnight once time is up
   (after the stop in progress): the lift goes down and parks, everybody waves goodbye, the lights go off,
   "Goodnight, lift!", then {hub:'sleep'} once. */
(function () {
  'use strict';
  const LL = window.LL, W = LL.world, G = LL.game, U = LL.ui;

  function fail(msg) {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;font:700 28px system-ui;color:#3a2a3c;background:#fdebc8;text-align:center;padding:20px';
    d.textContent = msg; document.body.appendChild(d);
  }
  const safe = (fn) => { try { fn(); } catch (e) { console.error(e); } };

  let renderer, scene, camera;
  function boot() {
    const canvas = document.getElementById('c');
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' }); }
    catch (e) { fail('Oops! This device cannot draw the 3D lift.'); return; }
    renderer.setClearColor(0xbfe6f7);
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(36, 1, 0.5, 400);
    LL.renderer = renderer; LL.scene = scene; LL.camera = camera;

    U.init();
    W.build(scene, camera);
    resize();
    addEventListener('resize', resize);
    addEventListener('orientationchange', () => setTimeout(resize, 200));
    document.addEventListener('visibilitychange', () => LL.setHeld('hidden', document.hidden));
    LL.setHeld('hidden', document.hidden);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    LL.update = function (dt) {
      W.update(dt);
      U.update(dt);
      if (LL.net) LL.net.update(dt);
      if (LL.HUB) hubUpdate(dt);
    };
    LL.render = () => renderer.render(scene, camera);

    U.showHome();
    W.snapCamera();
    const fresh = !LL.callum && W.BUILDINGS.some((b) => b.trips && LL.buildingOpen(b) && b !== W.building && !LL.save.seen['b:' + b.id]);
    const welcome = LL.callum ? 'Little Lift! Tap Play!' : fresh ? 'Welcome to Little Lift! Look, new buildings! Tap Play!' : 'Welcome to Little Lift! Tap Play!';
    LL.say(welcome);
    let again = false;                 // iOS blocks speech before the first tap: say it after, once, if it was never heard
    LL.on('audio:unlocked', () => LL.later(0, () => {
      if (again || !U.homeShown() || LL.heard(welcome) || LL.pending(welcome)) return;
      again = true; LL.say(welcome, { queue: true });
    }));
    LL.on('audio:unlocked', () => { if (LL.music.on) { LL.music.stop(); LL.music.start(); } });

    let last = performance.now();
    function frame(now) {
      requestAnimationFrame(frame);
      const raw = now - last;
      if (LL.held) { last = now; return; }
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      adaptQuality(raw);
      try { LL.update(dt); } catch (e) { console.error(e); }
      try { LL.render(); } catch (e) { console.error(e); }
    }
    requestAnimationFrame(frame);
    if (LL.HUB) hubSetup();
    if (LL.net) safe(() => LL.net.init());                  // playing together (net.js)
    // the hub takes the frame away: give the graphics memory back at once (older iPads keep it for a while otherwise)
    if (LL.HUB) addEventListener('pagehide', (e) => { if (e.persisted) return; try { renderer.dispose(); renderer.forceContextLoss(); } catch (err) { /* going anyway */ } });
  }

  // Smooth on older iPads (the same as Little Bus Captain): when frames keep coming slowly the game draws at a slightly
  // lower resolution, and steps back up after a long smooth spell, twice at most so it never see-saws.
  const DPR_STEPS = [2, 1.6, 1.3, 1];
  let dprStep = 0, slowT = 0, fastT = 0, ema = 16.7, ups = 0, warm = 4;
  const deviceDpr = () => Math.min(window.devicePixelRatio || 1, 2);
  function adaptQuality(ms) {
    if (ms < 0 || ms > 1000) { fastT = 0; return; }          // (held, hidden, or a long one-off pause)
    if (warm > 0) { warm -= ms / 1000; return; }             // (the first seconds: shaders compiling)
    ema += (Math.min(ms, 100) - ema) * 0.06;
    const s = ms / 1000;
    slowT = ema > 25 ? slowT + s : Math.max(0, slowT - s);
    fastT = ema < 14 ? fastT + s : 0;
    const lower = DPR_STEPS.findIndex((v, i) => i > dprStep && v < deviceDpr());
    if (slowT > 3 && lower > 0) { dprStep = lower; changed(); }
    else if (fastT > 25 && dprStep > 0 && ups < 2) { dprStep--; ups++; changed(); }
    function changed() { slowT = fastT = 0; ema = 16.7; warm = 1; setDpr(); }
  }

  function setDpr() { const dpr = Math.min(deviceDpr(), DPR_STEPS[dprStep]); if (renderer.getPixelRatio() !== dpr) renderer.setPixelRatio(dpr); }
  function resize() {
    const w = innerWidth, h = innerHeight, aspect = w / Math.max(1, h);
    setDpr();
    renderer.setSize(w, h);
    camera.aspect = aspect;
    camera.fov = aspect < 1 ? 46 : 36;
    camera.updateProjectionMatrix();
    // in the hub's frame env(safe-area-inset-*) is 0: keep clear of a phone's notch ourselves
    const phoneSide = aspect > 1.9 && h <= 500, phoneUp = aspect < 0.56 && w <= 500;
    document.documentElement.style.setProperty('--padx', LL.HUB && phoneSide ? '44px' : '0px');
    document.documentElement.style.setProperty('--pady', LL.HUB && phoneUp ? '40px' : '0px');
    U.layout();
  }

  // ---------- hub mode flow ----------
  const H = LL.hub;
  let warned = false, warnPending = false;
  function hubSetup() {
    LL.on('hub:time', () => {
      // the sky eases into night over the last minute and stays (the bedtime picture)
      if (!LL.bedtime) W.setNightHold(H.limit > 0 && H.left != null && H.left <= 60 ? Math.min(1, (60 - H.left) / 50) : null);
      if (!(H.limit > 0 && H.left != null) || H.left > 60) { warned = false; warnPending = false; }
      else if (H.left > 0 && !warned) { warned = true; warnPending = true; }
    });
    LL.on('trip:done', (d) => H.post({ hub: 'stars', count: d.trips | 0 }));
    // everything is set up: say hello, and how many trips we've done (the stars on the launcher)
    H.post({ hub: 'hello', game: 'lift' });
    if (LL.save.trips > 0) H.post({ hub: 'stars', count: LL.save.trips | 0 });
  }
  function hubUpdate() {
    if (LL.bedtime || H.paused) return;
    const busy = G.busy();
    // the last-minute warning waits for a calm moment between stops, never over a question or the counting
    if (warnPending && !H.timeUp() && !busy && U.playing()) {
      warnPending = false;
      LL.say('The lift is getting sleepy. Nearly time for bed!', { queue: true });
    }
    if (!H.timeUp()) return;
    // time is up: finish the stop in progress (and the trip-done banner), then goodnight; never mid-question
    if (!busy) goodnight();
  }
  // Goodnight: the lift goes down to floor 1 and parks, the people in it wave goodbye and walk out, its lights go
  // off under a night sky, "Goodnight, lift!", a little snore, then we tell the hub (which shows everyone asleep).
  async function goodnight() {
    if (LL.bedtime) return;
    LL.bedtime = true;
    safe(() => G.sendWaitingHome());
    safe(() => G.stop(true));             // the people in the lift stay for the ride down
    safe(() => U.hideAll());
    LL.music.stop();
    W.view = 'play';
    W.setNightHold(1);
    LL.say('Time for bed, little lift!', { queue: true });
    for (let i = 0; i < 80 && W.car.moving; i++) await LL.wait(100);
    if (W.doorsOpen()) await W.doors(false);
    if (W.car.floor !== 1) await W.moveTo(1);
    LL.sfx.bell();
    await LL.wait(400);
    await W.doors(true);
    if (G.riders.length) {
      LL.say('Bye bye! Thank you, lift!', { queue: true });
      await Promise.race([G.allOut(), LL.wait(15000)]);
    }
    await W.doors(false);
    W.carLight(false);           // (also hides the sky's moon: the overlay brings its own)
    W.view = 'home';
    U.night(true);
    LL.sfx.lullaby();
    await LL.wait(1600);
    await LL.say('Goodnight, lift!');
    LL.sfx.snore();
    await LL.wait(2600);
    H.sleep();
  }
  LL.goodnight = goodnight;

  if (typeof THREE === 'undefined') fail('Oops! The 3D bits did not load.');
  else boot();
})();
