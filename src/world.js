(function (PW) {
  const S = 90, N = 5, R = 10, LANE = 3.5, HALF = 7.5;
  const W = PW.World = { S, N, R, LANE, HALF };
  W.nodePos = n => ({ x: n[0] * S, z: n[1] * S });
  W.inGrid = (i, j) => i >= 0 && j >= 0 && i < N && j < N;
  W.neighbors = n => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(d => [n[0] + d[0], n[1] + d[1]]).filter(p => W.inGrid(p[0], p[1]));
  W.same = (a, b) => a[0] === b[0] && a[1] === b[1];
  W.dir = (a, b) => ({ x: Math.sign(b[0] - a[0]), z: Math.sign(b[1] - a[1]) });
  W.left = d => ({ x: d.z, z: -d.x });
  W.axisOf = d => Math.abs(d.x) > Math.abs(d.z) ? 'x' : 'z';
  // Left-hand traffic: positive offset is toward the left kerb.
  W.lanePoint = (a, b, s, off) => {
    const d = W.dir(a, b), l = W.left(d), p = W.nodePos(a);
    return { x: p.x + d.x * s + l.x * off, z: p.z + d.z * s + l.z * off };
  };
  W.turnCurve = (a, b, c, off) => {
    const p0 = W.lanePoint(a, b, S - R, off), p2 = W.lanePoint(b, c, R, off);
    const d1 = W.dir(a, b), d2 = W.dir(b, c);
    let p1;
    if (d1.x * d2.x + d1.z * d2.z !== 0) p1 = { x: (p0.x + p2.x) / 2, z: (p0.z + p2.z) / 2 };
    else p1 = d1.x !== 0 ? { x: p2.x, z: p0.z } : { x: p0.x, z: p2.z };
    const at = t => ({ x: (1 - t) * (1 - t) * p0.x + 2 * (1 - t) * t * p1.x + t * t * p2.x, z: (1 - t) * (1 - t) * p0.z + 2 * (1 - t) * t * p1.z + t * t * p2.z });
    let len = 0, prev = p0;
    for (let i = 1; i <= 8; i++) { const q = at(i / 8); len += PW.dist(prev, q); prev = q; }
    return { at, len: Math.max(len, 1) };
  };
  W.turnKind = (a, b, c) => {
    const d1 = W.dir(a, b), d2 = W.dir(b, c), l = W.left(d1);
    const k = d2.x * l.x + d2.z * l.z;
    return k > 0 ? 'left' : k < 0 ? 'right' : (d1.x * d2.x + d1.z * d2.z > 0 ? 'straight' : 'uturn');
  };
  W.route = (from, to) => {
    const key = n => n[0] + ',' + n[1], prev = { [key(from)]: null }, q = [from];
    while (q.length) {
      const n = q.shift();
      if (W.same(n, to)) { const out = []; let c = n; while (c) { out.unshift(c); c = prev[key(c)]; } return out; }
      for (const m of W.neighbors(n)) if (!(key(m) in prev)) { prev[key(m)] = n; q.push(m); }
    }
    return [from];
  };
  // Dense polyline along a node route, used by escort vehicles and guidance.
  W.polyline = (route, off) => {
    const pts = [];
    for (let i = 0; i < route.length - 1; i++) {
      const a = route[i], b = route[i + 1];
      const s0 = i === 0 ? R : R, s1 = S - R;
      for (let s = s0; s < s1; s += 3) pts.push(W.lanePoint(a, b, s, off));
      if (i < route.length - 2) { const c = W.turnCurve(a, b, route[i + 2], off); for (let k = 0; k < 8; k++) pts.push(c.at(k / 8)); }
      else for (let s = s1; s <= S - 4; s += 3) pts.push(W.lanePoint(a, b, s, off));
    }
    let acc = 0; pts[0].s = 0;
    for (let i = 1; i < pts.length; i++) { acc += PW.dist(pts[i - 1], pts[i]); pts[i].s = acc; }
    return { pts, len: acc };
  };
  W.sample = (line, s) => {
    const p = line.pts;
    let i = 1; while (i < p.length - 1 && p[i].s < s) i++;
    const a = p[i - 1], b = p[i], t = PW.clamp((s - a.s) / Math.max(b.s - a.s, 1e-6), 0, 1);
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, h: Math.atan2(b.x - a.x, b.z - a.z) };
  };
  W.isSignalNode = n => n[0] > 0 && n[0] < N - 1 && n[1] > 0 && n[1] < N - 1;
  // Timed lights. Returns 'go' | 'caution' | 'stop'.
  W.timedSignal = (n, axis, t) => {
    const c = (t + (n[0] * 7 + n[1] * 11)) % 30;
    const base = axis === 'z' ? c : (c + 15) % 30;
    return base < 12 ? 'go' : base < 15 ? 'caution' : 'stop';
  };
})(globalThis.PW = globalThis.PW || {});
