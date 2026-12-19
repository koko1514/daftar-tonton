# ADR-002: Satu daftar online untuk laptop dan HP

**Status:** Proposed. Pendekatannya sudah dipilih pemilik, pengerjaannya belum dimulai.
**Tanggal:** 2026-12-17
**Pengambil keputusan:** Pemilik aplikasi
**Terkait:** [ADR-001](ADR-001-aplikasi-pencatat-film.md)

## Konteks

Daftar film saat ini hanya ada di laptop. Pemilik ingin memperbaruinya juga dari HP, misalnya menambah episode setelah menonton, walaupun laptop mati. Caranya harus sederhana dan gratis untuk satu orang.

Pemilik tidak keberatan laptop memerlukan internet untuk mengubah daftar, karena laptopnya selalu terhubung Wi-Fi.

Bukan tujuan: mengubah daftar saat offline, berbagi daftar dengan orang lain, dan masuk toko aplikasi.

## Keputusan

Laptop dan HP membaca dan mengubah **satu daftar yang sama di Supabase**. HP memakai halaman web yang bisa dipasang ke layar utama (PWA).

```
Laptop (aplikasi sekarang) --+
                             +--> Supabase (satu daftar) --> TMDB
HP (halaman web) ------------+
```

## Pilihan yang dipertimbangkan

| Pilihan | Alasan |
|---|---|
| **A. Satu data online (dipilih)** | Paling sederhana di antara yang memenuhi kebutuhan, dan tampilan sekarang bisa dipakai ulang |
| B. Salinan penuh di laptop dengan sinkronisasi dua arah | Laptop bisa mengubah data saat offline, tetapi perlu penanganan bentrok yang rumit. Tidak sepadan karena laptop selalu online. |
| C. Layanan pencatat yang sudah ada, misalnya Trakt atau Simkl | Tanpa membangun versi HP, tetapi tampilan dan batasannya mengikuti mereka |
| D. HP terhubung langsung ke laptop | Laptop harus menyala |

## Rancangan

**Data**

- Tabel `titles` di Supabase memakai kolom yang sama dengan database sekarang, ditambah `user_id`.
- Cover TMDB ditampilkan langsung dari TMDB. Hanya cover yang di-upload sendiri yang disimpan di Supabase.
- Daftar dimuat ulang saat aplikasi dibuka atau kembali dipakai, sehingga perubahan dari perangkat lain ikut tampil.
- Jika sebuah judul sudah berubah di perangkat lain sejak terakhir dimuat, perubahan tidak langsung ditimpa. Aplikasi memuat data terbaru dulu dan meminta pengguna mengulang.

**Laptop**

- Tampilan dan cara pakainya tetap sama, ditambah halaman login.
- Saat login pertama, daftar yang sudah ada dikirim ke Supabase. Database lama tidak dihapus.
- Setiap kali daftar dimuat, salinannya disimpan di laptop sebagai cadangan. Saat offline, salinan ini tetap bisa dilihat tetapi tidak bisa diubah.

**HP**

```
+-----------------------------+
| Daftar Tonton            +  |
| [ Cari di daftar          ] |
|                             |
| +-----+ Game of Thrones     |
| |cover| Series, 2011        |
| |     | Season 1, Ep 4/10   |
| +-----+ ====-------------   |
|   [ + Episode ] [ Selesai ] |
|                             |
|  Sedang   Watchlist  Selesai|
+-----------------------------+
```

Aturan episode dan tombol "Lanjut season" memakai kode yang sama dengan laptop.

**Pencarian film**

API key TMDB disimpan sebagai rahasia di Supabase. Laptop dan HP mencari lewat satu fungsi di sana yang hanya melayani pengguna yang login. Fungsi itu juga memperbarui data TMDB, supaya jumlah episode tetap terbaru dan batas cache 6 bulan dipatuhi.

**Keamanan**

- Satu akun dengan email dan password, dibuat pemilik di dasbor Supabase. Pendaftaran akun baru dimatikan.
- Row Level Security aktif: setiap akun hanya bisa membaca dan mengubah datanya sendiri.
- Aplikasi dan halaman web hanya memuat kunci publik Supabase, tidak pernah kunci admin.

## Konsekuensi

**Lebih mudah**

- Perubahan di HP langsung berlaku untuk laptop, dan sebaliknya.
- Daftar tetap ada jika laptop rusak.

**Lebih sulit**

- Mengubah daftar selalu perlu internet.
- Daftar film tersimpan di layanan pihak ketiga.
- Project gratis Supabase [dijeda setelah 1 minggu tidak aktif](https://supabase.com/pricing). Selama dijeda, daftar tidak bisa diubah dari perangkat mana pun sampai project diaktifkan lagi dari dasbor.

**Perlu ditinjau lagi jika** pemilik sering perlu mengubah daftar saat offline, atau aplikasi akan dipakai orang lain.

## Tahap pengerjaan

| Tahap | Hasil | Selesai jika |
|---|---|---|
| 1. Supabase dan laptop | Laptop memakai daftar online | Semua judul lama pindah utuh, dan akun lain terbukti tidak bisa membacanya |
| 2. HP | Halaman web dengan semua fungsi daftar, termasuk menambah film | Perubahan di HP tampil di laptop, dan sebaliknya |

## Yang perlu disiapkan pemilik

1. [ ] Akun Supabase dan satu project.
2. [ ] Akun login aplikasi, dibuat di dasbor Supabase.
3. [ ] API key TMDB, dimasukkan sebagai rahasia di Supabase.
4. [ ] Akun hosting gratis untuk halaman web, misalnya Vercel (baru di tahap 2).

Password dan kunci rahasia diisi sendiri oleh pemilik, tidak dikirim lewat chat.
