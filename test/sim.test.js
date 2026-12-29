const test = require('node:test'), assert = require('node:assert');
for (const f of ['core', 'world', 'vehicles', 'police', 'dialogue', 'game']) require('../src/' + f + '.js');
const PW = globalThis.PW, W = PW.World, DT = 1 / 30;
const run = (g, secs, input) => { for (let i = 0; i < secs / DT; i++) g.step(DT, typeof input === 'function' ? input(g) : input); };
const quiet = o => PW.makeGame(Object.assign({ density: 0, officers: false, autoEmergency: false }, o));
const put = (g, o) => { const v = PW.makeAI(g.rng, o); g.ai.push(v); return v; };

test('1 both roles start with different vehicles and convoy', () => {
  const a = quiet({ role: 'patwal', mission: 'balai' }), b = quiet({ role: 'vip', mission: 'balai' });
  assert.equal(PW.VEHICLES[a.vkey].role, 'patwal'); assert.equal(PW.VEHICLES[b.vkey].role, 'vip');
  assert.deepEqual(a.convoy.map(c => c.id), ['vip', 'rear']); assert.deepEqual(b.convoy.map(c => c.id), ['lead']);
});
test('2 role-specific vehicles and controls', () => {
  const b = quiet({ role: 'vip', vip: 'kirana', vehicle: 'suvV' });
  assert.equal(b.vkey, 'mpvV', 'ineligible car replaced');
  assert.equal(b.setSiren('wail'), false); assert.equal(b.announce('jalan'), false); assert.equal(b.shortSiren(), false);
  assert.notDeepEqual(b.radioOptions(), quiet({}).radioOptions());
});
test('3+6 civilians yield to the player siren, not without it', () => {
  for (const mode of ['off', 'wail']) {
    const g = quiet({}); const car = put(g, { from: [1, 2], to: [2, 2], s: 52 }); car.stubborn = false;
    g.setSiren(mode); run(g, 2.5);
    if (mode === 'off') assert.ok(car.off < 4, 'stays in lane'); else assert.ok(car.off > 5.5, 'pulled left, off=' + car.off);
  }
});
test('4 dialogue cooldowns, range and no immediate repeat', () => {
  const bus = PW.makeBus(), d = PW.makeDialogue(bus, PW.rng(3)), me = { x: 0, z: 0 };
  const who = i => ({ id: 'n' + i, x: 3, z: 0 });
  assert.ok(d.trigger('convoy', who(1), me));
  assert.equal(d.trigger('danger', who(2), me), null, 'global gap');
  d.step(3); assert.equal(d.trigger('convoy', who(2), me), null, 'category cooldown');
  assert.ok(d.trigger('danger', who(2), me));
  d.step(10); assert.equal(d.trigger('crash', who(2), me), null, 'speaker cooldown');
  assert.equal(d.trigger('crash', { id: 'far', x: 80, z: 0 }, me), null, 'out of range');
  const said = []; for (let i = 0; i < 300; i++) { d.step(0.1); const e = d.trigger('convoy', who(i + 10), me); if (e) said.push(e); }
  for (let i = 1; i < said.length; i++) { assert.ok(said[i].t - said[i - 1].t >= 9 - 1e-6); assert.notEqual(said[i].text, said[i - 1].text); }
});
test('8 officer changes pose and state, and walks', () => {
  const g = PW.makeGame({ density: 30, autoEmergency: false }), o = g.officers[0];
  const poses = new Set(), states = new Set();
  for (let i = 0; i < 150 / DT; i++) { g.step(DT); poses.add(o.pose); states.add(o.state); }
  for (const p of ['go', 'stop', 'turn', 'whistle', 'walk']) assert.ok(poses.has(p), 'pose ' + p + ' in ' + [...poses]);
  for (const s of ['x', 'z', 'allstop', 'turn_x']) assert.ok(states.has(s), s);
});
test('9 traffic stops on officer stop and proceeds on go', () => {
  const g = quiet({ officers: true }), o = g.officers[0];
  const car = put(g, { from: [2, 1], to: [2, 2], s: 40 });
  const hold = secs => { for (let i = 0; i < secs / DT; i++) { o.state = 'allstop'; o.t = 0; g.step(DT); } };
  hold(10);
  assert.equal(car.mode, 'road'); assert.ok(car.speed < 0.2 && car.s <= W.S - W.R + 0.2 && car.s > 65, 's=' + car.s);
  o.state = 'z'; o.t = 0; run(g, 4);
  assert.ok(car.mode === 'turn' || W.same(car.from, [2, 2]), 'went through');
});
test('10 emergency priority: ambulance beats convoy, fire beats ambulance', () => {
  const g = quiet({ officers: true }), o = g.officers[0]; // node [2,2]
  g.player.x = 130; g.player.z = 180 - 3.5; g.player.h = Math.PI / 2;
  g.setSiren('wail'); run(g, 0.2); assert.equal(o.override.cls, 'convoy'); assert.equal(o.state, 'x');
  const amb = g.dispatch('ambulance', [2, 0], [2, 4]); amb.from = [2, 1]; amb.to = [2, 2]; amb.next = [2, 3]; amb.s = 40; PW.placeAI(amb);
  run(g, 0.2); assert.equal(o.override.cls, 'ambulance'); assert.equal(o.state, 'z');
  const fire = g.dispatch('fire', [4, 2], [0, 2]); fire.from = [3, 2]; fire.to = [2, 2]; fire.next = [1, 2]; fire.s = 45; PW.placeAI(fire);
  run(g, 0.2); assert.equal(o.override.cls, 'fire'); assert.equal(o.state, 'x');
});
test('10b ambulance crosses a congested junction and reaches the hospital', () => {
  const g = PW.makeGame({ density: 40, autoEmergency: false });
  run(g, 20);
  const amb = g.dispatch('ambulance', [4, 4], [0, 0]); let t = 0, said = [];
  g.bus.on('speech', e => said.push(e.category));
  while (g.ai.includes(amb) && t < 150) { g.step(DT); t += DT; }
  assert.ok(!g.ai.includes(amb), 'arrived, t=' + t + ' at ' + amb.from + '>' + amb.to);
});
test('loudspeaker: yield lines help, rude line costs reputation', () => {
  const g = quiet({}); assert.ok(g.announce('jalan')); assert.ok(g.loudT > 0); assert.equal(g.announce('darurat'), false, 'busy');
  run(g, 3.2); assert.ok(g.announce('kasar')); assert.equal(g.stats.reputation, 85);
});
for (const m of PW.MISSIONS) for (const role of ['patwal', 'vip']) test(`mission ${m.id} can be completed as ${role}`, () => {
  const g = PW.makeGame({ role, mission: m.id, density: 0, officers: false, autoEmergency: false });
  const line = W.polyline(m.route, W.LANE); let s = 36 - W.R;
  run(g, 200, g => {
    const p = g.player;
    while (s < line.len && PW.dist(W.sample(line, s), p) < 9) s += 1;
    const t = W.sample(line, s), err = Math.atan2(Math.sin(Math.atan2(t.x - p.x, t.z - p.z) - p.h), Math.cos(Math.atan2(t.x - p.x, t.z - p.z) - p.h));
    let target = 9;
    if (role === 'vip') { const gap = PW.dist(g.convoy[0], p); target = gap < 11 ? Math.max(0, g.convoy[0].speed - 2) : Math.min(11, gap - 5); if (g.convoy[0].s >= line.len - 1) target = 8; }
    return { steer: PW.clamp(err * 2, -1, 1), gas: p.speed < target ? 0.7 : 0, brake: p.speed > target + 1.5 ? 0.4 : 0 };
  });
  assert.ok(g.ended && !g.ended.failed, JSON.stringify({ wp: g.wp, p: [g.player.x, g.player.z], e: g.ended, st: g.stats }));
});
