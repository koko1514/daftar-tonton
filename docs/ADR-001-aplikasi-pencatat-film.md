# ADR-001: Arsitektur aplikasi desktop pencatat film

**Status:** Accepted
**Tanggal:** 2026-12-17
**Pengambil keputusan:** Pemilik aplikasi

## Konteks

Aplikasi desktop pribadi untuk mencatat film yang sedang ditonton dan yang ingin ditonton. Saat judul dimasukkan, covernya ikut tampil.

Kebutuhan:

- Dua daftar utama: **Sedang ditonton** dan **Ingin ditonton**.
- Cover didapat dari judul, tanpa mencari gambar sendiri.
- Daftar dan cover yang sudah tersimpan tetap bisa dibuka tanpa internet.

Asumsi (belum dikonfirmasi):

- Satu pengguna, satu komputer Windows, tanpa login dan sinkronisasi.
- Pemakaian pribadi, tidak dijual.
- Serial TV juga dicatat, karena "sedang ditonton" sering berarti serial. Serial menyimpan musim dan episode terakhir.
- Ada status ketiga, **Selesai**, supaya film yang tamat tidak harus dihapus.

Kondisi komputer saat ini: Node.js 22, Python 3.13, dan Git terpasang. Rust tidak ada.

## Keputusan

1. **Kerangka aplikasi:** Electron, React, dan TypeScript.
2. **Penyimpanan:** SQLite lokal dan file cover, di folder yang dipilih pengguna saat pertama membuka aplikasi.
3. **Sumber cover:** API TMDB, dengan unggah gambar manual sebagai cadangan.

## Pilihan yang dipertimbangkan

### Kerangka aplikasi

| Aspek | A: Electron | B: Tauri | C: Python + PySide6 |
|---|---|---|---|
| Kerumitan | Rendah | Sedang | Sedang |
| Biaya | Gratis | Gratis | Gratis |
| Kesiapan komputer | Siap (Node ada) | Perlu memasang Rust | Siap (Python ada) |
| Ukuran aplikasi | Besar, sekitar 100 MB atau lebih | Kecil, beberapa MB | Sedang sampai besar |
| Tampilan galeri cover | Mudah (HTML/CSS) | Mudah (HTML/CSS) | Lebih banyak kerja manual |

- **A: Electron.** Bisa langsung dikerjakan dan tampilannya fleksibel. Kekurangannya boros memori dan ukuran.
- **B: Tauri.** Paling ringan. Kekurangannya perlu memasang Rust dan bagian belakangnya ditulis dalam Rust.
- **C: PySide6.** Cukup satu bahasa, Python. Kekurangannya galeri yang rapi lebih lama dibuat.

### Penyimpanan

| Aspek | A: SQLite | B: File JSON | C: Database cloud |
|---|---|---|---|
| Kerumitan | Rendah | Paling rendah | Tinggi |
| Pencarian dan filter | Kuat | Manual | Kuat |
| Risiko data rusak | Rendah | Lebih tinggi bila aplikasi mati saat menyimpan | Rendah |
| Tanpa internet | Ya | Ya | Terbatas |

### Sumber cover

| Aspek | A: TMDB | B: Unggah manual saja |
|---|---|---|
| Cover dari judul | Otomatis | Tidak |
| Film dan serial | Satu pencarian untuk keduanya | Bebas |
| Syarat | API key gratis, hanya nonkomersial, wajib atribusi | Tidak ada |

## Analisis trade-off

- **Electron atau Tauri.** Keunggulan Tauri adalah ukuran, yang kurang penting untuk aplikasi pribadi di satu komputer. Electron dipilih karena tidak menambah bahasa dan alat baru. Jika aplikasi nanti dibagikan luas, Tauri layak ditinjau lagi; antarmuka React sebagian besar bisa dipakai ulang.
- **SQLite atau JSON.** JSON cukup untuk puluhan judul, tetapi SQLite memberi penyimpanan yang lebih aman dan filter dengan tambahan kerja kecil.
- **Ketergantungan pada TMDB.** Judul yang tidak ditemukan atau gangguan layanan tidak boleh menghalangi pencatatan. Karena itu judul selalu bisa disimpan tanpa cover.

## Rancangan

