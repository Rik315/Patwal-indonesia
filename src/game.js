(function (PW) {
  const W = PW.World, { S, R } = W;
  const SIRENS = ['off', 'wail', 'yelp', 'hilo'];
  PW.SIRENS = SIRENS;
  PW.makeGame = function (opt) {
    opt = Object.assign({ role: 'patwal', vehicle: null, mission: null, vip: PW.VIPS[0].id, density: 40, officers: true, seed: 7, autoEmergency: true }, opt);
    const rng = PW.rng(opt.seed), bus = opt.bus || PW.makeBus();
    const vip = PW.VIPS.find(v => v.id === opt.vip) || PW.VIPS[0];
    const vkey = opt.role === 'vip' ? (vip.cars.includes(opt.vehicle) ? opt.vehicle : vip.cars[0])
      : (PW.VEHICLES[opt.vehicle] && PW.VEHICLES[opt.vehicle].role === 'patwal' ? opt.vehicle : 'sedanP');
    const spec = PW.VEHICLES[vkey];
    const mission = PW.MISSIONS.find(m => m.id === opt.mission) || null;
    const g = {
      role: opt.role, vip, vkey, spec, mission, rng, bus, time: 0, ai: [], officers: [], sources: [], obstacles: [], convoy: [], peds: [],
      siren: 'off', lights: false, totT: 0, airhorn: false, horn: false, loudT: 0, rudeT: 0, indicator: 0, hazard: false,
      radio: [], slowT: 0, holdT: 0, holdPen: false, quietT: 0, trafficInfo: '', ended: null,
      stats: { collisions: 0, comfort: 100, reputation: 100, redRuns: 0, outOfRange: 0 },
      nextEmergency: opt.autoEmergency ? 35 : Infinity, wp: 1
    };
    g.dialogue = PW.makeDialogue(bus, rng);
    const route = mission ? mission.route : [[1, 2], [2, 2]];
    const start = W.lanePoint(route[0], route[1], 36, W.LANE);
    const sd = W.dir(route[0], route[1]);
    g.player = { id: 'player', x: start.x, z: start.z, h: Math.atan2(sd.x, sd.z), speed: 0, len: spec.len, wid: spec.wid, crashT: 0, steer: 0 };
    // civilians
    let guard = 0;
    while (g.ai.length < opt.density && guard++ < 2000) {
      const from = [rng.int(W.N), rng.int(W.N)], to = rng.pick(W.neighbors(from));
      const v = PW.makeAI(rng, { from, to, s: R + rng() * (S - 2 * R - 8) });
      if (PW.dist(v, g.player) < 32 || g.ai.some(o => PW.dist(o, v) < 9)) continue;
      g.ai.push(v);
    }
    for (let i = 0; i < 46; i++) {
      const a = [rng.int(W.N), rng.int(W.N)], b = rng.pick(W.neighbors(a));
      const off = (rng() < 0.5 ? 1 : -1) * 9, s = 12 + rng() * (S - 24);
      const p = W.lanePoint(a, b, s, off);
      g.peds.push({ id: 'ped' + i, a, b, off, s, d: rng() < 0.5 ? 1 : -1, x: p.x, z: p.z, h: 0, color: rng.int(0xffffff) });
    }
    if (opt.officers) [[2, 2], [1, 2], [3, 3]].forEach((n, i) => g.officers.push(PW.makeOfficer(n, i)));

    g.signalFor = (node, axis, move) => {
      const o = g.officers.find(o => W.same(o.node, node));
      if (o) return PW.officerAllows(o, axis, move);
      return W.isSignalNode(node) ? W.timedSignal(node, axis, g.time) : 'go';
    };

    // ---- radio ----
    g.say = (who, text) => {
      const m = { who, text, t: g.time };
      g.radio.push(m); if (g.radio.length > 30) g.radio.shift();
      bus.emit('radio', m); return m;
    };
    g.radioOptions = () => g.role === 'patwal'
      ? [['report', 'Lapor posisi ke Komando'], ['assist', 'Minta bantuan petugas'], ['closeup', 'Instruksikan VIP merapat']]
      : [['ack', 'Siap, diterima'], ['slower', 'Minta lebih pelan'], ['where', 'Tanya posisi pengawal']];
    g.radioSend = id => {
      const opt = g.radioOptions().find(o => o[0] === id); if (!opt) return false;
      g.say(g.role === 'patwal' ? 'Patwal 01 (you)' : 'VIP Driver (you)', opt[1]);
      if (id === 'report') g.say('Komando', g.mission ? `Diterima. Sisa ${g.mission.route.length - g.wp} simpang menuju tujuan.` : 'Diterima. Patroli bebas, pantau situasi.');
      if (id === 'assist') {
        let best = null; for (const o of g.officers) if (!best || PW.dist(o, g.player) < PW.dist(best, g.player)) best = o;
        if (best) { best.assistT = 20; g.say('Petugas Simpang', 'Siap, jalur pengawalan kami bantu buka.'); } else g.say('Komando', 'Tidak ada petugas di sekitar.');
      }
      if (id === 'closeup') { g.closeT = 12; g.say('Sopir VIP', 'Siap, saya rapatkan.'); }
      if (id === 'ack') { g.quietT = 0; g.say('Pengawal', 'Diterima. Ikuti saya.'); }
      if (id === 'slower') { g.slowT = 20; g.say('Pengawal', 'Baik, kecepatan saya turunkan.'); }
      if (id === 'where') { const l = g.convoy[0]; g.say('Pengawal', l ? `Saya ${Math.round(PW.dist(l, g.player))} meter di depan Anda.` : 'Sedang tidak mengawal.'); }
      return true;
    };

    // ---- vehicle warning systems (patwal only) ----
    const patwal = () => g.role === 'patwal';
    g.setSiren = mode => { if (!patwal()) return false; g.siren = SIRENS.includes(mode) ? mode : SIRENS[(SIRENS.indexOf(g.siren) + 1) % SIRENS.length]; if (g.siren !== 'off') g.lights = true; return true; };
    g.toggleLights = () => { if (!patwal()) return false; g.lights = !g.lights; if (!g.lights) g.siren = 'off'; return true; };
    g.shortSiren = () => { if (!patwal() || g.totT > 0) return false; g.totT = 0.6; bus.emit('sound', { name: 'tot', own: true, x: g.player.x, z: g.player.z }); return true; };
    g.announce = id => {
      const a = PW.ANNOUNCEMENTS.find(a => a.id === id);
      if (!patwal() || !a || g.loudBusy > 0) return false;
      g.loudBusy = 3;
      bus.emit('announce', { text: a.text, id, x: g.player.x, z: g.player.z, own: true });
      if (a.effect === 'yield') g.loudT = 8;
      else { g.rudeT = 12; g.stats.reputation = Math.max(0, g.stats.reputation - 15); bus.emit('penalty', { text: 'Unprofessional announcement: reputation -15' }); }
      const near = nearestNpc();
      if (near) g.pendingReply = { t: 1.6, cat: a.effect === 'yield' ? 'comply' : 'rude', who: near };
      return true;
    };
    function nearestNpc() {
      let best = null, bd = 40;
      for (const v of g.ai.concat(g.peds)) { const d = PW.dist(v, g.player); if (d < bd && v.cls !== 'ambulance' && v.cls !== 'fire') { bd = d; best = v; } }
      return best;
    }

    // ---- emergency units ----
    g.dispatch = (cls, from, to) => {
      const hospital = [0, 0], fireSite = [4, 4];
      if (!to) to = cls === 'ambulance' ? hospital : fireSite;
      if (!from) {
        const cands = [];
        for (let i = 0; i < W.N; i++) for (let j = 0; j < W.N; j++) { const d = PW.dist(W.nodePos([i, j]), g.player); if (d > 80 && d < 190 && !W.same([i, j], to)) cands.push([i, j]); }
        from = cands.length ? rng.pick(cands) : [4, 0];
      }
      const path = W.route(from, to); if (path.length < 2) return null;
      const amb = cls === 'ambulance';
      const v = PW.makeAI(rng, { from: path[0], to: path[1], route: path, cls, siren: true, cruise: amb ? 13 : 12, color: amb ? 0xffffff : 0xc81e1e, type: amb ? { kind: 'ambulance', len: 5, wid: 2 } : { kind: 'fire', len: 7, wid: 2.3 } });
      v.off = 1; PW.placeAI(v);
      g.ai.push(v);
      g.say('Komando', amb ? 'Semua unit, ambulans membawa pasien menuju rumah sakit. Beri jalan.' : 'Semua unit, mobil pemadam menuju lokasi kebakaran. Prioritas utama.');
      return v;
    };

    // ---- convoy ----
    const escortSpec = (id, kind, color, x, z, h, len, wid) => ({ id, kind, color, x, z, h, speed: 0, len, wid, cls: 'convoy', s: 0 });
    if (mission && g.role === 'patwal') {
      const car = PW.VEHICLES[vip.cars[0]];
      const f = { x: Math.sin(g.player.h), z: Math.cos(g.player.h) };
      g.convoy.push(escortSpec('vip', car.kind, car.color, start.x - f.x * 11, start.z - f.z * 11, g.player.h, car.len, car.wid));
      g.convoy.push(escortSpec('rear', 'sedan', 0xf2f2f2, start.x - f.x * 21, start.z - f.z * 21, g.player.h, 4.6, 1.9));
      g.trail = [];
      for (let d = 28; d >= 0; d -= 1) g.trail.push({ x: start.x - f.x * d, z: start.z - f.z * d });
    }
    if (mission && g.role === 'vip') {
      g.line = W.polyline(mission.route, W.LANE);
      const lead = escortSpec('lead', 'sedan', 0xf2f2f2, 0, 0, 0, 4.6, 1.9);
      lead.s = 26 + 18; Object.assign(lead, W.sample(g.line, lead.s));
      g.convoy.push(lead);
    }
    if (g.role === 'vip') { g.say('Pengawal', mission ? `Selamat pagi. ${vip.name} sudah di mobil. Ikuti saya, jaga jarak 8 sampai 30 meter.` : 'Mode bebas. Selamat berkendara.'); }
    else g.say('Komando', mission ? `Patwal 01, kawal ${vip.name} (${vip.title}). Tujuan: ${mission.name}.` : 'Patwal 01, patroli bebas dimulai.');

    g.destination = mission ? W.lanePoint(route[route.length - 2], route[route.length - 1], S - 10, W.LANE) : null;
    g.waypoint = () => !mission ? null : g.wp >= route.length - 1 ? g.destination : W.nodePos(route[g.wp]);

    function penalty(text, key, amt) { g.stats[key] = Math.max(0, g.stats[key] - amt); bus.emit('penalty', { text }); }

    function stepPlayer(input, dt) {
      const p = g.player;
      const gas = PW.clamp(input.gas || 0, 0, 1), brake = PW.clamp(input.brake || 0, 0, 1);
      const before = p.speed;
      if (gas) p.speed += spec.acc * gas * dt * (p.speed < 0 ? 2.5 : 1);
      if (brake) p.speed -= (p.speed > 0.2 ? 17 : 4) * brake * dt;
      if (!gas && !brake) p.speed -= Math.sign(p.speed) * Math.min(Math.abs(p.speed), 1.6 * dt);
      p.speed = PW.clamp(p.speed, -6, spec.max);
      p.steer += PW.clamp((input.steer || 0) - p.steer, -5 * dt, 5 * dt);
      const grip = Math.min(1, Math.abs(p.speed) / 6) * (1 - 0.45 * Math.min(1, Math.abs(p.speed) / spec.max));
      p.h += p.steer * spec.turn * grip * Math.sign(p.speed) * dt;
      p.x += Math.sin(p.h) * p.speed * dt; p.z += Math.cos(p.h) * p.speed * dt;
      // buildings and map edge
      const m = 11, r = p.wid / 2 + 0.2;
      p.x = PW.clamp(p.x, -m, S * (W.N - 1) + m); p.z = PW.clamp(p.z, -m, S * (W.N - 1) + m);
      const bx = Math.floor(p.x / S), bz = Math.floor(p.z / S);
      if (bx >= 0 && bz >= 0 && bx < W.N - 1 && bz < W.N - 1) {
        const x0 = bx * S + m - r, x1 = (bx + 1) * S - m + r, z0 = bz * S + m - r, z1 = (bz + 1) * S - m + r;
        if (p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1) {
          const d = [p.x - x0, x1 - p.x, p.z - z0, z1 - p.z], k = d.indexOf(Math.min(...d));
          if (k === 0) p.x = x0; else if (k === 1) p.x = x1; else if (k === 2) p.z = z0; else p.z = z1;
          if (Math.abs(p.speed) > 8) penalty('Hit the kerb / building', 'comfort', 8);
          p.speed *= 0.9;
        }
      }
      if (g.role === 'vip') {
        const jerk = (before - p.speed) / dt, lateral = Math.abs(p.steer * spec.turn * grip * p.speed);
        const rough = Math.max(0, jerk - 9) * 0.35 + Math.max(0, lateral - 13) * 0.5;
        if (rough > 0) g.stats.comfort = Math.max(0, g.stats.comfort - rough * dt / vip.patience);
      }
    }

    function collide(dt) {
      const p = g.player;
      if (p.crashT > 0) p.crashT -= dt;
      for (const o of g.ai.concat(g.convoy, g.officers)) {
        const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz);
        const min = (p.wid + o.wid) / 2 + 0.4;
        // elongated bodies: test three points along each vehicle
        let hit = null;
        for (const a of [-0.32, 0, 0.32]) for (const b of [-0.32, 0, 0.32]) {
          const ex = p.x + Math.sin(p.h) * p.len * a - o.x - Math.sin(o.h || 0) * o.len * b;
          const ez = p.z + Math.cos(p.h) * p.len * a - o.z - Math.cos(o.h || 0) * o.len * b;
          const e = Math.hypot(ex, ez);
          if (e < min - 0.4 && (!hit || e < hit.e)) hit = { e, ex, ez };
        }
        if (!hit) continue;
        const k = (min - 0.4 - hit.e) / (hit.e || 1);
        p.x += hit.ex * k || dx / (d || 1) * 0.1; p.z += hit.ez * k || dz / (d || 1) * 0.1;
        const impact = Math.abs(p.speed);
        p.speed *= 0.5;
        if (p.crashT <= 0 && impact > 3) {
          p.crashT = 1.5; g.stats.collisions++;
          penalty(o.pose ? 'You hit a traffic officer!' : 'Collision', o.pose ? 'reputation' : 'comfort', o.pose ? 30 : 12);
          g.dialogue.trigger('crash', o, p);
        }
      }
    }

    function stepConvoy(dt) {
      const p = g.player;
      if (g.role === 'patwal' && g.convoy.length) {
        const last = g.trail[g.trail.length - 1];
        if (PW.dist(last, p) > 1 && p.speed > 0) { g.trail.push({ x: p.x, z: p.z }); if (g.trail.length > 400) g.trail.shift(); }
        const gaps = g.closeT > 0 ? [8, 15] : [11, 21];
        g.convoy.forEach((c, i) => {
          let need = gaps[i], prev = { x: p.x, z: p.z }, target = g.trail[0];
          for (let k = g.trail.length - 1; k >= 0; k--) {
            const q = g.trail[k], d = PW.dist(prev, q);
            if (d >= need) { const t = need / d; target = { x: prev.x + (q.x - prev.x) * t, z: prev.z + (q.z - prev.z) * t }; break; }
            need -= d; prev = q;
          }
          const d = PW.dist(c, target), mv = Math.min(d, 19 * dt);
          if (d > 0.05) { c.h = Math.atan2(target.x - c.x, target.z - c.z); c.x += (target.x - c.x) / d * mv; c.z += (target.z - c.z) / d * mv; }
          c.speed = mv / dt;
        });
      }
      if (g.role === 'vip' && g.convoy.length) {
        const l = g.convoy[0], gap = PW.dist(l, p);
        let want = gap > 34 ? 0 : gap > 24 ? 6 : 11;
        if (g.slowT > 0) want = Math.min(want, 6);
        // hold for higher priority units approaching a junction ahead
        const ahead = W.sample(g.line, l.s + 16);
        const threat = g.sources.find(s => s.rank < PW.PRIORITY.convoy && PW.dist(s, ahead) < 45 && PW.dist(s, l) > 6);
        const blocker = g.officers.find(o => o.override && o.override.rank < PW.PRIORITY.convoy && PW.dist(o, l) < 40);
        if (threat || blocker) {
          want = 0;
          if (g.holdT <= 0) { g.holdPen = false; g.say('Pengawal', 'Tahan! Ada kendaraan prioritas. Berhenti dulu.'); }
          g.holdT += dt;
          if (g.holdT > 4 && !g.holdPen && p.speed > 3) { g.holdPen = true; penalty('You ignored the hold instruction', 'reputation', 20); }
        } else { if (g.holdT > 0) g.say('Pengawal', 'Aman. Lanjut jalan.'); g.holdT = 0; }
        // queue behind traffic and officer signals
        const f = { x: Math.sin(l.h), z: Math.cos(l.h) };
        for (const o of g.ai) {
          const rx = o.x - l.x, rz = o.z - l.z, along = rx * f.x + rz * f.z;
          if (along > 0 && along < 9 && Math.abs(rx * f.z - rz * f.x) < 1.7 && Math.cos(o.h - l.h) > -0.3) want = Math.min(want, o.speed < 1 && along < 7 ? 1.2 : o.speed);
        }
        l.speed += PW.clamp(want - l.speed, -12 * dt, 4 * dt);
        l.s = Math.min(g.line.len, l.s + l.speed * dt);
        Object.assign(l, W.sample(g.line, l.s));
        if (l.s >= g.line.len - 0.5) l.speed = 0;
      }
    }

    function buildSources() {
      const p = g.player, src = [];
      const warn = g.role === 'patwal' && (g.siren !== 'off' || g.totT > 0 || g.airhorn || g.loudT > 0);
      if (warn) src.push({ id: 'player', player: true, cls: 'convoy', rank: PW.PRIORITY.convoy, x: p.x, z: p.z, h: p.h });
      if (g.role === 'vip' && g.convoy.length && g.convoy[0].speed > 0.5) { const l = g.convoy[0]; src.push({ id: 'lead', cls: 'convoy', rank: PW.PRIORITY.convoy, x: l.x, z: l.z, h: l.h }); }
      for (const v of g.ai) if (v.siren) src.push({ id: v.id, cls: v.cls, rank: PW.PRIORITY[v.cls], x: v.x, z: v.z, h: v.h });
      g.sources = src;
    }

    function dialogueTriggers() {
      const p = g.player, D = g.dialogue;
      const npcs = g.ai.filter(v => v.cls === 'civil' && PW.dist(v, p) < 40).concat(g.peds.filter(q => PW.dist(q, p) < 40));
      for (const n of npcs) {
        for (const s of g.sources) {
          if (PW.dist(n, s) > 28) continue;
          if (s.cls === 'ambulance' && D.trigger('ambulance', n, p, 0.5)) return;
          if (s.cls === 'fire' && D.trigger('fire', n, p, 0.5)) return;
          if (s.cls === 'convoy' && D.trigger('convoy', n, p, 0.12)) return;
        }
        const d = PW.dist(n, p);
        if (g.role === 'patwal' && g.lights && g.siren === 'off' && d < 16 && D.trigger('lights', n, p, 0.08)) return;
        if (d < 7 && Math.abs(p.speed) > 15 && D.trigger('danger', n, p, 0.7)) { g.bus.emit('sound', { name: 'horn', x: n.x, z: n.z }); return; }
        if (n.waitT > 5 && (n.reason === 'yield' || n.reason === 'blocked') && D.trigger('congestion', n, p, 0.1)) return;
        if (n.waitT > 3 && n.reason === 'signal' && g.officers.some(o => W.same(o.node, n.to)) && D.trigger('officer', n, p, 0.03)) return;
      }
    }

    function missionRules(dt) {
      const p = g.player;
      // red light / officer violation (civil driving only)
      const n = [Math.round(p.x / S), Math.round(p.z / S)];
      const near = W.inGrid(n[0], n[1]) && Math.hypot(p.x - n[0] * S, p.z - n[1] * S) < 7.5;
      if (near && !g.inBox && g.role === 'vip' && Math.abs(p.speed) > 2) {
        const axis = Math.abs(Math.sin(p.h)) > 0.7 ? 'x' : 'z';
        const escorted = g.convoy.length && PW.dist(g.convoy[0], p) < 30;
        if (!escorted && g.signalFor(n, axis, 'straight') === 'stop') { g.stats.redRuns++; penalty('Ran a stop signal without escort', 'reputation', 10); }
      }
      g.inBox = near;
      if (!mission || g.ended) return;
      const wp = g.waypoint();
      if (g.wp < route.length - 1 && PW.dist(p, wp) < 16) g.wp++;
      if (g.role === 'vip') {
        const gap = PW.dist(g.convoy[0], p);
        if (gap > 30) { g.stats.outOfRange += dt; g.quietT += dt; if (g.quietT > 6) { g.say('Pengawal', 'Jarak terlalu jauh, mohon rapatkan.'); g.quietT = 0; } }
        else if (gap < 7 && p.speed > 3) { g.quietT += dt; if (g.quietT > 2) { g.say('Pengawal', 'Terlalu dekat, jaga jarak.'); g.quietT = -4; } }
      } else if (PW.dist(p, g.convoy[0]) > 30) g.stats.outOfRange += dt;
      if (g.wp >= route.length - 1 && PW.dist(p, g.destination) < 14) {
        const vipNear = g.role === 'vip' || PW.dist(g.convoy[0], p) < 30;
        if (vipNear) finish();
      }
      if (g.stats.comfort <= 0 || g.stats.reputation <= 0) finish(true);
    }
    function finish(failed) {
      const s = g.stats;
      const score = failed ? 0 : Math.round(PW.clamp(s.comfort * 0.4 + s.reputation * 0.4 + 20 - Math.max(0, g.time - mission.par) * 0.3 - s.outOfRange * 0.3, 0, 100));
      g.ended = { failed: !!failed, score, time: g.time, stats: Object.assign({}, s) };
      g.say('Komando', failed ? 'Pengawalan dibatalkan.' : 'Tujuan tercapai. Kerja bagus.');
      bus.emit('mission_end', g.ended);
    }

    function trafficInfo() {
      const p = g.player, f = { x: Math.sin(p.h), z: Math.cos(p.h) };
      const jam = g.ai.filter(v => PW.dist(v, p) < 45 && v.speed < 1).length;
      let ahead = '';
      for (let i = 0; i < W.N; i++) for (let j = 0; j < W.N; j++) {
        const rx = i * S - p.x, rz = j * S - p.z, along = rx * f.x + rz * f.z;
        if (!ahead && along > 4 && along < 70 && Math.abs(rx * f.z - rz * f.x) < 10) {
          const st = g.signalFor([i, j], Math.abs(f.x) > 0.7 ? 'x' : 'z', 'straight');
          const off = g.officers.some(o => W.same(o.node, [i, j]));
          ahead = `${off ? 'Officer' : W.isSignalNode([i, j]) ? 'Signal' : 'Junction'} ${Math.round(along)} m: ${st.toUpperCase()}`;
        }
      }
      g.trafficInfo = `${jam >= 6 ? 'Heavy' : jam >= 3 ? 'Moderate' : 'Light'} traffic${ahead ? ' · ' + ahead : ''}`;
    }

    bus.on('officer', e => {
      if (e.state !== 'priority' || PW.dist(e.officer, g.player) > 90) return;
      if (e.cls === 'convoy') g.say('Petugas Simpang', 'Rombongan terpantau. Jalur dibuka, silakan.');
      else g.say('Petugas Simpang', e.cls === 'ambulance' ? 'Ambulans mendekat, semua arah lain ditahan.' : 'Damkar mendekat, semua arah lain ditahan.');
    });

    let tick = 0;
    g.step = function (dt, input) {
      if (g.ended) return;
      input = input || {};
      g.time += dt; g.dialogue.step(dt);
      for (const k of ['totT', 'loudT', 'rudeT', 'slowT', 'closeT', 'loudBusy']) if (g[k] > 0) g[k] -= dt;
      g.airhorn = patwal() && !!input.airhorn; g.horn = !!input.horn;
      if (g.pendingReply) { g.pendingReply.t -= dt; if (g.pendingReply.t <= 0) { g.dialogue.trigger(g.pendingReply.cat, g.pendingReply.who, g.player); g.pendingReply = null; } }
      stepPlayer(input, dt);
      if (g.time > g.nextEmergency) { g.dispatch(rng() < 0.7 ? 'ambulance' : 'fire'); g.nextEmergency = g.time + 55 + rng() * 35; }
      buildSources();
      for (const o of g.officers) PW.stepOfficer(g, o, dt);
      g.obstacles = g.ai.concat(g.convoy, [g.player], g.officers);
      for (const v of g.ai) PW.stepAI(g, v, dt);
      g.ai = g.ai.filter(v => !v.done);
      for (const q of g.peds) {
        q.s += q.d * 1.1 * dt; if (q.s > S - 12) q.d = -1; if (q.s < 12) q.d = 1;
        const np = W.lanePoint(q.a, q.b, q.s, q.off); q.h = Math.atan2(np.x - q.x, np.z - q.z); q.x = np.x; q.z = np.z;
      }
      stepConvoy(dt);
      collide(dt);
      if (++tick % 8 === 0) { dialogueTriggers(); trafficInfo(); }
      missionRules(dt);
    };
    return g;
  };
})(globalThis.PW = globalThis.PW || {});
