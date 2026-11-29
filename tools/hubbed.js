// hub mode bedtime: ~40 s left, play the bus job as a child would (moments tapped, questions answered) until the
// goodnight and the hub's sleep scene. No page errors allowed.
const { serve, launch } = require('./lib');
const OUT = process.env.OUT, LEFT = +process.env.LEFT || 40, W = +process.env.W || 1180, H = +process.env.H || 820;
(async () => {
  const { srv, url } = await serve(process.env.ROOT);
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  const watch = (p) => { p.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|ERR_|Failed to load/.test(m.text())) errors.push('CONSOLE ' + m.text()); }); };
  watch(page);
  await ctx.addInitScript((left) => {
    window.__said = [];
    try { const ss = window.speechSynthesis; if (ss) { ss.speak = (u) => { window.__said.push(u.text); setTimeout(() => { try { u.onstart && u.onstart({}); u.onend && u.onend({}); } catch (e) {} }, 250 + 40 * u.text.length); }; ss.cancel = () => {}; } } catch (e) {}
    if (window.top === window) {
      window.__msgs = [];
      addEventListener('message', (e) => { if (e.data && typeof e.data.hub === 'string' && e.data.hub !== 'time') window.__msgs.push(e.data.hub + (e.data.count != null ? ':' + e.data.count : '')); });
      const d = new Date(), day = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
      if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('hub-limit', '15'); localStorage.setItem('hub-play', JSON.stringify({ day, used: 900 - left, extra: 0 })); localStorage.setItem('hub-version', '99'); }
    } else if (!sessionStorage.getItem('seededBus')) { sessionStorage.setItem('seededBus', '1'); localStorage.setItem('bus3d.save', JSON.stringify({ jobsDone: 4, questions: 14, seen: { add: true, sub: true }, busType: 'single' })); localStorage.setItem('bus3d.cash', '23'); }
  }, LEFT);
  await page.goto(url + '/index.html');
  await page.waitForFunction(() => window.__hub && __hub.state().screen === 'launcher', null, { timeout: 30000 });
  await page.waitForTimeout(800);
  console.log('open ->', await page.evaluate(() => __hub.open('bus')));
  await page.waitForFunction(() => __hub.state().hello, null, { timeout: 60000 });
  const frame = page.frames().find((f) => /bus3d/.test(f.url()));
  await frame.waitForFunction(() => window.BB && BB.update && BB.ui.homeShown(), null, { timeout: 60000 });
  await page.waitForTimeout(2000);
  const ftap = (sel) => frame.evaluate((sel) => { const el = document.querySelector(sel); const o = { bubbles: true, cancelable: true, pointerId: 7 }; el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new PointerEvent('pointerup', o)); el.dispatchEvent(new MouseEvent('click', o)); }, sel);
  const fx = (x, y, type) => frame.evaluate(([x, y, type]) => { const e = document.elementFromPoint(x, y); if (!e) return; const o = { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 11, pointerType: 'touch', isPrimary: true, buttons: type === 'pointerup' ? 0 : 1 }; e.dispatchEvent(new PointerEvent(type, o)); }, [x, y, type]);
  await ftap('.bbu-play'); await page.waitForTimeout(800);
  await ftap('.bbd-go'); await page.waitForTimeout(2500);
  await frame.waitForFunction(() => BB.jobs.current && BB.bus.target, null, { timeout: 30000 });
  const t0 = Date.now(); let shot = 0, phases = [];
  for (let k = 0; k < 400 && Date.now() - t0 < 540000; k++) {
    if (await page.evaluate(() => window.__msgs.includes('sleep'))) break;
    const s = await frame.evaluate(() => ({ ph: BB.jobs.phase, bed: !!BB.bedtime, h: BB.hands && BB.hands.state(), q: !!document.querySelector('.bbq') && !document.querySelector('.bbq.wait'), left: null, banner: !!document.querySelector('.bbj'), night: !!document.querySelector('.bbu-night') })).catch(() => null);
    if (!s) break;
    const left = await page.evaluate(() => __hub.playTime.left());
    const tag = s.ph + (s.bed ? '/bed' : '') + (s.banner ? '/banner' : '') + (s.night ? '/night' : '');
    if (phases[phases.length - 1] !== tag) { phases.push(tag); console.log('t', ((Date.now() - t0) / 1000).toFixed(0), 'left', left, tag); if (s.banner && s.night) console.log('  !! banner under the night');  console.log('  said', JSON.stringify(await frame.evaluate(() => window.__said.slice(-3)).catch(() => []))); }
    if (s.bed) { if (shot < 2) { await page.waitForTimeout(1500); await page.screenshot({ path: `${OUT}/hub-goodnight-${shot}.png` }); shot++; } await frame.evaluate(() => { for (let i = 0; i < 20; i++) BB.update(0.1); }).catch(() => {}); await page.waitForTimeout(400); continue; }
    if (s.h && s.h.on) {
      const t = s.h.targets.find((x) => !x.used && x.on);
      if (t) { await fx(t.x, t.y, 'pointerdown'); await fx(t.x, t.y, 'pointerup'); }
      await page.waitForTimeout(700); continue;
    }
    if (s.ph === 'question' && s.q) {
      await frame.evaluate(() => { const q = BB.jobs.question; const b = [...document.querySelectorAll('.bbq-btn')].find((x) => +x.textContent === q.answer); if (!b) return; const r = b.getBoundingClientRect(), o = { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 1, pointerType: 'touch', isPrimary: true }; b.dispatchEvent(new PointerEvent('pointerdown', o)); b.dispatchEvent(new PointerEvent('pointerup', o)); b.dispatchEvent(new MouseEvent('click', o)); });
      await page.waitForTimeout(1500); continue;
    }
    if (s.ph === 'drive') {
      await frame.evaluate(() => { const j = BB.jobs.current; if (!j) return; const st = j.stops[j.index], bay = BB.world.bayOf(st); BB.bus.setPose(bay.nose.x - bay.fwd.x * 3, bay.nose.z - bay.fwd.z * 3, bay.heading); for (let i = 0; i < 80 && !BB.bus.atStop; i++) BB.update(0.05); });
    }
    // (headless runs game time slowly once time is up: help the goodnight's grace along)
    if (left <= 0) await frame.evaluate(() => { for (let i = 0; i < 10; i++) BB.update(0.1); }).catch(() => {});
    await page.waitForTimeout(600);
  }
  const slept = await page.evaluate(() => window.__msgs.includes('sleep'));
  console.log(slept ? 'SLEEP posted' : 'NO SLEEP MESSAGE');
  await page.waitForFunction(() => __hub.state().screen === 'sleep', null, { timeout: 30000 }).catch(() => console.log('hub not on sleep'));
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${OUT}/hub-sleep-scene.png` });
  console.log('hub state', JSON.stringify(await page.evaluate(() => __hub.state())));
  console.log('said (game, last)', JSON.stringify(await frame.evaluate(() => window.__said.slice(-10)).catch(() => 'frame gone')));
  console.log('msgs', JSON.stringify(await page.evaluate(() => window.__msgs)));
  console.log('errors', JSON.stringify(errors));
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
