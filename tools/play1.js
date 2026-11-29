// play one whole job on TYPE at W x H: tap every hands-on moment (one deliberate near miss), answer (one wrong first)
const L = require('./hlib');
const OUT = process.env.OUT, W = +process.env.W || 1180, H = +process.env.H || 820, TYPE = process.env.TYPE || 'single', TAG = TYPE + '-' + W;
(async () => {
  const T = await L.boot({ dir: process.env.DIR, port: 8796, type: TYPE, size: { width: W, height: H } });
  const { page } = T; const log = (...a) => console.log(TAG, ...a);
  await page.evaluate(() => { window.__done = 0; BB.on('job:done', () => { window.__done++; }); });
  let shots = 0, wrongOnce = false, moments = 0, questions = 0;
  const t0 = Date.now();
  try {
    for (let guard = 0; guard < 200 && Date.now() - t0 < 420000; guard++) {
      const s = await L.st(page);
      if (await page.evaluate(() => window.__done > 0)) { log('JOB DONE', 'moments', moments, 'questions', questions); await page.waitForTimeout(1200); await page.screenshot({ path: `${OUT}/play-${TAG}-done.png` }); break; }
      if (s.h && s.h.on) {
        moments++;
        if (shots < 2) { await page.screenshot({ path: `${OUT}/play-${TAG}-m${shots}.png` }); shots++; }
        log('moment', s.h.kind, s.h.count, JSON.stringify(s.q));
        for (let k = 0; k < 14; k++) {
          const h = (await L.st(page)).h; if (!h || !h.on) break;
          if (h.crank) { const c = h.crank, r = c.r * 0.7; await L.finger(page, c.x + r, c.y, 'pointerdown'); for (let a = 0.3; a <= Math.PI * 4; a += 0.3) await L.finger(page, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, 'pointermove'); await L.finger(page, c.x + r, c.y, 'pointerup'); await page.waitForTimeout(800); continue; }
          if (h.kind === 'aim') { const t = h.targets.find((x) => !x.used && x.on); if (!t) { await page.waitForTimeout(500); continue; } await L.finger(page, t.x, t.y, 'pointerdown'); await page.waitForTimeout(600); await L.finger(page, t.x, t.y, 'pointerup'); await page.waitForTimeout(400); continue; }
          const t = h.targets.find((x) => !x.used && x.on); if (!t) { await page.waitForTimeout(600); continue; }
          await L.tap(page, t.x, t.y); await page.waitForTimeout(800);
        }
        continue;
      }
      if (s.phase === 'question' && await page.evaluate(() => !!document.querySelector('.bbq') && !document.querySelector('.bbq.wait'))) {
        await page.waitForTimeout(600);
        const wrong = !wrongOnce; wrongOnce = true; questions++;
        log('answer', JSON.stringify(s.q), wrong ? 'wrong first' : 'right', await L.answer(page, wrong));
        await page.waitForTimeout(wrong ? 2500 : 1500); continue;
      }
      if (s.phase === 'drive') { await L.jump(page); await page.waitForTimeout(1200); continue; }
      await page.waitForTimeout(800);
    }
    if (!(await page.evaluate(() => window.__done > 0))) { log('NO JOB DONE', (await L.st(page)).phase); await page.screenshot({ path: `${OUT}/play-${TAG}-stuck.png` }); }
  } catch (e) { log('ERR', e.message); await page.screenshot({ path: `${OUT}/play-${TAG}-err.png` }); }
  const said = T.speech.filter((x) => x.startsWith('SAY')).map((x) => x.replace(/^SAY [\d.]+ /, ''));
  log('said last', JSON.stringify(said.slice(-6)));
  log('ERRORS', JSON.stringify(T.errors));
  await T.close();
})();
