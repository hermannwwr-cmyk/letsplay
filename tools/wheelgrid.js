// Steering grid: the critics' paths plus mirrors, on phone and iPad. Push-mode presses (starting in the middle) must
// never steer opposite to a mostly-sideways finger step. Rim presses are a real wheel and are reported apart.
const { serve, launch, openBus, tap } = require('./lib');
(async () => {
  const { srv, url } = await serve(process.env.ROOT);
  const browser = await launch();
  const { ctx, page, errors } = await openBus(browser, url, { w: 844, h: 390, save: { jobsDone: 6, questions: 14, seen: { add: true, sub: true } } });
  await tap(page, '.bbu-play'); await page.waitForTimeout(1200);
  await tap(page, '.bbd-go'); await page.waitForTimeout(3500);
  await page.waitForFunction(() => BB.jobs.current && BB.bus.target, null, { timeout: 60000 });
  const all = {};
  for (const [w, h] of [[844, 390], [1180, 820]]) {
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(800);
    all[w + 'x' + h] = await page.evaluate(() => {
      BB.ui.hideTips && BB.ui.hideTips();
      let honks = 0; const oh = BB.bus.horn; BB.bus.horn = function () { honks++; };
      const el = document.querySelector('.bbu-wheel'), rr = el.getBoundingClientRect(), cx = rr.left + rr.width / 2, cy = rr.top + rr.height / 2, R = el.offsetWidth / 2;
      const ev = (type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 21, pointerType: 'touch', isPrimary: true, clientX: cx + x * R, clientY: cy + y * R }));
      const settle = () => { for (let i = 0; i < 40; i++) BB.update(0.05); };
      const st = () => +BB.ui.input().steer.toFixed(3);
      const run = (pts) => {
        settle(); honks = 0; let side = 0, raw = 0; const out = [];
        ev('pointerdown', pts[0][0], pts[0][1]);
        let prev = st();
        for (let i = 1; i < pts.length; i++) {
          ev('pointermove', pts[i][0], pts[i][1]); BB.update(1 / 60);
          const s = st(), dx = (pts[i][0] - pts[i - 1][0]) * R, dy = (pts[i][1] - pts[i - 1][1]) * R;
          const opp = (s - prev) * dx < 0 && Math.abs(s - prev) > 0.005;
          if (opp && Math.abs(dx) > 1.5) raw++;
          if (opp && Math.abs(dx) > 1.5 && Math.abs(dx) > Math.abs(dy)) side++;
          prev = s; if (i % 2 === 0 || i === pts.length - 1) out.push(s.toFixed(2));
        }
        ev('pointerup', pts[pts.length - 1][0], pts[pts.length - 1][1]);
        return { side, raw, honk: honks, seq: out.join(' ') };
      };
      const line = (a, b, n) => { const o = []; for (let i = 0; i <= n; i++) o.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); return o; };
      const arcR = (rad, a0, a1, n) => { const o = []; for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; o.push([rad * Math.cos(a), rad * Math.sin(a)]); } return o; };
      const P = {};
      for (const y of [0.45, 0.6, 0.7, 0.75, 0.78, 0.85, 0.9]) P['low' + y + '_slideL'] = [...line([0, 0], [0, y], 6), ...line([0, y], [-0.9, y], 18).slice(1)];
      P.lowPress_downLeft_left = [...line([0, 0.5], [-0.4, 0.75], 6), ...line([-0.4, 0.75], [-1.0, 0.75], 10).slice(1)];
      P.pushR_sag_backL_bottom = [...line([0, 0], [0.8, 0.4], 8), ...line([0.8, 0.4], [0.3, 0.78], 5).slice(1), ...line([0.3, 0.78], [-0.7, 0.78], 12).slice(1)];
      P.stirCW_thenCCW = [...line([0, 0], [0.8, 0], 5), ...arcR(0.8, 0, 540, 36).slice(1), ...arcR(0.8, 540, 180, 24).slice(1)];
      P.U_shape = [...line([0, -0.3], [-0.6, 0.6], 8), ...line([-0.6, 0.6], [0.6, 0.6], 12).slice(1), ...line([0.6, 0.6], [0.6, -0.3], 8).slice(1)];
      P.diag_swipe = [...line([-0.3, -0.3], [0.8, 0.6], 10), ...line([0.8, 0.6], [-0.8, -0.6], 16).slice(1)];
      P.M_pushR_drop035_slideL = [...line([0, 0], [1.0, 0], 8), ...line([1.0, 0], [0.95, 0.35], 3).slice(1), ...line([0.95, 0.35], [-1.0, 0.35], 16).slice(1)];
      P.U_up_roundCW = [...line([0, 0], [0, -0.9], 6), ...arcR(0.9, -90, 120, 14).slice(1)];
      P.K3_pushR_rimDown_rimBackUp = [...line([0, 0], [0.95, 0], 8), ...arcR(0.95, 0, 90, 8).slice(1), ...arcR(0.95, 90, 0, 8).slice(1)];
      P.S_outBack = [...line([0, 0], [1.0, 0], 10), ...line([1.0, 0], [0, 0], 10).slice(1)];
      for (const d of [0.6, 0.65, 0.7, 0.75, 0.8, 0.9]) {
        const a = Math.asin(d) * 180 / Math.PI, x0 = Math.sqrt(1 - d * d) * 0.95;
        P['pushR_rimTo' + d + '_slideL'] = [...line([0, 0], [0.95, 0], 8), ...arcR(0.95, 0, a, 5).slice(1), ...line([x0, d * 0.95], [-0.9, d * 0.95], 16).slice(1)];
      }
      for (const d of [0.7, 0.75, 0.8, 0.9]) P['pushR_dropTo' + d + '_slideL'] = [...line([0, 0], [0.7, 0], 8), ...line([0.7, 0], [0.6, d], 4).slice(1), ...line([0.6, d], [-0.8, d], 16).slice(1)];
      // wiggles: back and forth along the bottom and the top
      for (const y of [0.8, -0.8]) P['wiggle' + y] = [...line([0, 0], [0, y], 6), ...line([0, y], [0.5, y], 6).slice(1), ...line([0.5, y], [-0.5, y], 12).slice(1), ...line([-0.5, y], [0.4, y], 10).slice(1)];
      const res = { R: +R.toFixed(1), push: {}, rim: {} };
      const variants = (name, pts) => ({ [name]: pts, [name + '~mx']: pts.map(([x, y]) => [-x, y]), [name + '~my']: pts.map(([x, y]) => [x, -y]), [name + '~mxy']: pts.map(([x, y]) => [-x, -y]) });
      let tot = 0, bad = 0;
      for (const [n, p] of Object.entries(P)) for (const [vn, vp] of Object.entries(variants(n, p))) { const r = run(vp); res.push[vn] = r; tot++; if (r.side) bad++; }
      res.pushSummary = { paths: tot, withWrongSidewaysStep: bad, rawCriticMetricPaths: Object.values(res.push).filter((r) => r.raw).length };
      // rim presses (real wheel): grab the bottom and slide left, grab the right side and go down
      res.rim.bottomSlideL = run(line([0.1, 0.85], [-0.6, 0.85], 14));
      res.rim.rightDown = run(arcR(0.85, -30, 60, 10));
      res.rim.rimToMiddleThenSlide = run([...arcR(0.85, 0, 30, 4), ...line([0.85 * Math.cos(Math.PI / 6), 0.85 * 0.5], [0, 0], 6).slice(1), ...line([0, 0], [-0.8, 0], 8).slice(1)]);
      const tapPath = (dx, dy) => { settle(); honks = 0; ev('pointerdown', 0, 0); ev('pointermove', dx / 2 / R, dy / 2 / R); ev('pointermove', dx / R, dy / R); ev('pointerup', dx / R, dy / R); return honks; };
      res.horn = ['0,0', '0,12', '0,23', '6,6', '10,0', '12,0', '14,0', '15,0', '16,0', '18,0', '10,10', '-14,6'].map((s) => { const [a, b] = s.split(',').map(Number); return s + '=' + tapPath(a, b); }).join(' ');
      const rollTap = (m) => { settle(); honks = 0; ev('pointerdown', 0, 0); ev('pointermove', m / R, 0); ev('pointermove', 2 / R, 0); ev('pointerup', 2 / R, 0); return honks; };
      res.hornRoll = [8, 12, 15, 16, 18, 20].map((m) => m + '=' + rollTap(m)).join(' ');
      // threshold: 8 px sideways stays straight, 10 px begins
      const thr = (px) => { settle(); ev('pointerdown', 0, 0); ev('pointermove', px / R, 0); BB.update(1 / 60); const s = st(); ev('pointerup', px / R, 0); return s; };
      res.threshold = [8, 9, 10, 14].map((p) => p + 'px=' + thr(p)).join(' ');
      BB.bus.horn = oh;
      return res;
    });
  }
  require('fs').writeFileSync(process.env.OUT || 'wheelgrid.json', JSON.stringify(all, null, 1));
  for (const k in all) { console.log(k, 'R', all[k].R, JSON.stringify(all[k].pushSummary)); console.log(' horn', all[k].horn, '| roll', all[k].hornRoll, '|', all[k].threshold);
    for (const [n, r] of Object.entries(all[k].push)) if (r.side) console.log('  WRONG', n, r.side, r.seq);
    for (const n of ['pushR_sag_backL_bottom', 'low0.78_slideL', 'pushR_rimTo0.8_slideL', 'K3_pushR_rimDown_rimBackUp', 'S_outBack']) console.log('  ', n, all[k].push[n].seq);
    for (const [n, r] of Object.entries(all[k].rim)) console.log('  rim', n, r.seq); }
  console.log('errors', JSON.stringify(errors));
  await ctx.close(); await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
