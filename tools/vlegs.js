const L = require('./hlib');
(async () => {
  const T = await L.boot({ dir: process.env.DIR, port: 8800, type: 'taxi' });
  const r = await T.page.evaluate(async () => {
    const W = BB.world, B = BB.bus, J = BB.jobs, list = W.sceneSpots.filter((s) => s.pos && s.edge != null);
    try { B.setType('taxi'); } catch (e) {}
    const ds = [], ts = []; let from = list[3];
    for (let n = 0; n < 40; n++) { const to = J.legTo(from, list, [from]); const d = W.stopDistance(from, to); if (isFinite(d)) ds.push(Math.round(d)); from = to; }
    // drive 8 of them
    from = list[3];
    for (let n = 0; n < 8; n++) {
      const to = J.legTo(from, list, [from]); const bay = W.bayOf(from);
      B.setPose(bay.nose.x - bay.fwd.x * 3, bay.nose.z - bay.fwd.z * 3, bay.heading); B.speed = 0; B.assist = true;
      let arr = false; B.stopAt(to, () => { arr = true; }); B.input = { analog: true, throttle: 1, steer: 0 };
      let t = 0; while (!arr && !B.atStop && t < 120) { BB.update(1 / 30); t += 1 / 30; }
      B.input = { analog: true, throttle: 0, steer: 0 }; ts.push(+t.toFixed(1)); B.stopAt(null); for (let i = 0; i < 10; i++) BB.update(1 / 30); from = to;
    }
    const s = ds.slice().sort((a, b) => a - b);
    return { spots: list.length, median: s[s.length >> 1], avg: Math.round(ds.reduce((a, b) => a + b, 0) / ds.length), min: s[0], max: s[s.length - 1], drive: ts, driveAvg: +(ts.reduce((a, b) => a + b, 0) / ts.length).toFixed(1) };
  });
  console.log(process.env.TAG, JSON.stringify(r)); await T.close();
})();
