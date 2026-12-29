# PATWAL INDONESIA

Prototype simulasi berkendara dan pengawalan 3D berbasis browser dengan konteks lalu lintas Indonesia.

## Persyaratan

- Node.js 20 atau lebih baru
- npm
- Browser modern dengan dukungan WebGL

## Menjalankan proyek

Install dependency:

```bash
npm ci
```

Build game menjadi satu file HTML:

```bash
npm run build
```

Buka `dist/index.html` di browser. Untuk pengembangan, jalankan ulang build setelah mengubah modul di `src/`.

## Pengujian

Jalankan seluruh pengujian otomatis:

```bash
npm test
```

Jalankan pengujian simulasi saja:

```bash
npm run test:sim
```

Pengujian browser opsional (memerlukan Python, Playwright, dan Google Chrome yang dapat dijalankan):

```bash
npm run test:browser
```

GitHub Actions menjalankan instalasi dependency, test otomatis, dan production build pada push ke branch utama/perbaikan serta pull request ke `main`.

## Kontrol

- WASD / tombol panah: berkendara
- Space: rem
- C: ganti kamera
- R: radio
- H: klakson
- Esc: jeda

Patwal: 1 sirene, 2 tot-tot, 3 air horn (tahan), 4 pengeras suara, L lampu.
VIP: Q / E sein, X hazard. Tombol layar mendukung kontrol sentuh.

## Fitur prototipe saat ini

- Dua peran: petugas Patwal dan pengemudi VIP
- Kendaraan, kamera, objektif, radio, dan HUD sesuai peran
- Tiga misi dan mode berkendara bebas
- Lalu lintas kiri, lampu lalu lintas, dan kendaraan yang memberi jalan
- Petugas pengatur lalu lintas, ambulans, dan mobil pemadam
- Dialog NPC dan audio sintetis

## Batasan yang diketahui

- Visual kendaraan dan kota masih low-poly; kota menggunakan grid 5×5.
- Konvoi mengikuti jejak kendaraan pemimpin dan belum menghindari rintangan secara mandiri.
- Tabrakan dan fisika berkendara masih disederhanakan.
- Pengujian browser lintas perangkat memerlukan lingkungan browser tersendiri; belum membuktikan performa di semua ponsel fisik.
- Audio masih berupa placeholder sintetis.

## Struktur utama

- `src/`: logika simulasi, dunia, kendaraan, audio, renderer, dan UI
- `test/`: pengujian simulasi dan browser
- `build.js`: bundler sederhana untuk menghasilkan `dist/index.html`
- `dist/`: hasil build yang dapat dibuka di browser

## Mengganti sampel audio

Gunakan `engine.setSample(name, audioBuffer)` di `src/audio.js` untuk mengganti sampel. Pastikan rekaman memiliki izin penggunaan yang sesuai.
