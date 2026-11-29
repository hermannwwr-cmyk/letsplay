// drive stop-to-stop legs with the lane helper only (Go held), sim time, bumps, max distance off the ribbon
const L = require('./hlib');
(async () => {
  const T = await L.boot({ dir: process.env.DIR, port: 8797, type: process.env.TYPE || 'single', size: { width: 1180, height: 820 } });
  const { page } = T;
  const r = await page.evaluate(async () => {
    const W = BB.world, B = BB.bus;
    try { BB.jobs.stop && BB.jobs.stop(); } catch (e) {}
    BB.jobs.current = null;
    let bumps = 0; BB.on('bus:bump', () => bumps++);
    const stops = W.stops.filter((s) => s.id !== 'depot');
    const out = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < 16; n++) {
      const a = stops[Math.floor(rnd() * stops.length)];
      const cands = stops.filter((s) => s !== a && W.stopDistance(a, s) > 25 && W.stopDistance(a, s) < 55);
      if (!cands.length) continue;
      const b = cands[Math.floor(rnd() * cands.length)];
      const bay = W.bayOf(a); B.setPose(bay.nose.x - bay.fwd.x * 3, bay.nose.z - bay.fwd.z * 3, bay.heading);
      B.speed = 0; B.assist = true; let arrived = false; B.stopAt(b, () => { arrived = true; });
      B.input = { analog: true, throttle: 1, steer: 0 };
      const b0 = bumps; let t = 0, maxOff = 0, vmax = 0;
      while (!arrived && !B.atStop && t < 120) {
        BB.update(1 / 30); t += 1 / 30;
        vmax = Math.max(vmax, B.speed);
        const rt = B.route; if (rt && rt.length > 1) {
          const p = B.pos; let best = 1e9;
          for (let i = 0; i + 1 < rt.length; i++) { const ax = rt[i].x, az = rt[i].z, bx = rt[i + 1].x, bz = rt[i + 1].z, dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1; let u = ((p.x - ax) * dx + (p.z - az) * dz) / l; u = Math.max(0, Math.min(1, u)); const ex = ax + dx * u - p.x, ez = az + dz * u - p.z; best = Math.min(best, ex * ex + ez * ez); }
          if (t > 1.5) maxOff = Math.max(maxOff, Math.sqrt(best));
        }
      }
      B.input = { analog: true, throttle: 0, steer: 0 };
      out.push({ d: Math.round(W.stopDistance(a, b)), t: +t.toFixed(1), ok: arrived || !!B.atStop, bumps: bumps - b0, off: +maxOff.toFixed(1), v: +vmax.toFixed(1) });
      B.stopAt(null); for (let i = 0; i < 10; i++) BB.update(1 / 30);
    }
    return out;
  });
  const tt = r.reduce((s, x) => s + x.t, 0), bb = r.reduce((s, x) => s + x.bumps, 0), fail = r.filter((x) => !x.ok).length, off = Math.max(...r.map((x) => x.off));
  console.log(process.env.TAG, 'legs', r.length, 'totalT', tt.toFixed(1), 'avgT', (tt / r.length).toFixed(1), 'bumps', bb, 'fail', fail, 'maxOff', off);
  console.log(JSON.stringify(r));
  console.log('ERR', JSON.stringify(T.errors.slice(0, 3)));
  await T.close();
})();
