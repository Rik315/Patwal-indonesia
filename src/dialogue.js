(function (PW) {
  PW.PERSONAS = [
    { name: 'Bu Tini', pitch: 1.35, rate: 1.05 }, { name: 'Mas Ojol', pitch: 1.0, rate: 1.15 },
    { name: 'Bang Jago', pitch: 0.75, rate: 1.0 }, { name: 'Pak Haji', pitch: 0.65, rate: 0.85 },
    { name: 'Mbak Kantoran', pitch: 1.25, rate: 1.0 }, { name: 'Anak Kos', pitch: 1.1, rate: 1.2 }
  ];
  PW.LINES = {
    convoy: ['Rombongan siapa lagi nih?', 'Waduh, panjang banget rombongannya.', 'Gaji lu aja dari pajak gue!', 'Wih, ada pengawalan, minggir dikit.', 'Lewat mana lagi tuh bapaknya?'],
    lights: ['Eh, ada polisi tuh.', 'Lampunya nyala, ada apa ya?', 'Santai, cuma patroli kayaknya.'],
    congestion: ['Sabar dong, kita juga macet!', 'Aduh, kapan jalan lagi ini?', 'Macet mulu, telat nih gue.', 'Udah setengah jam, masih di sini aja.'],
    ambulance: ['Kasih jalan, ada ambulans!', 'Pak, minggir dulu!', 'Ayo minggir, ada orang sakit!'],
    fire: ['Damkar lewat! Buka jalan!', 'Minggir, ada pemadam!', 'Ya Allah, kebakaran di mana itu?'],
    danger: ['Pelan-pelan, Pak!', 'Woi, hati-hati dong!', 'Astaga, hampir keserempet!'],
    crash: ['Aduh, kendaraan saya!', 'Lho, ditabrak! Tanggung jawab, Pak!'],
    comply: ['Iya, iya, Pak, saya minggir.', 'Siap, Pak, sebentar.', 'Sabar, Pak, lagi cari celah.'],
    rude: ['Lho, kok ngomongnya gitu, Pak?', 'Rekam, rekam! Viralin aja!', 'Petugas kok begitu sih.'],
    officer: ['Tunggu aba-aba Pak Polisi dulu.', 'Priitnya udah bunyi, stop dulu.']
  };
  const CFG = { global: 2.5, category: 9, speaker: 14, line: 25, range: 40 };
  PW.makeDialogue = function (bus, rng) {
    let now = 0, lastAny = -99;
    const cat = {}, spk = {}, line = {};
    return {
      CFG,
      step(dt) { now += dt; },
      // returns the spoken event, or null when suppressed
      trigger(category, speaker, listener, chance) {
        const d = PW.dist(speaker, listener);
        if (d > CFG.range) return null;
        if (now - lastAny < CFG.global) return null;
        if (now - (cat[category] ?? -99) < CFG.category) return null;
        if (now - (spk[speaker.id] ?? -99) < CFG.speaker) return null;
        if (chance != null && rng() > chance) return null;
        const free = PW.LINES[category].filter(t => now - (line[t] ?? -99) >= CFG.line);
        if (!free.length) return null;
        const text = rng.pick(free);
        const persona = PW.PERSONAS[Math.abs(hash(speaker.id)) % PW.PERSONAS.length];
        lastAny = cat[category] = spk[speaker.id] = line[text] = now;
        const ev = { category, text, persona, x: speaker.x, z: speaker.z, distance: d, gain: 1 - d / (CFG.range * 1.2), t: now };
        bus.emit('speech', ev);
        return ev;
      }
    };
  };
  function hash(s) { s = String(s); let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; }
})(globalThis.PW = globalThis.PW || {});
