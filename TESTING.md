# PATWAL INDONESIA — Panduan Tester

Status: kandidat pengujian internal, bukan rilis final.

## Tujuan

Memeriksa apakah prototipe dapat dibuka, dimainkan, dan diuji pada desktop serta perangkat sentuh. CI menguji Chrome pada empat ukuran layar dengan keyboard dan emulasi sentuh. Gunakan daftar di bawah untuk uji perangkat fisik.

## Menjalankan build lokal

Persyaratan: Node.js 20+ dan npm.

```bash
npm ci
npm test
npm run build
```

Buka `dist/index.html` di browser berbasis Chromium atau Firefox. Jika browser membatasi file lokal, jalankan server statis dari root proyek:

```bash
npm run dev
```

Lalu buka alamat lokal yang ditampilkan.

## Skenario uji manual

### A. Menu dan konfigurasi
- [ ] Menu utama tampil tanpa error.
- [ ] Halaman Choose Role menampilkan Patwal Officer dan VIP Driver.
- [ ] Garage dapat mengganti kendaraan default untuk tiap peran.
- [ ] Mission Control membuka daftar misi.
- [ ] Settings dapat mengubah volume, subtitle, density, dan quality.
- [ ] Kembali ke menu tidak meninggalkan suara atau simulasi yang berjalan.

### B. Peran Patwal
- [ ] Pilih Patwal Officer dan mulai misi.
- [ ] Kendaraan bergerak, mengerem, dan berbelok.
- [ ] Sirene, lampu, tot-tot, klakson, air horn, radio, dan pengeras suara merespons.
- [ ] Kendaraan lalu lintas memberi jalan ketika sirene aktif.
- [ ] Kamera dapat diganti selama permainan.
- [ ] Pause menghentikan waktu simulasi.

### C. Peran VIP
- [ ] Pilih VIP Driver dan mulai misi.
- [ ] Kendaraan VIP dapat dikemudikan.
- [ ] Konvoi Patwal terlihat dan mengikuti rute.
- [ ] Sein dan hazard berfungsi.
- [ ] Radio, kamera, dan pause berfungsi.
- [ ] Kontrol khusus Patwal tidak tampil pada peran VIP.

### D. Misi dan dunia
- [ ] Coba misi Balai Kota.
- [ ] Coba misi Bandara.
- [ ] Coba misi Rumah Sakit.
- [ ] Periksa lalu lintas kiri, lampu lalu lintas, dan petugas pengatur jalan.
- [ ] Periksa ambulans dan mobil pemadam melalui pause/dispatch.
- [ ] Periksa dialog/subtitle NPC.

### E. Perangkat dan tampilan
Uji minimal:
- [ ] Desktop 1280×720 dengan keyboard.
- [ ] Ponsel 390×844 dengan layar sentuh.
- [ ] Ponsel posisi landscape.
- [ ] Tablet atau jendela kecil.
- [ ] Tombol tidak terpotong atau saling menutupi.
- [ ] Tidak ada error JavaScript di console.
- [ ] Performa tetap dapat dimainkan pada quality low dan density rendah.

## Format laporan bug

Untuk setiap temuan, sertakan:
1. Perangkat, OS, browser, dan ukuran layar.
2. Peran, kendaraan, misi, dan quality setting.
3. Langkah untuk mengulang masalah.
4. Hasil yang diharapkan dan hasil yang terjadi.
5. Screenshot/video dan pesan console jika tersedia.
6. Tingkat dampak: blocker, major, minor, atau cosmetic.

## Batasan yang perlu diketahui tester

- Ini masih prototipe simulasi, bukan simulator kendaraan berskala penuh.
- Geometri kendaraan dan kota masih dibuat dari primitive 3D; belum memakai model kendaraan detail hasil pemindaian/asset final.
- Kota berupa grid kecil, bukan replika kota Indonesia tertentu.
- Fisika kendaraan disederhanakan dan belum setara simulator balap.
- Kendaraan konvoi belum memiliki perencanaan jalur mandiri untuk menghindari semua rintangan.
- Audio masih sintetis/placeholder.
- Pengujian CI berjalan di lingkungan virtual; hasilnya bukan jaminan performa pada semua perangkat fisik.

## Kriteria penerimaan kandidat tester

- `npm ci` berhasil.
- `npm test` lulus.
- `npm run build` menghasilkan `dist/index.html`.
- GitHub Actions lulus.
- Skenario manual A–E dijalankan dan bug blocker/major dicatat sebelum perluasan fitur.
