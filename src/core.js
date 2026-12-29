(function (PW) {
  PW.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  PW.dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  PW.rng = function (seed) {
    let s = seed >>> 0 || 1;
    const f = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.int = n => Math.floor(f() * n);
    f.pick = a => a[Math.floor(f() * a.length)];
    return f;
  };
  PW.makeBus = function () {
    const m = {};
    return {
      on(e, fn) { (m[e] = m[e] || []).push(fn); },
      emit(e, d) { (m[e] || []).forEach(fn => fn(d)); }
    };
  };
  PW.PRIORITY = { fire: 1, ambulance: 2, convoy: 4, civil: 9 };

  PW.VEHICLES = {
    moge:   { role: 'patwal', name: 'Moge Patwal (motorcycle)', kind: 'moto', len: 2.3, wid: 0.9, max: 30, acc: 11, turn: 2.3, color: 0x1f4fbf },
    sedanP: { role: 'patwal', name: 'Sedan Patwal', kind: 'sedan', len: 4.6, wid: 1.9, max: 27, acc: 9, turn: 1.9, color: 0xf2f2f2 },
    suvP:   { role: 'patwal', name: 'SUV Patwal', kind: 'suv', len: 4.8, wid: 2.0, max: 25, acc: 8, turn: 1.7, color: 0x243b63 },
    sedanV: { role: 'vip', name: 'Sedan Eksekutif', kind: 'sedan', len: 5.0, wid: 1.9, max: 23, acc: 6.5, turn: 1.7, color: 0x101114 },
    suvV:   { role: 'vip', name: 'SUV Dinas', kind: 'suv', len: 4.9, wid: 2.0, max: 22, acc: 6, turn: 1.55, color: 0x1b1d22 },
    mpvV:   { role: 'vip', name: 'MPV Premium', kind: 'mpv', len: 4.9, wid: 1.9, max: 21, acc: 5.5, turn: 1.6, color: 0xc9ccd1 }
  };
  PW.VIPS = [
    { id: 'darma', name: 'Bapak Darmawan', title: 'Duta Rempah (fictional)', cars: ['sedanV', 'suvV'], patience: 1.0 },
    { id: 'kirana', name: 'Ibu Kirana', title: 'Ketua Dewan Layang-Layang (fictional)', cars: ['mpvV', 'sedanV'], patience: 1.3 },
    { id: 'bagus', name: 'Bapak Bagus', title: 'Komisaris Kopi Nasional (fictional)', cars: ['suvV', 'mpvV'], patience: 0.7 }
  ];
  PW.MISSIONS = [
    { id: 'balai', name: 'Antar ke Balai Kota', desc: 'Short city escort with two controlled intersections.', route: [[0, 2], [1, 2], [2, 2], [2, 3], [3, 3]], par: 80 },
    { id: 'bandara', name: 'Kejar Jadwal Bandara', desc: 'Long run across town.', route: [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2], [3, 2], [3, 3], [4, 3], [4, 4]], par: 150 },
    { id: 'rs', name: 'Kunjungan Rumah Sakit', desc: 'Route shared with ambulances. Give them priority.', route: [[4, 2], [3, 2], [2, 2], [1, 2], [1, 1], [0, 1]], par: 100 }
  ];
  PW.ANNOUNCEMENTS = [
    { id: 'jalan', text: 'Mohon berikan jalan, kendaraan pengawalan.', effect: 'yield' },
    { id: 'darurat', text: 'Perhatian, ada kendaraan darurat.', effect: 'yield' },
    { id: 'halang', text: 'Mohon tidak menghalangi jalur.', effect: 'yield' },
    { id: 'ambulans', text: 'Silakan memberikan jalan kepada ambulans.', effect: 'yield' },
    { id: 'kasar', text: 'Bodo amat gua ngga mau kasih jalan', effect: 'rude' }
  ];
})(globalThis.PW = globalThis.PW || {});
