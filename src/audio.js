(function (PW) {
  // Every sound is synthesized here (no recordings). Replace any of them with
  // engine.setSample(name, AudioBuffer); names: wail yelp hilo tot airhorn horn whistle radio toa speech
  PW.makeAudio = function (ctx, opt) {
    opt = opt || {};
    const master = ctx.createGain(); master.gain.value = opt.volume ?? 0.7; master.connect(ctx.destination);
    const samples = {};
    function panner(x, z) {
      const p = ctx.createPanner();
      p.panningModel = opt.panning || 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 7; p.rolloffFactor = 1.1; p.maxDistance = 250;
      move(p, x, z); return p;
    }
    function move(p, x, z) { if (p.positionX) { p.positionX.value = x; p.positionY.value = 1.5; p.positionZ.value = z; } else p.setPosition(x, 1.5, z); }
    // source -> gain -> muffle(lowpass) -> panner -> master
    function chain(x, z, level) {
      const gain = ctx.createGain(), muffle = ctx.createBiquadFilter(), pan = panner(x, z);
      gain.gain.value = level; muffle.type = 'lowpass'; muffle.frequency.value = 18000;
      gain.connect(muffle); muffle.connect(pan); pan.connect(master);
      return { gain, muffle, pan, nodes: [gain, muffle, pan] };
    }
    function setInside(c, inside, own) {
      c.muffle.frequency.value = inside ? (own ? 1100 : 1800) : 18000;
      c.mute = inside ? (own ? 0.6 : 0.7) : 1;
    }
    function osc(type, f, to, t0, t1) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(t0); if (t1) o.stop(t1); return o; }
    function lfo(type, rate, depth, param, t0) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = rate; g.gain.value = depth; o.connect(g); g.connect(param); o.start(t0); return o; }
    function playSample(name, to, loop, t0) { const s = ctx.createBufferSource(); s.buffer = samples[name]; s.loop = loop; s.connect(to); s.start(t0); return s; }
    function loop(name, to) {
      const t = ctx.currentTime;
      if (samples[name]) return [playSample(name, to, true, t)];
      if (name === 'wail' || name === 'yelp' || name === 'hilo') {
        const o = osc(name === 'hilo' ? 'square' : 'sawtooth', name === 'hilo' ? 800 : 950, to, t);
        const m = name === 'wail' ? lfo('triangle', 0.28, 380, o.frequency, t) : name === 'yelp' ? lfo('triangle', 3.2, 380, o.frequency, t) : lfo('square', 1.1, 170, o.frequency, t);
        return [o, m];
      }
      if (name === 'airhorn') return [osc('sawtooth', 185, to, t), osc('sawtooth', 233, to, t)];
      if (name === 'horn') return [osc('square', 410, to, t), osc('square', 510, to, t)];
      return [];
    }
    function noise(dur) { const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate), d = b.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823 - 1; } return b; }
    const active = {};
    const engine = {
      ctx, master, active, setSample(n, buf) { samples[n] = buf; },
      setVolume(v) { master.gain.value = v; },
      listener(x, z, h, y) {
        const l = ctx.listener, fx = Math.sin(h), fz = Math.cos(h);
        if (l.positionX) { l.positionX.value = x; l.positionY.value = y || 2; l.positionZ.value = z; l.forwardX.value = fx; l.forwardY.value = 0; l.forwardZ.value = fz; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0; }
        else { l.setPosition(x, y || 2, z); l.setOrientation(fx, 0, fz, 0, 1, 0); }
      },
      // continuous sound identified by key; call every frame, name=null stops it
      hold(key, name, x, z, o) {
        o = o || {};
        let a = active[key];
        if (a && a.name !== name) { a.srcs.forEach(s => s.stop()); a.c.nodes.forEach(n => n.disconnect()); delete active[key]; a = null; }
        if (!name) return null;
        if (!a) { const c = chain(x, z, 0); a = active[key] = { name, c, srcs: loop(name, c.gain), level: o.level ?? 0.25 }; }
        move(a.c.pan, x, z); setInside(a.c, o.inside, o.own); a.c.gain.gain.value = a.level * a.c.mute;
        return a;
      },
      shot(name, x, z, o) {
        o = o || {};
        const t = ctx.currentTime + 0.01, c = chain(x, z, o.level ?? 0.3);
        setInside(c, o.inside, o.own); c.gain.gain.value *= c.mute;
        if (samples[name]) { playSample(name, c.gain, false, t); return c; }
        if (name === 'tot') for (const d of [0, 0.22]) { osc('square', 660, c.gain, t + d, t + d + 0.14); osc('square', 880, c.gain, t + d, t + d + 0.14); }
        if (name === 'horn') { osc('square', 410, c.gain, t, t + 0.35); osc('square', 510, c.gain, t, t + 0.35); }
        if (name === 'whistle') { const w = osc('sine', 2900, c.gain, t, t + 0.55); lfo('square', 28, 160, w.frequency, t).stop(t + 0.55); }
        if (name === 'radio') { const s = ctx.createBufferSource(); s.buffer = noise(0.12); s.connect(c.gain); s.start(t); osc('sine', 1200, c.gain, t + 0.13, t + 0.2); }
        if (name === 'toa' || name === 'speech') {
          // chime for TOA, then a syllable murmur through a formant filter
          const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = name === 'toa' ? 1300 : 900; bp.Q.value = name === 'toa' ? 2.5 : 1.2; bp.connect(c.gain);
          let at = t;
          if (name === 'toa') { osc('sine', 880, c.gain, t, t + 0.15); osc('sine', 660, c.gain, t + 0.16, t + 0.34); at += 0.4; }
          const syl = Math.min(22, o.syllables || 8), base = (name === 'toa' ? 170 : 160) * (o.pitch || 1);
          for (let i = 0; i < syl && !o.chimeOnly; i++) { const s = at + i * 0.14 / (o.rate || 1); const v = osc('sawtooth', base * (1 + ((i * 7) % 5 - 2) * 0.06), bp, s, s + 0.11); v.detune.value = ((i * 13) % 7) * 12; }
        }
        return c;
      }
    };
    return engine;
  };
})(globalThis.PW = globalThis.PW || {});
