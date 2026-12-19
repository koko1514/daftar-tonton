# Tombol berwarna dengan ikon

**Tanggal:** 2026-12-17
**Status:** Disetujui

## Tujuan

Pemilik aplikasi merasa tombolnya terlalu polos. Semua tombol memakai kotak bergaris yang sama, sehingga tombol utama tidak menonjol.

Berhasil jika tombol utama di setiap kartu langsung terlihat, dan artinya tetap jelas tanpa menebak.

## Pendekatan

| Pilihan | Pertimbangan |
|---|---|
| A. Ikon dan garis | Perubahan paling kecil, tetapi masih agak polos |
| **B. Tombol berwarna (dipilih pemilik)** | Tombol utama terlihat, teks tetap ada, cover tidak tertutup |
| C. Tombol di atas cover | Menutupi cover, dan "Selesai" hanya berupa ikon |

## Gaya tombol

| Tingkat | Tampilan | Dipakai untuk |
|---|---|---|
| Utama | Kuning penuh | Tambah judul, Tambahkan, Simpan perubahan, Simpan key |
| Berwarna | Hijau tua kebiruan, teks terang, ikon kuning | Mulai nonton, +1 episode, Pengaturan |
| Biasa | Bergaris | Selesai, Ganti cover, Buka folder data, Pindahkan data, Buka halaman API TMDB |
| Hapus | Garis dan teks merah | Hapus, Hapus key, konfirmasi hapus |

Mode terang dan gelap memakai tingkat yang sama, dengan warna yang disesuaikan agar teks tetap terbaca (kontras minimal 4,5:1).

## Ikon

| Tombol | Ikon |
|---|---|
| Tambah judul, +1 episode | Tambah |
| Mulai nonton | Putar |
| Selesai | Centang |
| Pengaturan | Gerigi |
| Tutup | Silang, tanpa teks; nama "Tutup" tetap ada untuk pembaca layar dan saat disorot |
| Saring judul | Kaca pembesar di dalam kolom |
| Ganti atau unggah cover | Gambar |
| Buka folder data, Pindahkan data | Folder |
| Buka halaman API TMDB | Tautan keluar |
| Hapus, Hapus key | Tempat sampah |
| Kembali ke pencarian | Panah kiri |

Ikon diambil dari paket Tabler Icons dan ikut disimpan di dalam aplikasi, sehingga tampil tanpa internet.

## Perilaku

- Tombol kartu selebar kartu. Serial yang sedang ditonton punya dua tombol berdampingan dengan lebar sama.
- Warna berubah saat disorot, dan tombol sedikit turun saat ditekan. Gerakan dimatikan jika Windows diatur untuk mengurangi animasi.
- Garis fokus untuk pemakaian keyboard tetap ada.

## Di luar cakupan

- Tab daftar, susunan halaman, dan teks penjelasan di Pengaturan tidak berubah.
- Tidak ada perubahan pada data, pencarian, atau API key.

## Selesai jika

- Unit test dan uji aplikasi utuh lulus.
- Tangkapan layar mode terang dan gelap sudah diperiksa, termasuk jendela sempit.
- Installer versi 1.1.0 dibuat. Memasangnya menimpa versi lama, sedangkan daftar film tetap ada karena foldernya terpisah.

## Diserahkan kepada pembuat

Nilai warna persis, ukuran ikon, dan pembagian komponen.
