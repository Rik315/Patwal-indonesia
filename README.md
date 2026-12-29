# PATWAL INDONESIA

Prototype simulasi berkendara dan pengawalan 3D berbasis browser dengan konteks lalu lintas Indonesia.

## Mainkan versi tester

Unduh [index.html](https://raw.githubusercontent.com/Rik315/Patwal-indonesia/main/dist/index.html) dan buka di browser dengan WebGL. Pilih **Choose Role**, pilih peran dan misi, lalu tekan **Start**. Gunakan tombol **Camera** untuk berganti sudut pandang. Panduan uji tersedia di [TESTING.md](TESTING.md).

## Persyaratan pengembangan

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

Buka `dist/index.html` di browser. Jalankan `npm run dev` untuk membuka server lokal di http://127.0.0.1:4173. Muat ulang halaman untuk membangun ulang game.

## Pengujian

Jalankan pengujian simulasi dan build:

```bash
npm test
```

Jalankan pengujian simulasi saja:

```bash
npm run test:sim
```

Pengujian browser memerlukan Python dengan Playwright. Atur `CHROME_BIN` untuk memakai Chrome lokal atau instal Chromium seperti berikut.

```bash
python3 -m pip install playwright==1.51.0
python3 -m playwright install chromium
npm run build
npm run test:browser
```

GitHub Actions menjalankan instalasi dependency, test otomatis, verifikasi HTML hasil build, serta uji Chrome pada push ke branch utama/perbaikan serta pull request ke `main`.

## Spesifikasi teknis versi tester

- Target desktop dan browser seluler dengan input keyboard dan sentuh. Simulasi berjalan pada langkah tetap 1/30 detik. Renderer Three.js menggunakan WebGL.
- Perangkat dengan pointer utama kasar memakai preset low dan 20 kendaraan. Desktop memakai high dan 40 kendaraan. Pilihan tersimpan di Settings dan berlaku saat sesi berikutnya.
- Patwal memiliki kamera Chase, Cockpit dan Drone. VIP memiliki Cockpit, Passenger seat dan Chase.
- Target visual realistis. Versi tester menggunakan geometri prosedural dengan roda silinder dan detail pelek pada preset high.
- Build mandiri menyematkan seluruh modul dan Three.js. Setiap perubahan sumber yang memengaruhi game harus disertai hasil `npm run build`.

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
