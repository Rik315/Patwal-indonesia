(function (PW) {
  const $ = id => document.getElementById(id);
  const el = (tag, attrs, ...kids) => { const n = document.createElement(tag); for (const k in attrs || {}) k.startsWith('on') ? n.addEventListener(k.slice(2), attrs[k]) : n.setAttribute(k, attrs[k]); n.append(...kids.filter(x => x != null)); return n; };
  const store = { get(k, d) { try { return Object.assign({}, d, JSON.parse(localStorage.getItem(k))); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
  const mobile = matchMedia('(pointer: coarse)').matches;
  const settings = store.get('patwal', { volume: 0.7, subtitles: true, speech: true, density: mobile ? 20 : 40, quality: mobile ? 'low' : 'high', vehicle: { patwal: 'sedanP', vip: 'sedanV' } });
  let game = null, view = null, audio = null, camMode = 0, paused = false, running = false, last = 0, acc = 0, lastConfig = null;
  const keys = {}, touch = {};
  const app = PW.app = { get game() { return game; }, get audio() { return audio; }, get view() { return view; }, settings, heard: [] };

  function screen(title, sub, ...body) {
    const s = $('screen'); s.innerHTML = ''; s.hidden = false;
    s.append(el('div', { class: 'panel' }, el('h1', {}, title), sub ? el('p', { class: 'sub' }, sub) : null, ...body));
  }
  const btn = (label, fn, cls) => el('button', { class: cls || '', type: 'button', onclick: fn }, label);
  const card = (title, text, fn, cls) => el('button', { class: 'card ' + (cls || ''), type: 'button', onclick: fn }, el('b', {}, title), el('span', {}, text));

  function mainMenu() {
    running = false; stopSounds();
    if (view) { view.dispose(); view = null; } $('hud').hidden = true;
    screen('PATWAL INDONESIA', 'Escort and driving simulation. All VIP characters are fictional.',
      el('div', { class: 'menu' },
        btn('Play', () => lastConfig ? start(lastConfig) : roleSelect(), 'primary'), btn('Choose Role', roleSelect),
        btn('Patwal Officer', () => setup('patwal')), btn('VIP Driver', () => setup('vip')),
        btn('Mission Control', missionControl), btn('Free Roam', () => roleSelect(true)),
        btn('Garage', () => garage('patwal')), btn('Settings', settingsScreen)));
  }
  function roleSelect(free) {
    const go = r => free === true ? start({ role: r, mission: null, vehicle: settings.vehicle[r] }) : setup(r);
    screen(free === true ? 'Free Roam: choose a role' : 'Choose Role', null,
      el('div', { class: 'cards big' },
        card('Patwal Officer', 'Lead the convoy. Sirens, warning lights, loudspeaker, radio. Chase camera.', () => go('patwal'), 'patwal'),
        card('VIP Driver', 'Drive the VIP from the cockpit. Follow the escort, keep your distance, ride smoothly.', () => go('vip'), 'vip')),
      btn('Back', mainMenu));
  }
  function setup(role, pre) {
    const c = Object.assign({ role, mission: 'balai', vip: PW.VIPS[0].id, vehicle: settings.vehicle[role] }, pre);
    const vip = PW.VIPS.find(v => v.id === c.vip);
    const cars = role === 'vip' ? vip.cars : Object.keys(PW.VEHICLES).filter(k => PW.VEHICLES[k].role === 'patwal');
    if (!cars.includes(c.vehicle)) c.vehicle = cars[0];
    const pick = (title, items, key) => el('div', {}, el('h2', {}, title), el('div', { class: 'cards' }, ...items.map(([id, a, b]) => card(a, b, () => setup(role, Object.assign({}, c, { [key]: id })), c[key] === id ? 'sel' : ''))));
    screen(role === 'vip' ? 'VIP Driver' : 'Patwal Officer', null,
      pick(role === 'vip' ? 'VIP character' : 'VIP to escort', PW.VIPS.map(v => [v.id, v.name, v.title]), 'vip'),
      pick('Vehicle', cars.map(k => [k, PW.VEHICLES[k].name, Math.round(PW.VEHICLES[k].max * 3.6) + ' km/h top']), 'vehicle'),
      pick('Mission', PW.MISSIONS.map(m => [m.id, m.name, m.desc]), 'mission'),
      el('div', { class: 'row' }, btn('Start', () => start(c), 'primary'), btn('Back', mainMenu)));
  }
  function missionControl() {
    screen('Mission Control', 'Pick an assignment. During play, dispatch ambulances and fire trucks from the pause menu.',
      el('div', { class: 'cards' }, ...PW.MISSIONS.map(m => card(m.name, m.desc + ' Target ' + m.par + ' s.', () => setup('patwal', { mission: m.id })))),
      btn('Back', mainMenu));
  }
  function garage(role) {
    const list = Object.entries(PW.VEHICLES).filter(([, v]) => v.role === role);
    screen('Garage', 'Your default vehicle for each role.',
      el('div', { class: 'row' }, btn('Patwal fleet', () => garage('patwal'), role === 'patwal' ? 'primary' : ''), btn('VIP fleet', () => garage('vip'), role === 'vip' ? 'primary' : '')),
      el('div', { class: 'cards' }, ...list.map(([k, v]) => card(v.name, `${Math.round(v.max * 3.6)} km/h · acceleration ${v.acc} · handling ${v.turn}`, () => { settings.vehicle[role] = k; store.set('patwal', settings); garage(role); }, settings.vehicle[role] === k ? 'sel' : ''))),
      btn('Back', mainMenu));
  }
  function settingsScreen(back) {
    const save = (k, v) => { settings[k] = v; store.set('patwal', settings); if (audio) audio.setVolume(settings.volume); };
    const range = (label, k, min, max, step) => el('label', {}, label, el('input', { type: 'range', min, max, step, value: settings[k], oninput: e => save(k, +e.target.value) }));
    const check = (label, k) => { const i = el('input', { type: 'checkbox', onchange: e => save(k, e.target.checked) }); i.checked = settings[k]; return el('label', {}, label, i); };
    screen('Settings', 'Traffic and quality apply from the next start.',
      el('div', { class: 'form' }, range('Volume', 'volume', 0, 1, 0.05), range('Traffic density', 'density', 10, 70, 5),
        check('Subtitles', 'subtitles'), check('Spoken voices (browser Indonesian voice)', 'speech'),
        el('label', {}, 'Graphics', el('select', { onchange: e => save('quality', e.target.value) }, ...['high', 'low'].map(v => { const o = el('option', { value: v }, v); if (settings.quality === v) o.selected = true; return o; })))),
      btn('Back', typeof back === 'function' ? back : mainMenu));
  }
  function pauseMenu() {
    if (!game || game.ended) return;
    paused = true; stopSounds();
    screen('Paused', game.mission ? game.mission.name : 'Free roam',
      el('p', { class: 'sub' }, game.role === 'patwal' ? 'Keys: WASD drive · 1 siren · 2 tot-tot · 3 air horn · 4 loudspeaker · L lights · H horn · R radio · C camera' : 'Keys: WASD drive · H horn · R radio · Q/E indicators · X hazards · C camera'),
      el('div', { class: 'menu' }, btn('Resume', resume, 'primary'),
        btn('Dispatch ambulance', () => { game.dispatch('ambulance'); resume(); }), btn('Dispatch fire truck', () => { game.dispatch('fire'); resume(); }),
        btn('Settings', () => settingsScreen(pauseMenu)), btn('Restart', () => start(lastConfig)), btn('Main menu', mainMenu)));
  }
  function resume() { paused = false; $('screen').hidden = true; last = performance.now(); if (audio) audio.ctx.resume(); }
  function stopSounds() { clearTimeout(annT); clearTimeout(endT); if (audio) for (const k of Object.keys(audio.active)) audio.hold(k, null); if (window.speechSynthesis) speechSynthesis.cancel(); }

  function initAudio() {
    if (!audio) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) audio = PW.makeAudio(new AC(), { volume: settings.volume, panning: 'HRTF' }); }
    if (audio) audio.ctx.resume();
  }
  function idVoice() { return window.speechSynthesis && speechSynthesis.getVoices().find(v => /^id/i.test(v.lang)); }
  // Browser speech cannot be routed through 3D nodes, so only its loudness follows distance.
  function speak(text, pitch, rate, volume) {
    const v = idVoice(); if (!settings.speech || !v || speechSynthesis.speaking) return false;
    const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.pitch = PW.clamp(pitch, 0.5, 2); u.rate = rate; u.volume = PW.clamp(volume * settings.volume, 0, 1);
    speechSynthesis.speak(u); return true;
  }
  let inside = false, annT, endT;
  function subtitle(who, text, kind) {
    if (!settings.subtitles) return;
    const box = $('subs'); const line = el('div', { class: 'sub-line ' + kind }, el('b', {}, who + ': '), text);
    box.append(line); while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => line.remove(), 4500);
  }
  function wire(bus) {
    bus.on('radio', m => { app.heard.push(['radio', m.text]); $('radioLast').textContent = m.who + ': ' + m.text; $('radioDot').classList.add('on'); clearTimeout(app.rt); app.rt = setTimeout(() => $('radioDot').classList.remove('on'), 2500); if (audio && game) audio.shot('radio', game.player.x, game.player.z, { level: 0.08 }); });
    bus.on('speech', e => { app.heard.push(['speech', e.text]); subtitle(e.persona.name, e.text, 'npc'); if (!audio) return; const said = speak(e.text, e.persona.pitch, e.persona.rate, e.gain * (inside ? 0.6 : 1)); if (!said) audio.shot('speech', e.x, e.z, { level: 0.5, inside, pitch: e.persona.pitch, rate: e.persona.rate, syllables: e.text.length / 3 }); });
    bus.on('announce', a => { app.heard.push(['announce', a.text]); subtitle('TOA', a.text, 'toa'); if (!audio) return; const said = !!idVoice() && settings.speech; audio.shot('toa', a.x, a.z, { level: 0.6, inside, own: true, syllables: a.text.length / 3, chimeOnly: said }); if (said) { speechSynthesis.cancel(); annT = setTimeout(() => speak(a.text, 0.9, 1, inside ? 0.6 : 1), 350); } });
    bus.on('sound', s => { if (audio) audio.shot(s.name, s.x, s.z, { own: s.own, inside, level: s.name === 'whistle' ? 0.25 : 0.3 }); });
    bus.on('penalty', p => toast(p.text));
    bus.on('mission_end', r => endT = setTimeout(() => {
      paused = true; stopSounds();
      screen(r.failed ? 'Mission failed' : 'Mission complete', `Score ${r.score}/100 · ${Math.round(r.time)} s · comfort ${Math.round(r.stats.comfort)} · reputation ${Math.round(r.stats.reputation)} · collisions ${r.stats.collisions}`,
        el('div', { class: 'row' }, btn('Retry', () => start(lastConfig), 'primary'), btn('Main menu', mainMenu)));
    }, 600));
  }
  let toastT;
  function toast(t) { const n = $('toast'); n.textContent = t; n.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => n.hidden = true, 2200); }

  function start(cfg) {
    lastConfig = cfg; initAudio(); stopSounds();
    if (view) { view.dispose(); view = null; }
    const bus = PW.makeBus(); wire(bus);
    clearTimeout(toastT); $('toast').hidden = true;
    inside = false;
    $('subs').innerHTML = ''; $('radioLast').textContent = ''; app.heard.length = 0;
    game = PW.makeGame(Object.assign({ density: settings.density, bus, seed: (Date.now() % 100000) || 1 }, cfg));
    // the opening radio call was emitted during construction
    if (game.radio.length) $('radioLast').textContent = game.radio[game.radio.length - 1].who + ': ' + game.radio[game.radio.length - 1].text;
    const old = $('view'), canvas = old.cloneNode(); old.replaceWith(canvas);
    try {
      view = PW.makeRenderer(canvas, game, settings.quality);
      view.resize(innerWidth, innerHeight);
    } catch (error) {
      console.error(error);
      running = false;
      $('hud').hidden = true;
      screen('Tampilan 3D gagal dimuat', 'Periksa dukungan WebGL dan akselerasi grafis browser.', btn('Main menu', mainMenu));
      return;
    }
    camMode = 0; paused = false; running = true;
    $('screen').hidden = true; $('hud').hidden = false; $('radioMenu').hidden = true; $('toaMenu').hidden = true;
    const patwal = game.role === 'patwal';
    document.body.dataset.role = game.role;
    $('role').textContent = patwal ? 'PATWAL OFFICER' : 'VIP DRIVER';
    $('toaMenu').replaceChildren(...(patwal ? PW.ANNOUNCEMENTS.map(a => btn(a.text + (a.effect === 'rude' ? '  (rude: costs reputation)' : ''), () => { game.announce(a.id); $('toaMenu').hidden = true; })) : []));
    $('radioMenu').replaceChildren(...game.radioOptions().map(o => btn(o[1], () => { game.radioSend(o[0]); $('radioMenu').hidden = true; })));
    last = performance.now(); acc = 0;
  }

  const actions = {
    siren: () => game.setSiren(), tot: () => game.shortSiren(), lights: () => game.toggleLights(),
    toa: () => { if (game.role === 'patwal') { $('toaMenu').hidden = !$('toaMenu').hidden; $('radioMenu').hidden = true; } },
    radio: () => { $('radioMenu').hidden = !$('radioMenu').hidden; $('toaMenu').hidden = true; },
    camera: () => camMode = (camMode + 1) % 3, pause: pauseMenu,
    left: () => game.indicator = game.indicator === -1 ? 0 : -1, right: () => game.indicator = game.indicator === 1 ? 0 : 1, hazard: () => game.hazard = !game.hazard
  };
  const keymap = { Digit1: 'siren', Digit2: 'tot', KeyL: 'lights', Digit4: 'toa', KeyR: 'radio', KeyC: 'camera', Escape: 'pause', KeyP: 'pause', KeyQ: 'left', KeyE: 'right', KeyX: 'hazard' };
  app.act = a => { if (game && running && !paused) actions[a](); };

  function input() {
    const k = c => keys[c] || false, t = n => touch[n] || false;
    return {
      gas: (k('KeyW') || k('ArrowUp') || t('gas')) ? 1 : 0, brake: (k('KeyS') || k('ArrowDown') || k('Space') || t('brake')) ? 1 : 0,
      steer: (k('KeyA') || k('ArrowLeft') || t('left') ? 1 : 0) - (k('KeyD') || k('ArrowRight') || t('right') ? 1 : 0),
      airhorn: !!(k('Digit3') || t('airhorn')), horn: !!(k('KeyH') || t('horn'))
    };
  }
  function sounds() {
    if (!audio) return;
    const p = game.player, own = { own: true, inside };
    audio.hold('siren', game.siren !== 'off' ? game.siren : null, p.x, p.z, Object.assign({ level: 0.16 }, own));
    audio.hold('air', game.airhorn ? 'airhorn' : null, p.x, p.z, Object.assign({ level: 0.35 }, own));
    audio.hold('horn', game.horn ? 'horn' : null, p.x, p.z, Object.assign({ level: 0.2 }, own));
    const ids = new Set();
    for (const v of game.ai) if (v.siren) { ids.add('em' + v.id); audio.hold('em' + v.id, v.cls === 'fire' ? 'hilo' : 'wail', v.x, v.z, { level: 0.2, inside }); }
    if (game.role === 'vip' && game.convoy[0] && game.convoy[0].speed > 0.5) { const l = game.convoy[0]; audio.hold('lead', 'yelp', l.x, l.z, { level: 0.07, inside }); } else audio.hold('lead', null);
    for (const k of Object.keys(audio.active)) if (k.startsWith('em') && !ids.has(k)) audio.hold(k, null);
    const c = view.camera, d = new THREE.Vector3(); c.getWorldDirection(d);
    audio.listener(c.position.x, c.position.z, Math.atan2(d.x, d.z), c.position.y);
  }
  const map = () => {
    const cv = $('map'), q = cv.getContext('2d'), k = cv.width / (PW.World.S * 4 + 30), X = v => (v + 15) * k, p = game.player;
    q.clearRect(0, 0, cv.width, cv.height); q.strokeStyle = '#7d8590'; q.lineWidth = 3;
    for (let i = 0; i < 5; i++) { q.beginPath(); q.moveTo(X(i * 90), X(0)); q.lineTo(X(i * 90), X(360)); q.moveTo(X(0), X(i * 90)); q.lineTo(X(360), X(i * 90)); q.stroke(); }
    if (game.mission) { q.strokeStyle = '#35e08a'; q.beginPath(); game.mission.route.forEach((n, i) => q[i ? 'lineTo' : 'moveTo'](X(n[0] * 90), X(n[1] * 90))); q.stroke(); }
    const dot = (o, c, r) => { q.fillStyle = c; q.beginPath(); q.arc(X(o.x), X(o.z), r, 0, 7); q.fill(); };
    game.officers.forEach(o => dot(o, '#c6f23a', 3)); game.convoy.forEach(o => dot(o, '#fff', 3));
    game.ai.filter(v => v.siren).forEach(o => dot(o, '#ff4040', 4)); dot(p, '#35b5ff', 5);
  };
  // the map is drawn north-up with x to the right; flip so that driving left looks left
  function hud(v) {
    $('speed').textContent = Math.round(Math.abs(game.player.speed) * 3.6) + (game.player.speed < -0.2 ? ' R' : '');
    $('camera').textContent = 'Camera: ' + v.name;
    let obj = 'Free roam. ' + (game.role === 'patwal' ? 'Patrol the city.' : 'Drive and obey signals.');
    if (game.mission) {
      const wp = game.waypoint(), p = game.player, rel = Math.atan2(Math.sin(Math.atan2(wp.x - p.x, wp.z - p.z) - p.h), Math.cos(Math.atan2(wp.x - p.x, wp.z - p.z) - p.h));
      const arrow = Math.abs(rel) < 0.5 ? '↑' : Math.abs(rel) > 2.4 ? '↓' : rel > 0 ? '←' : '→';
      const gap = game.convoy[0] ? Math.round(PW.dist(game.convoy[0], p)) : 0;
      obj = `${arrow} ${game.mission.name} · ${Math.round(PW.dist(wp, p))} m · ${game.role === 'vip' ? 'gap to escort ' + gap + ' m (8–30)' : 'VIP ' + gap + ' m behind (under 30)'}`;
      if (game.holdT > 0) obj = 'HOLD: stop for the priority vehicle';
    }
    $('objective').textContent = obj;
    $('traffic').textContent = game.trafficInfo;
    $('status').textContent = game.role === 'patwal'
      ? `Siren: ${game.siren.toUpperCase()} · Lights: ${game.lights ? 'ON' : 'OFF'} · TOA: ${game.loudBusy > 0 ? 'SPEAKING' : 'READY'} · Reputation ${Math.round(game.stats.reputation)}`
      : `Comfort ${Math.round(game.stats.comfort)} · Reputation ${Math.round(game.stats.reputation)} · ${game.hazard ? 'Hazards ON' : game.indicator < 0 ? '← Indicator' : game.indicator > 0 ? 'Indicator →' : 'Indicators off'}`;
    $('sirenBtn').classList.toggle('on', game.siren !== 'off');
    map();
  }
  function loop(now) {
    requestAnimationFrame(loop);
    if (!running || !game) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!paused) { acc += dt; while (acc >= 1 / 30) { game.step(1 / 30, input()); acc -= 1 / 30; } }
    const v = view.frame(camMode, game.time); inside = v.inside;
    if (!paused) sounds();
    hud(v);
  }

  addEventListener('keydown', e => {
    if (!running) return;
    if (/^(Arrow|Space)/.test(e.code) && !paused) e.preventDefault();
    keys[e.code] = true;
    if (!e.repeat && keymap[e.code]) { if (keymap[e.code] === 'pause' && paused && !game.ended) resume(); else app.act(keymap[e.code]); }
  });
  addEventListener('keyup', e => keys[e.code] = false);
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; for (const k in touch) touch[k] = false; });
  addEventListener('resize', () => view && view.resize(innerWidth, innerHeight));
  addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-hold]').forEach(b => {
      const n = b.dataset.hold, set = v => e => { e.preventDefault(); touch[n] = v; b.classList.toggle('down', v); };
      b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); set(true)(e); });
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, set(false));
      b.addEventListener('contextmenu', e => e.preventDefault());
    });
    document.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => { app.act(b.dataset.act); b.blur(); }));
    mainMenu(); requestAnimationFrame(loop);
  });
})(globalThis.PW = globalThis.PW || {});