```
Antarmuka (React)
   |  IPC terbatas lewat preload
Proses utama (Electron)
   |-- SQLite: daftar, status, catatan
   |-- Folder covers/: file gambar
   `-- TMDB: pencarian judul dan poster
```

**Alur menambah film**

1. Pengguna mengetik judul.
2. Aplikasi mencari lewat `GET /3/search/multi` setelah jeda ketik singkat, dan hanya menampilkan film dan serial.
3. Hasil tampil dengan cover dan tahun, karena banyak film berjudul sama.
4. Pengguna memilih hasil dan status.
5. Data disimpan dan cover diunduh ke komputer.

Jika internet mati atau judul tidak ditemukan, judul disimpan dengan cover pengganti. Cover bisa dicari atau diunggah nanti.

**Tabel `titles`**

| Kolom | Keterangan |
|---|---|
| `id` | Kunci utama |
| `title`, `year` | Judul dan tahun |
| `media_type` | `movie` atau `tv` |
| `status` | `watching`, `planned`, atau `completed` |
| `season`, `episode` | Progres, khusus serial |
| `notes` | Catatan pribadi |
| `tmdb_id` | Kosong bila dimasukkan manual; unik bersama `media_type` |
| `cover_path`, `cover_source` | Lokasi file; `tmdb` atau `manual` |
| `tmdb_fetched_at` | Kapan data TMDB terakhir diambil |
| `created_at`, `updated_at` | Waktu dibuat dan diubah |

**Keamanan**

- API key dimasukkan lewat halaman Pengaturan, dienkripsi dengan `safeStorage` Electron, dan tidak ditulis di kode.
- `contextIsolation` aktif dan `nodeIntegration` mati. Antarmuka tidak mengakses TMDB atau file secara langsung.

**Aturan TMDB yang memengaruhi rancangan**

- Data tidak boleh disimpan di cache lebih dari 6 bulan. Aplikasi memperbarui data dan cover TMDB sebelum batas itu. Data yang lewat batas karena komputer lama offline dihapus, lalu diambil lagi saat online. Judul yang diketik, status, progres, dan catatan adalah milik pengguna dan tetap tersimpan.
- Halaman Tentang memuat logo TMDB dan kalimat "This product uses the TMDB API but is not endorsed or certified by TMDB."
- Batas permintaan sekitar 40 per detik dan bisa berubah. Respons 429 ditangani dengan menunggu lalu mencoba lagi.

## Konsekuensi

**Lebih mudah**

- Menambah film beserta cover cukup dengan mengetik dan memilih.
- Daftar tetap terbuka tanpa internet.
- Cadangan data cukup dengan menyalin satu folder.

**Lebih sulit**

- Aplikasi berukuran besar untuk fungsi yang sederhana.
- Pengguna perlu membuat API key TMDB satu kali.
- Perlu logika pembaruan berkala untuk mematuhi batas 6 bulan.

**Perlu ditinjau lagi jika**

- Data perlu dibuka di HP atau komputer lain (butuh sinkronisasi).
- Aplikasi akan dijual (butuh perjanjian tertulis dengan TMDB).

## Langkah kerja

1. [ ] Pemilik: membuat akun TMDB dan API key.
2. [x] Membuat kerangka Electron, React, dan TypeScript.
3. [x] Membuat database dan fungsi tambah, ubah, hapus. Coba dulu `node:sqlite` bawaan agar tidak perlu kompilasi modul native.
4. [x] Membuat galeri cover dengan filter status.
5. [x] Menambahkan pencarian TMDB dan unduhan cover.
6. [x] Menambahkan input manual, unggah cover, dan penanganan offline.
7. [x] Menambahkan Pengaturan, Tentang, dan pembaruan data TMDB.
8. [x] Menguji dengan TMDB tiruan, lalu membuat installer Windows. Uji dengan API key asli masih menunggu pemilik.

## Referensi

- [FAQ TMDB](https://developer.themoviedb.org/docs/faq)
- [Ketentuan API TMDB](https://www.themoviedb.org/api-terms-of-use)
- [Batas permintaan](https://developer.themoviedb.org/docs/rate-limiting)
- [Pencarian multi](https://developer.themoviedb.org/reference/search-multi)
- [Format URL gambar](https://developer.themoviedb.org/docs/image-basics)
