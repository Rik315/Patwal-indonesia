(function (PW) {
  const W = PW.World;
  PW.makeOfficer = function (node, i) {
    const p = W.nodePos(node);
    return { id: 'off' + i, node, cx: p.x, cz: p.z, x: p.x, z: p.z, h: Math.PI / 2, state: 'z', t: 0, cycle: 0, pose: 'go', whistleT: 0, override: null, assistT: 0, wid: 0.7, len: 0.7 };
  };
  PW.officerAllows = function (o, axis, move) {
    if (o.state === 'allstop') return 'stop';
    if (o.state.startsWith('turn_')) return o.state === 'turn_' + axis && move !== 'straight' ? 'go' : 'stop';
    return o.state === axis ? 'go' : 'stop';
  };
  function set(g, o, state) {
    if (o.state === state) return;
    o.state = state; o.t = 0; o.whistleT = 0.9;
    g.bus.emit('sound', { name: 'whistle', x: o.x, z: o.z });
    g.bus.emit('officer', { officer: o, state });
  }
  function queue(g, o, axis) {
    return g.ai.filter(v => v.mode === 'road' && W.same(v.to, o.node) && W.axisOf(W.dir(v.from, v.to)) === axis && v.speed < 2).length;
  }
  // Highest priority siren source approaching this junction.
  PW.approaching = function (g, o) {
    let best = null;
    for (const s of g.sources) {
      const dx = o.cx - s.x, dz = o.cz - s.z, d = Math.hypot(dx, dz);
      if (d > (o.assistT > 0 && s.cls === 'convoy' ? 130 : 75)) continue;
      const toward = dx * Math.sin(s.h) + dz * Math.cos(s.h);
      if (toward < -6) continue;
      if (Math.abs(Math.sin(s.h) * dz - Math.cos(s.h) * dx) > 14) continue;
      if (!best || s.rank < best.s.rank || (s.rank === best.s.rank && d < best.d)) best = { s, d };
    }
    return best && best.s;
  };
  PW.stepOfficer = function (g, o, dt) {
    o.t += dt;
    if (o.whistleT > 0) o.whistleT -= dt;
    if (o.assistT > 0) o.assistT -= dt;
    const em = PW.approaching(g, o);
    if (em) {
      const axis = Math.abs(Math.sin(em.h)) > 0.7 ? 'x' : 'z';
      if (!o.override || o.override.cls !== em.cls) g.bus.emit('officer', { officer: o, state: 'priority', cls: em.cls, src: em });
      o.override = { cls: em.cls, rank: em.rank, axis, hold: 2 };
      set(g, o, axis);
    } else if (o.override) {
      o.override.hold -= dt;
      if (o.override.hold <= 0) { o.override = null; set(g, o, 'allstop'); }
    } else if (o.state === 'allstop') {
      if (o.t > 2.5) {
        o.cycle++;
        set(g, o, ['z', 'x', 'z', 'turn_x', 'x', 'z', 'x', 'turn_z'][o.cycle % 8]);
      }
    } else {
      const turning = o.state.startsWith('turn_');
      let dur = turning ? 5 : 10;
      if (!turning && queue(g, o, o.state === 'x' ? 'z' : 'x') < 2) dur = 14;
      if (o.t > dur) set(g, o, 'allstop');
    }
    // reposition toward the side of the traffic being released
    const tx = o.cx + (o.state.endsWith('x') ? 0 : 1.1), tz = o.cz + (o.state.endsWith('x') ? 1.1 : 0);
    const d = Math.hypot(tx - o.x, tz - o.z);
    let walking = false;
    if (d > 0.08) { const st = Math.min(d, 1.3 * dt); o.x += (tx - o.x) / d * st; o.z += (tz - o.z) / d * st; walking = d > 0.3; }
    o.h = o.state.endsWith('x') ? 0 : Math.PI / 2;
    const busy = g.ai.some(v => Math.hypot(v.x - o.cx, v.z - o.cz) < 45) || !!em;
    o.pose = o.whistleT > 0 ? 'whistle' : walking ? 'walk' : !busy ? 'idle' : o.state === 'allstop' ? 'stop' : o.state.startsWith('turn_') ? 'turn' : 'go';
  };
})(globalThis.PW = globalThis.PW || {});
