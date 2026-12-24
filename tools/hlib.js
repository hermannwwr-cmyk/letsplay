const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
function serve(dir, port) {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/json' };
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(dir, p);
    fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); res.end(d); });
  });
  return new Promise((r) => srv.listen(port, '127.0.0.1', () => r(srv)));
}
function speechStub([save, force]) {
  if (force) window.__force = force;
  try { if (save && !localStorage.getItem('bus3d.save')) localStorage.setItem('bus3d.save', JSON.stringify(save)); } catch (e) {}
  const sp = window.speechSynthesis; if (!sp) return;
  const Q = []; let cur = null, timer = null;
  const dur = (t) => 250 + 62 * t.length;
  const fire = (u, n) => { try { if (u[n]) u[n]({}); } catch (e) { console.error(e); } };
  const T0 = performance.now(); const ts = () => ((performance.now() - T0) / 1000).toFixed(1);
  function next() {
    if (cur || !Q.length) return;
    const u = cur = Q.shift(); console.log('SAY ' + ts() + ' ' + u.text); setTimeout(() => fire(u, 'onstart'), 5);
    timer = setTimeout(() => { if (cur !== u) return; cur = null; console.log('END ' + ts() + ' ' + u.text); fire(u, 'onend'); next(); }, dur(u.text));
  }
  sp.speak = (u) => { Q.push(u); next(); };
  sp.cancel = () => {
    const was = cur, rest = Q.splice(0); cur = null; clearTimeout(timer);
    if (was) { console.log('CUT ' + ts() + ' ' + was.text); fire(was, 'onerror'); }
    for (const u of rest) { console.log('DROP ' + ts() + ' ' + u.text); fire(u, 'onerror'); }
  };
  sp.resume = () => {}; sp.pause = () => {};
}
async function boot(opts = {}) {
  const dir = opts.dir, port = opts.port || 8791;
  const srv = await serve(dir, port);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const size = opts.size || { width: 1180, height: 820 };
  const ctx = await browser.newContext({ viewport: size, hasTouch: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [], speech = [];
  page.on('pageerror', (e) => errors.push(String(e && e.stack || e)));
  page.on('console', (m) => {
    const t = m.text();
    if (m.type() === 'error' && !/Failed to load resource|WebSocket|ERR_/.test(t)) errors.push('console: ' + t);
    if (/^(SAY|END|CUT|DROP) /.test(t)) speech.push(t);
    if (t.startsWith('LOG ')) console.log(t);
  });
  const save = Object.assign({ jobsDone: 6, questions: 14, seen: { add: true, sub: true, downstairs: true }, skill: 3.2, vehiclesOwned: ['bendy', 'double', 'single', 'taxi', 'fire', 'ambulance', 'icecream', 'tow', 'monster'], busType: opts.type || 'bendy', xmas: 'off' }, opts.save || {});
  if (!opts.noStub) await page.addInitScript(speechStub, [opts.nosave ? null : save, opts.force || null]);
  await page.goto(opts.url || `http://127.0.0.1:${port}/index.html`);
  const T = { page, browser, srv, errors, speech, close: async () => { await browser.close(); srv.close(); } };
  if (opts.raw) return T;
  await page.waitForFunction(() => window.BB && BB.bus && BB.jobs && BB.update, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  if (!opts.noPlay) {
    await clickText(page, 'Play'); await page.waitForTimeout(1500);
    await clickText(page, 'Drive!'); await page.waitForTimeout(2500);
  }
  return T;
}
async function clickText(page, text) {
  const ok = await page.evaluate((text) => {
    const els = [...document.querySelectorAll('button, .bbu-tile, [role=button], div')].filter((e) => e.textContent.trim() === text && e.offsetParent !== null);
    const e = els[els.length - 1]; if (!e) return false;
    const r = e.getBoundingClientRect(), o = { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 1, pointerType: 'touch', isPrimary: true };
    e.dispatchEvent(new PointerEvent('pointerdown', o)); e.dispatchEvent(new PointerEvent('pointerup', o)); e.dispatchEvent(new MouseEvent('click', o)); return true;
  }, text);
  if (!ok) throw new Error('no button ' + text);
}
async function jump(page) {
  await page.waitForFunction(() => BB.jobs.phase === 'drive' || BB.hands.state().on, null, { timeout: 60000, polling: 250 });
  await page.evaluate(() => {
    if (BB.jobs.phase !== 'drive') return;
    const j = BB.jobs.current, s = j.stops[j.index], bay = BB.world.bayOf(s);
    BB.bus.setPose(bay.nose.x - bay.fwd.x * 3, bay.nose.z - bay.fwd.z * 3, bay.heading);
    for (let i = 0; i < 80 && !BB.bus.atStop; i++) BB.update(0.05);
  });
}
const pump = (page, n = 20, dt = 0.05) => page.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) BB.update(dt); }, [n, dt]);
// a real-ish finger: pointer events dispatched at the element under the point (like a browser would)
const finger = (page, x, y, type, id = 11) => page.evaluate(([x, y, type, id]) => {
  const e = document.elementFromPoint(x, y); if (!e) return 'none';
  const o = { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: id, pointerType: 'touch', isPrimary: id === 11, button: 0, buttons: type === 'pointerup' ? 0 : 1 };
  (window.__cap && window.__cap[id] && type !== 'pointerdown' ? window.__cap[id] : e).dispatchEvent(new PointerEvent(type, o));
  if (type === 'pointerup') { e.dispatchEvent(new MouseEvent('click', o)); }
  return (e.className && e.className.baseVal == null ? e.className : e.tagName).toString().slice(0, 40);
}, [x, y, type, id]);
async function tap(page, x, y, id = 11) { const a = await finger(page, x, y, 'pointerdown', id); await finger(page, x, y, 'pointerup', id); return a; }
async function answer(page, wrong) {
  return page.evaluate((wrong) => {
    const q = BB.jobs.question; if (!q || BB.jobs.phase !== 'question') return 'noq';
    const c = document.querySelector('.bbq'); if (!c || c.classList.contains('wait')) return 'wait';
    const b = [...document.querySelectorAll('.bbq-btn')].find((x) => wrong ? +x.textContent !== q.answer : +x.textContent === q.answer); if (!b) return 'nobtn';
    const r = b.getBoundingClientRect(), o = { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 1, pointerType: 'touch', isPrimary: true };
    b.dispatchEvent(new PointerEvent('pointerdown', o)); b.dispatchEvent(new PointerEvent('pointerup', o)); b.dispatchEvent(new MouseEvent('click', o)); return 'ok';
  }, wrong);
}
const st = (page) => page.evaluate(() => { const r = BB.renderer.info.render; return { calls: r.calls, tris: r.triangles, phase: BB.jobs.phase, q: BB.jobs.question && { kind: BB.jobs.question.kind, n: BB.jobs.question.n, k: BB.jobs.question.k, done: !!BB.jobs.question.done }, h: BB.hands && BB.hands.state ? BB.hands.state() : null, pax: BB.bus.passengers }; });
async function waitHands(page, ms = 90000) { await page.waitForFunction(() => BB.hands && BB.hands.state().on, null, { timeout: ms, polling: 250 }); }
module.exports = { boot, clickText, jump, pump, finger, tap, answer, st, waitHands };
