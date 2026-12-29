(function (PW) {
  const W = PW.World, { S, R, LANE } = W;
  const YIELD_OFF = 6.2, PASS_OFF = 1.0;
  let uid = 0;
  const CIVIL = [
    { kind: 'sedan', len: 4.4, wid: 1.8, colors: [0xb23a3a, 0x3a6db2, 0xdddddd, 0x555a60, 0x2f7d5b] },
    { kind: 'mpv', len: 4.4, wid: 1.8, colors: [0x8d8f94, 0xf5f5f5, 0x222428] },
    { kind: 'angkot', len: 4.0, wid: 1.8, colors: [0x2aa84a, 0x1d8fd1, 0xe0a100] },
    { kind: 'moto', len: 2.0, wid: 0.8, colors: [0x18a558, 0x222222, 0xcc3333] }
  ];
  PW.makeAI = function (rng, o) {
    const type = o.type || rng.pick(CIVIL);
    const v = {
      id: ++uid, ai: true, kind: type.kind, len: type.len, wid: type.wid, color: o.color != null ? o.color : rng.pick(type.colors),
      from: o.from, to: o.to, next: null, mode: 'road', s: o.s != null ? o.s : R, curve: null,
      off: LANE, speed: 0, cruise: o.cruise || 7 + rng() * 4, cls: o.cls || 'civil', siren: !!o.siren,
      route: o.route ? o.route.slice() : null, yieldT: 0, waitT: 0, stuckT: 0, ghostT: 0, reason: null,
      stubborn: rng() < 0.15, x: 0, z: 0, h: 0, done: false
    };
    v.next = pickNext(rng, v);
    place(v);
    return v;
  };
  function pickNext(rng, v) {
    if (v.route) { const i = v.route.findIndex((n, k) => W.same(n, v.to) && k > 0 && W.same(v.route[k - 1], v.from)); return i >= 0 ? v.route[i + 1] || null : null; }
    const opts = W.neighbors(v.to).filter(n => !W.same(n, v.from));
    return rng.pick(opts.length ? opts : [v.from]);
  }
  function place(v) {
    let p, q;
    if (v.mode === 'road') { p = W.lanePoint(v.from, v.to, v.s, v.off); q = W.lanePoint(v.from, v.to, v.s + 1, v.off); }
    else {
      const t = PW.clamp(v.s / v.curve.len, 0, 1);
      p = v.curve.at(t); q = v.curve.at(Math.min(1, t + 0.05));
      if (t >= 0.95) q = W.lanePoint(v.to, v.next, R + 1, v.off);
    }
    v.x = p.x; v.z = p.z; v.h = Math.atan2(q.x - p.x, q.z - p.z);
  }
  PW.placeAI = place;
  const fwd = h => ({ x: Math.sin(h), z: Math.cos(h) });
  // Is siren source `src` something vehicle v must make way for?
  PW.yieldCheck = function (v, src, range) {
    if (src.id === v.id || src.rank >= PW.PRIORITY[v.cls]) return null;
    const f = fwd(v.h), g = fwd(src.h), rx = src.x - v.x, rz = src.z - v.z;
    const along = rx * f.x + rz * f.z, side = rx * f.z - rz * f.x, same = f.x * g.x + f.z * g.z;
    if (same > 0.7 && along < 6 && along > -range && Math.abs(side) < 10) return 'behind';
    if (Math.abs(same) < 0.4 && v.mode === 'road') {
      const node = W.nodePos(v.to), toStop = S - R - v.s;
      if (toStop > -1 && toStop < 30 && PW.dist(src, node) < range && (node.x - src.x) * g.x + (node.z - src.z) * g.z > -8) return 'cross';
    }
    return null;
  };
  PW.stepAI = function (g, v, dt) {
    const emergency = v.cls !== 'civil';
    let want = v.cruise, offWant = LANE, reason = null;
    if (emergency) offWant = PASS_OFF;
    // 1. make way for higher priority
    let way = null;
    for (const src of g.sources) {
      const range = g.loudT > 0 && src.player ? 65 : 45;
      const c = PW.yieldCheck(v, src, range);
      if (!c) continue;
      if (v.stubborn && g.loudT <= 0 && src.cls === 'convoy') continue;
      if (g.rudeT > 0 && src.player && v.stubborn) continue;
      way = c; v.yieldT = 2.5; v.yieldFor = src.cls; v.yieldKind = c; break;
    }
    if (v.yieldT > 0) {
      v.yieldT -= dt;
      if (v.yieldKind === 'behind') { offWant = emergency ? 5 : YIELD_OFF; want = Math.min(want, 2.5); }
      else { const d = S - R - v.s; if (v.mode === 'road' && d > -1) want = Math.min(want, Math.sqrt(10 * Math.max(0, d - 0.5))); }
      reason = 'yield';
    }
    // 2. officer / lights
    if (v.mode === 'road') {
      const d = S - R - v.s;
      if (d > -0.3 && d < 35) {
        const move = v.next ? W.turnKind(v.from, v.to, v.next) : 'straight';
        const st = g.signalFor(v.to, W.axisOf(W.dir(v.from, v.to)), move);
        if (emergency) { if (st !== 'go') want = Math.min(want, 7); }
        else if (st === 'stop' || (st === 'caution' && d > v.speed * v.speed / 14)) {
          const lim = Math.sqrt(10 * Math.max(0, d - 0.4));
          if (lim < want) { want = lim; reason = 'signal'; }
        }
      }
    }
    // 3. obstacles ahead
    if (v.ghostT > 0) v.ghostT -= dt;
    else {
      const f = fwd(v.h);
      for (const o of g.obstacles) {
        if (o === v || (o.id && o.id === v.id)) continue;
        const rx = o.x - v.x, rz = o.z - v.z;
        const along = rx * f.x + rz * f.z;
        if (along <= 0 || along > 24) continue;
        const side = Math.abs(rx * f.z - rz * f.x);
        if (side > (v.wid + o.wid) / 2 + 0.15) continue;
        const of = fwd(o.h);
        if (of.x * f.x + of.z * f.z < -0.5) continue;
        const gap = along - (v.len + o.len) / 2;
        const lim = Math.sqrt(10 * Math.max(0, gap - 1.5));
        if (lim < want) { want = lim; reason = reason === 'yield' ? 'yield' : 'blocked'; }
      }
    }
    v.reason = reason;
    const a = want > v.speed ? 3.5 : -9;
    v.speed = a > 0 ? Math.min(want, v.speed + a * dt) : Math.max(want, v.speed + a * dt);
    if (v.speed < 0.3) { v.waitT += dt; if (reason === 'blocked') v.stuckT += dt; } else { v.waitT = 0; v.stuckT = 0; }
    if (v.stuckT > 6) { v.ghostT = 2; v.stuckT = 0; }
    const rate = 3.5 * dt;
    v.off += PW.clamp(offWant - v.off, -rate, rate);
    v.s += v.speed * dt;
    if (v.mode === 'road' && v.s >= S - R) {
      if (!v.next) { if (v.s >= S - 4) v.done = true; }
      else { const over = v.s - (S - R); v.curve = W.turnCurve(v.from, v.to, v.next, v.off); v.mode = 'turn'; v.s = over; }
    } else if (v.mode === 'turn' && v.s >= v.curve.len) {
      const over = v.s - v.curve.len;
      v.from = v.to; v.to = v.next; v.mode = 'road'; v.s = R + over; v.next = pickNext(g.rng, v);
    }
    place(v);
  };
})(globalThis.PW = globalThis.PW || {});
