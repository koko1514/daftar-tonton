# Daftar Tonton

<p align="center">
  <img src=".github/banner.svg" alt="Daftar Tonton. Mengingat sampai mana Anda menonton." width="100%">
</p>

<p align="center">
  <a href="https://github.com/koko1514/daftar-tonton/releases/latest"><img src=".github/unduh.svg" alt="Unduh untuk Windows" height="42"></a>
</p>

[English](README.md) · **Bahasa Indonesia**

Aplikasi desktop Windows untuk mencatat film dan series yang sedang ditonton, ingin ditonton, dan sudah selesai. Cover dan jumlah episodenya diambil dari [TMDB](https://www.themoviedb.org/).

![Daftar "Sedang ditonton" dengan cover, progres episode, dan catatan pada judul yang disorot](docs/images/sedang-ditonton.png)

<sub>Semua judul dan cover di screenshot ini fiktif.</sub>

## Kenapa dibuat

Saya sering berhenti di tengah episode, mengikuti beberapa series sekaligus, lalu lupa sudah sampai mana. Saya ingin ada satu tempat di laptop sendiri yang mengingatnya.

## Fitur

- **Tambah lewat judul.** Cari di TMDB, lalu cover, tahun, dan negara asalnya terisi. Judul juga bisa ditambahkan manual dengan cover sendiri.
- **Jumlah episode asli.** "+ Episode" berhenti di episode terakhir, lalu menawarkan season berikutnya.
- **Penanda menit.** Catat menit terakhir, misalnya 15:20, dan simpan catatan yang muncul saat cover disorot.
- **Bintang prioritas.** Judul berbintang selalu di atas Watchlist.
- **Urutkan dan kelompokkan.** Urutkan menurut judul, tahun rilis, atau perubahan terakhir. Kelompokkan menurut negara asal atau jenis.
- **Bisa tanpa internet.** Daftar dan cover yang tersimpan tetap bisa dibuka.
- **Data di folder sendiri.** Semuanya disimpan di komputer, di folder yang Anda pilih.
- **Cadangan otomatis.** Setelah folder cadangan dipilih, aplikasi menyimpan salinan lengkap seminggu sekali dan mempertahankan empat yang terbaru.

| Watchlist dengan bintang | Dikelompokkan menurut asal | Menambah judul |
|---|---|---|
| ![Watchlist dengan dua judul berbintang di awal](docs/images/watchlist.png) | ![Watchlist yang hanya menampilkan judul Korea, tema terang](docs/images/kelompok.png) | ![Hasil pencarian dengan cover](docs/images/tambah-judul.png) |

## Memasang

1. Unduh file `Daftar-Tonton-Setup` terbaru dari [Releases](../../releases/latest), lalu jalankan.
2. Windows mungkin menampilkan "Windows protected your PC" karena installer-nya belum punya tanda tangan digital. Pilih **More info**, lalu **Run anyway**.
3. Saat pertama dibuka, pilih folder untuk menyimpan daftar.
4. Untuk mencari judul, buat API key TMDB gratis lalu tempel di **Pengaturan**. Tanpa key, judul tetap bisa ditambahkan manual.

**Cadangan:** aktifkan lewat **Pengaturan > Cadangan otomatis**. Cara memulihkannya tertulis di folder cadangan. API key tidak ikut, karena dienkripsi untuk akun Windows Anda dan disimpan di tempat lain.

## Teknologi

<p>
  <img src=".github/tools/electron.svg" alt="Electron" height="36">
  <img src=".github/tools/react.svg" alt="React" height="36">
  <img src=".github/tools/typescript.svg" alt="TypeScript" height="36">
  <img src=".github/tools/vite.svg" alt="Vite" height="36">
  <img src=".github/tools/sqlite.svg" alt="SQLite" height="36">
  <img src=".github/tools/playwright.svg" alt="Playwright" height="36">
</p>

| Bagian | Teknologi |
|---|---|
| Kerangka desktop | Electron |
| Tampilan | React, TypeScript, Vite |
| Penyimpanan | SQLite, lewat `node:sqlite` bawaan Node |
| Pengujian | Vitest untuk unit, Playwright untuk aplikasi utuh |
| Installer | electron-builder (NSIS) |

Alasan pemilihan teknologi ada di [ADR-001](docs/ADR-001-aplikasi-pencatat-film.md).

## Mengembangkan

Butuh Windows dan Node.js 22.13 atau lebih baru.

| Perintah | Fungsi |
|---|---|
| `npm install` | Memasang paket |
| `npm run dev` | Menjalankan dengan muat ulang otomatis |
| `npm test` | Menjalankan unit test |
| `npm run build && node tests/e2e.mjs` | Menguji aplikasi utuh dengan TMDB tiruan |
| `npm run build && npm run screenshots` | Membuat ulang screenshot (butuh Microsoft Edge) |
| `npm run dist` | Membuat installer di `dist/` |

## Cara pembuatannya

Saya menentukan masalahnya, memilih fitur dan teknologinya, dan menyempurnakannya lewat pemakaian sehari-hari. Kodenya ditulis dengan Claude, asisten AI, di bawah arahan saya.

## Riwayat versi

Perubahan tiap versi ada di [CHANGELOG.md](CHANGELOG.md) (dalam bahasa Inggris).

## Rencana

- Mengubah daftar dari HP. Rancangannya ada di [ADR-002](docs/ADR-002-sinkronisasi-laptop-dan-hp.md).

## Kredit dan lisensi

Produk ini memakai API TMDB, tetapi tidak didukung atau disertifikasi oleh TMDB.

Kodenya dirilis dengan [lisensi MIT](LICENSE). Logo TMDB adalah milik TMDB dan tidak termasuk dalam lisensi itu.
