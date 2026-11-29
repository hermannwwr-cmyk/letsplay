const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const HERE = path.join(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
function serve(root) {
  root = root || path.join(HERE, process.env.APP || 'app');
  return new Promise((res) => {
    const srv = http.createServer((req, rsp) => {
      let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
      const f = path.join(root, p);
      if (!f.startsWith(root)) { rsp.writeHead(403); rsp.end(); return; }
      fs.readFile(f, (err, buf) => { if (err) { rsp.writeHead(404); rsp.end('nf'); return; } rsp.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); rsp.end(buf); });
    });
    srv.listen(0, '127.0.0.1', () => res({ srv, url: `http://127.0.0.1:${srv.address().port}` }));
  });
}
const launch = () => chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
async function openBus(browser, base, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: opts.w || 1180, height: opts.h || 820 }, deviceScaleFactor: 1, hasTouch: opts.touch !== false });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|ERR_/.test(m.text())) errors.push('CONSOLE ' + m.text()); });
  await page.addInitScript((save) => {
    window.__said = [];
    try {
      const ss = window.speechSynthesis;
      if (ss) { ss.speak = (u) => { window.__said.push(u.text); setTimeout(() => { try { u.onstart && u.onstart({}); u.onend && u.onend({}); } catch (e) {} }, 30); }; ss.cancel = () => {}; }
    } catch (e) {}
    if (save && !sessionStorage.getItem('seeded')) try { sessionStorage.setItem('seeded', '1'); const c = save.cash; delete save.cash; localStorage.setItem('bus3d.save', JSON.stringify(save)); if (c != null) localStorage.setItem('bus3d.cash', JSON.stringify(c)); } catch (e) {}
  }, opts.save || null);
  await page.goto(base + '/games/bus3d/index.html' + (opts.query || ''));
  await page.waitForFunction(() => window.BB && BB.update && BB.ui && BB.ui.homeShown, null, { timeout: 120000 });
  await page.waitForTimeout(opts.settle || 1500);
  return { ctx, page, errors };
}
const tap = async (page, sel) => page.evaluate((sel) => {
  const el = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!el) throw new Error('no element ' + sel);
  const r = el.getBoundingClientRect(), o = { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
  el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new PointerEvent('pointerup', o));
  if (el.isConnected) el.dispatchEvent(new MouseEvent('click', o));
}, sel);
const SHOTS = path.join(HERE, 'shots');
module.exports = { serve, launch, openBus, tap, HERE, SHOTS };
