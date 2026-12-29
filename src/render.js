(function (PW) {
  const W = PW.World, { S, N, HALF } = W;
  PW.makeRenderer = function (canvas, g, quality) {
    const T = THREE;
    const renderer = new T.WebGLRenderer({ canvas, antialias: quality !== 'low', preserveDrawingBuffer: false });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, quality === 'low' ? 1 : 1.75));
    const scene = new T.Scene(); scene.background = new T.Color(0x9fd0ee); scene.fog = new T.Fog(0x9fd0ee, 90, 330);
    const camera = new T.PerspectiveCamera(68, 1, 0.1, 600);
    scene.add(new T.HemisphereLight(0xffffff, 0x556044, 1.05));
    const sun = new T.DirectionalLight(0xfff2d6, 0.8); sun.position.set(60, 100, 30); scene.add(sun);
    const mats = {}, mat = c => mats[c] || (mats[c] = new T.MeshLambertMaterial({ color: c }));
    const unit = new T.BoxGeometry(1, 1, 1);
    const box = (p, w, h, d, c, x, y, z) => { const m = new T.Mesh(unit, typeof c === 'number' ? mat(c) : c); m.scale.set(w, h, d); m.position.set(x, y, z); p.add(m); return m; };
    const ext = S * (N - 1), mid = ext / 2, rng = PW.rng(99);
    box(scene, ext + 200, 1, ext + 200, 0x6f9a55, mid, -0.55, mid);
    for (let i = 0; i < N; i++) {
      box(scene, HALF * 2, 0.1, ext + HALF * 2, 0x3b3d42, i * S, -0.01, mid);
      box(scene, ext + HALF * 2, 0.1, HALF * 2, 0x3b3d42, mid, 0, i * S);
    }
    const dashes = [];
    for (let i = 0; i < N; i++) for (let k = 0; k < N - 1; k++) for (let s = 14; s < S - 14; s += 7) dashes.push([i * S, k * S + s, 0], [k * S + s, i * S, 1]);
    const inst = new T.InstancedMesh(unit, mat(0xf2e9b0), dashes.length), o3 = new T.Object3D();
    dashes.forEach((d, i) => { o3.position.set(d[0], 0.06, d[1]); o3.scale.set(d[2] ? 3 : 0.22, 0.02, d[2] ? 0.22 : 3); o3.updateMatrix(); inst.setMatrixAt(i, o3.matrix); });
    scene.add(inst);
    const wall = [0xd9c7a7, 0xc98f6b, 0x8fb0bf, 0xe6e1d5, 0xa3a9b5, 0x7fa592, 0xcf7f6a];
    for (let i = 0; i < N - 1; i++) for (let k = 0; k < N - 1; k++) {
      const cx = i * S + S / 2, cz = k * S + S / 2;
      box(scene, S - 2 * HALF, 0.22, S - 2 * HALF, 0xb8b3a8, cx, 0, cz);
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
        const w = 14 + rng() * 6, d = 14 + rng() * 6, h = 5 + rng() * (rng() < 0.15 ? 40 : 12);
        const x = cx + (a - 1) * 22, z = cz + (b - 1) * 22;
        if (a === 1 && b === 1) continue;
        box(scene, w, h, d, rng.pick(wall), x, h / 2, z);
        box(scene, w + 0.6, 0.5, d + 0.6, rng.pick([0x9c4a32, 0x66666b, 0x7b3f2d]), x, h + 0.25, z);
      }
      for (let t = 16; t < S - 14; t += 19) for (const [x, z] of [[i * S + 10.2, k * S + t], [i * S + t, k * S + 10.2]]) { box(scene, 0.35, 2.4, 0.35, 0x6b4a2b, x, 1.2, z); box(scene, 2.2, 1.6, 2.2, 0x2f7a3a, x, 3, z); }
    }
    const label = (text, x, z, color) => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 96; const q = c.getContext('2d');
      q.fillStyle = color; q.fillRect(0, 0, 512, 96); q.fillStyle = '#fff'; q.font = 'bold 48px sans-serif'; q.textAlign = 'center'; q.fillText(text, 256, 64);
      const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c) })); s.scale.set(16, 3, 1); s.position.set(x, 14, z); scene.add(s);
    };
    label('RUMAH SAKIT', 14, 14, '#c0262c'); label('LOKASI DAMKAR', ext - 14, ext - 14, '#b4540a');
    // signal heads
    const lamps = [];
    for (let i = 1; i < N - 1; i++) for (let k = 1; k < N - 1; k++) {
      if (g.officers.some(o => W.same(o.node, [i, k]))) continue;
      for (const [dx, dz, axis] of [[-8.3, -8.3, 'z'], [8.3, 8.3, 'z'], [8.3, -8.3, 'x'], [-8.3, 8.3, 'x']]) {
        const x = i * S + dx, z = k * S + dz;
        box(scene, 0.25, 5, 0.25, 0x333333, x, 2.5, z);
        const m = new T.MeshBasicMaterial({ color: 0xff0000 }); box(scene, 0.8, 0.8, 0.8, m, x, 5.2, z); lamps.push({ m, node: [i, k], axis });
      }
    }
    const dest = new T.Mesh(new T.CylinderGeometry(2, 2, 24, 20, 1, true), new T.MeshBasicMaterial({ color: 0x35e08a, transparent: true, opacity: 0.28, side: T.DoubleSide }));
    scene.add(dest); dest.visible = false;

    const red = new T.MeshBasicMaterial({ color: 0xff2030 }), blue = new T.MeshBasicMaterial({ color: 0x2060ff });
    const dimR = new T.MeshBasicMaterial({ color: 0x551016 }), dimB = new T.MeshBasicMaterial({ color: 0x101c55 });
    const glass = new T.MeshLambertMaterial({ color: 0x223040 });
    const tireGeometry = new T.CylinderGeometry(1, 1, 1, quality === 'low' ? 10 : 20);
    tireGeometry.rotateZ(Math.PI / 2);
    function tire(parent, x, z, radius, width) {
      const mesh = new T.Mesh(tireGeometry, mat(0x17191c));
      mesh.scale.set(width, radius, radius);
      mesh.position.set(x, radius, z);
      parent.add(mesh);
      if (quality !== 'low') {
        const hub = new T.Mesh(tireGeometry, mat(0x9aa2ad));
        hub.scale.set(1.04, 0.58, 0.58);
        mesh.add(hub);
      }
    }
    function vehicle(v, police) {
      const root = new T.Group(), ex = new T.Group(); root.add(ex); root.userData.ex = ex;
      const L = v.len, w = v.wid, c = v.color;
      if (v.kind === 'moto') {
        for (const z of [L * 0.36, -L * 0.36]) tire(ex, 0, z, 0.3, 0.18);
        box(ex, 0.4, 0.45, L * 0.7, c, 0, 0.65, 0); box(ex, 0.42, 0.6, 0.3, police ? 0xdfe8f5 : 0x222222, 0, 1.25, -0.15);
        box(ex, 0.34, 0.34, 0.34, police ? 0xffffff : 0x18a558, 0, 1.75, -0.12);
      } else {
        const tall = v.kind === 'fire' || v.kind === 'ambulance' || v.kind === 'angkot' ? 1.35 : v.kind === 'suv' || v.kind === 'mpv' ? 1.0 : 0.7;
        box(ex, w, 0.7, L, c, 0, 0.7, 0);
        if (v.kind === 'fire') { box(ex, w, 1.3, L * 0.6, c, 0, 1.7, -L * 0.18); box(ex, 0.4, 0.2, L * 0.65, 0xcccccc, 0, 2.5, -L * 0.15); box(ex, w, 1.1, L * 0.22, glass, 0, 1.6, L * 0.34); }
        else {
          const cl = v.kind === 'sedan' ? L * 0.48 : L * 0.68, cz = v.kind === 'sedan' ? -0.2 : -L * 0.1;
          box(ex, w * 0.92, tall * 0.65, cl, glass, 0, 1.05 + tall * 0.32, cz); box(ex, w * 0.94, 0.14, cl * 0.96, c, 0, 1.1 + tall * 0.65, cz);
          if (v.kind === 'ambulance') box(ex, w + 0.02, 0.25, L * 0.7, 0xd0202a, 0, 0.85, -0.2);
        }
        for (const x of [-w / 2, w / 2]) for (const z of [L * 0.32, -L * 0.32]) tire(ex, x * 0.92, z, 0.375, 0.26);
        box(ex, w * 0.8, 0.14, 0.06, 0xfff6c0, 0, 0.85, L / 2 + 0.02); box(ex, w * 0.8, 0.14, 0.06, 0x8a1010, 0, 0.85, -L / 2 - 0.02);
      }
      if (police || v.kind === 'fire' || v.kind === 'ambulance') {
        const y = v.kind === 'moto' ? 1.15 : v.kind === 'fire' ? 2.75 : v.kind === 'ambulance' ? 2.4 : v.kind === 'suv' ? 2.02 : 1.78;
        const z = v.kind === 'moto' ? -0.8 : v.kind === 'fire' ? L * 0.34 : -0.2, sx = v.kind === 'moto' ? 0.2 : 0.55;
        root.userData.bar = [box(ex, sx, 0.2, 0.3, dimR, -sx * 0.65, y, z), box(ex, sx, 0.2, 0.3, dimB, sx * 0.65, y, z)];
      }
      scene.add(root); return root;
    }
    function lights(mesh, on, t) { const b = mesh.userData.bar; if (!b) return; const f = Math.floor(t * 6) % 2; b[0].material = on && f ? red : dimR; b[1].material = on && !f ? blue : dimB; }

    function officer() {
      const r = new T.Group();
      const legs = [-0.16, 0.16].map(x => { const p = new T.Group(); p.position.set(x, 0.9, 0); box(p, 0.22, 0.9, 0.24, 0x1b2440, 0, -0.45, 0); r.add(p); return p; });
      box(r, 0.62, 0.72, 0.34, 0xb48a4a, 0, 1.26, 0); box(r, 0.66, 0.5, 0.36, 0xc6f23a, 0, 1.3, 0);
      box(r, 0.3, 0.3, 0.3, 0xc68a5e, 0, 1.8, 0); box(r, 0.38, 0.14, 0.38, 0xffffff, 0, 2.02, 0);
      const arms = [-0.42, 0.42].map(x => { const p = new T.Group(); p.position.set(x, 1.55, 0); box(p, 0.17, 0.72, 0.17, 0xb48a4a, 0, -0.34, 0); box(p, 0.2, 0.2, 0.2, 0xffffff, 0, -0.76, 0); r.add(p); return p; });
      r.userData = { legs, arms }; r.scale.setScalar(1.15); scene.add(r); return r;
    }
    // rotation.x < 0 swings an arm forward/up; rotation.z swings it sideways
    function pose(m, name, t) {
      const { legs, arms } = m.userData, [a, b] = arms;
      a.rotation.set(0, 0, 0); b.rotation.set(0, 0, 0); legs.forEach(l => l.rotation.set(0, 0, 0));
      if (name === 'stop') b.rotation.z = Math.PI * 0.94;
      else if (name === 'go') { a.rotation.z = -Math.PI / 2; b.rotation.set(-1.2 - Math.sin(t * 7) * 0.7, 0, 0.2); }
      else if (name === 'turn') { a.rotation.z = -Math.PI / 2; b.rotation.set(-Math.PI / 2, Math.sin(t * 5) * 0.8, 0); }
      else if (name === 'whistle') { b.rotation.set(-2.3, 0, -0.55); a.rotation.z = -Math.PI / 2; }
      else if (name === 'walk') { const s = Math.sin(t * 7) * 0.6; legs[0].rotation.x = s; legs[1].rotation.x = -s; a.rotation.x = -s; b.rotation.x = s; }
      else a.rotation.x = Math.sin(t) * 0.04;
    }
    function person(c) { const r = new T.Group(); box(r, 0.3, 0.8, 0.22, 0x2c3350, 0, 0.4, 0); box(r, 0.5, 0.65, 0.3, c, 0, 1.12, 0); box(r, 0.3, 0.3, 0.3, 0xc68a5e, 0, 1.62, 0); scene.add(r); return r; }

    const meshes = new Map();
    const player = vehicle({ kind: g.spec.kind, len: g.spec.len, wid: g.spec.wid, color: g.spec.color }, g.role === 'patwal');
    // cockpit (local +z forward, -x is the right-hand side where the driver sits)
    const cab = new T.Group(); player.add(cab);
    let wheel;
    if (g.spec.kind === 'moto') {
      box(cab, 1.0, 0.07, 0.07, 0x222222, 0, 1.12, 0.55); box(cab, 0.45, 0.22, 0.35, g.spec.color, 0, 0.98, 0.75);
      box(cab, 0.5, 0.28, 0.05, glass, 0, 1.2, 0.92); wheel = box(cab, 0.16, 0.05, 0.1, 0x00d0ff, 0, 1.14, 0.66);
    } else {
      const w = g.spec.wid;
      box(cab, w, 0.22, 0.5, 0x17181c, 0, 1.02, 0.75); box(cab, w * 0.95, 0.12, 1.4, g.spec.color, 0, 0.96, 1.7);
      for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) { const a = box(cab, 0.07, 1.0, 0.07, 0x141418, x, 1.52, 0.6); a.rotation.x = -0.45; }
      box(cab, w, 0.05, 0.3, 0x141418, 0, 1.98, 0.3);
      wheel = new T.Mesh(new T.TorusGeometry(0.21, 0.035, 8, 24), mat(0x0c0c0e)); wheel.position.set(-0.42, 1.12, 0.45); wheel.rotation.x = -0.3; cab.add(wheel);
      box(wheel, 0.38, 0.04, 0.03, 0x0c0c0e, 0, 0, 0);
      box(cab, 0.3, 0.13, 0.04, new T.MeshBasicMaterial({ color: 0x1b7a63 }), 0.05, 1.18, 0.55);
      box(cab, 0.5, 0.7, 0.14, 0x26262b, 0.45, 1.0, -0.55);
    }
    const views = { patwal: ['Chase', 'Cockpit', 'Drone'], vip: ['Cockpit', 'Passenger seat', 'Chase'] };
    const camPos = new T.Vector3(); let camInit = false;
    return {
      renderer, scene, camera, meshes, views: views[g.role],
      officerMeshes: null,
      resize(w, h) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 84 : 68; camera.updateProjectionMatrix(); },
      frame(mode, t) {
        const live = new Set();
        const sync = (key, make, x, z, h) => { let m = meshes.get(key); if (!m) { m = make(); meshes.set(key, m); } m.position.set(x, 0, z); m.rotation.y = h; live.add(key); return m; };
        for (const v of g.ai) lights(sync('a' + v.id, () => vehicle(v), v.x, v.z, v.h), v.siren, t);
        for (const c of g.convoy) lights(sync('c' + c.id, () => vehicle(c, c.id !== 'vip'), c.x, c.z, c.h), c.id !== 'vip', t);
        for (const q of g.peds) sync(q.id, () => person(q.color), q.x, q.z, q.h);
        for (const o of g.officers) pose(sync(o.id, officer, o.x, o.z, o.h), o.pose, t);
        for (const [k, m] of meshes) if (!live.has(k)) { scene.remove(m); meshes.delete(k); }
        for (const l of lamps) { const s = W.timedSignal(l.node, l.axis, g.time); l.m.color.setHex(s === 'go' ? 0x22e05a : s === 'caution' ? 0xffc81e : 0xff2a2a); }
        const wp = g.waypoint(); dest.visible = !!wp; if (wp) { dest.position.set(wp.x, 19, wp.z); dest.scale.set(1, 1, 1); }
        const p = g.player;
        player.position.set(p.x, 0, p.z); player.rotation.y = p.h; lights(player, g.lights, t);
        const name = views[g.role][mode % 3];
        const inside = name === 'Cockpit' || name === 'Passenger seat';
        player.userData.ex.visible = !inside; cab.visible = inside;
        wheel.rotation.z = p.steer * 1.6;
        const f = { x: Math.sin(p.h), z: Math.cos(p.h) }, right = { x: -f.z, z: f.x };
        const at = (along, side, y) => new T.Vector3(p.x + f.x * along + right.x * side, y, p.z + f.z * along + right.z * side);
        if (inside) {
          const moto = g.spec.kind === 'moto';
          camera.position.copy(name === 'Cockpit' ? at(moto ? -0.1 : -0.25, moto ? 0 : 0.42, moto ? 1.75 : 1.55) : at(-1.25, -0.4, 1.6));
          camera.lookAt(at(14, name === 'Cockpit' ? (moto ? 0 : 0.3) : 0, 0.9)); camInit = false;
        } else {
          const want = name === 'Drone' ? at(-16, 0, 30) : at(-9.5, 0, 4.6);
          if (!camInit) { camPos.copy(want); camInit = true; }
          camPos.lerp(want, 0.14); camera.position.copy(camPos); camera.lookAt(at(name === 'Drone' ? 8 : 6, 0, 1));
        }
        renderer.render(scene, camera);
        return { name, inside };
      },
      dispose() {
        renderer.dispose();
        renderer.forceContextLoss();
      }
    };
  };
})(globalThis.PW = globalThis.PW || {});
