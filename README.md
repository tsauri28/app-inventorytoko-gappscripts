# Inventaris — Sistem Inventaris Barang

Aplikasi web untuk mencatat barang, stok masuk/keluar, stok opname, dan laporan. Berjalan di
**Google Apps Script**, dan datanya disimpan di **Google Spreadsheet** milik Anda sendiri. Tidak perlu
server atau hosting, dan tidak ada biaya.

---

## 1. Gambaran aplikasi

| Menu | Fungsi |
|---|---|
| **Beranda** | Ringkasan: jumlah barang, total unit, nilai stok, barang yang paling sering keluar, grafik arus barang 14 hari, stok menipis, dan mutasi terbaru. |
| **Barang** | Daftar barang dalam bentuk kartu bergambar. Tiap barang punya foto, kode/SKU, kategori, satuan, lokasi, harga, stok, dan stok minimum. |
| **Mutasi Stok** | Mencatat barang masuk, barang keluar, dan stok opname. Satu transaksi bisa berisi banyak barang. Stok berubah otomatis dan admin bisa membatalkan transaksi. |
| **Kategori** | Pengelompokan barang. |
| **Laporan** | Rekap masuk, keluar, dan penyesuaian per barang untuk satu periode, lengkap dengan grafik harian. Bisa diunduh sebagai CSV atau dicetak. |

**Menu akun** (klik avatar inisial di pojok kanan atas):

| Item | Fungsi |
|---|---|
| **Profil saya** | Mengubah nama tampilan sendiri. |
| **Ganti kata sandi** | Mengganti sandi sendiri (minimal 8 karakter). |
| **Mode gelap / terang** | Tampilan gelap atau terang **khusus di perangkat ini**, tanpa mengubah pengaturan pengguna lain. |
| **Pengguna** *(admin)* | Akun admin dan petugas: tambah, ubah, nonaktifkan, atur ulang sandi. |
| **Pengaturan** *(admin)* | **Umum** (nama dan aturan), **Tampilan** (warna tema, mode gelap, logo, gambar dan teks sampul), **Data & Backup** (backup, ganti/pulihkan database, database baru), dan **Log aktivitas**. |
| **Keluar** | Mengakhiri sesi di perangkat ini. |

**Di HP**: menu atas diringkas menjadi tombol **☰** (hamburger) di kiri atas, dan tabel tampil sebagai kartu per baris agar mudah dibaca.

### Tabel di spreadsheet (dibuat otomatis)

| Sheet | Isi |
|---|---|
| `barang` | Data master barang dan stok terkini |
| `kategori` | Data master kategori |
| `mutasi` | Kepala transaksi: tanggal, jenis, pihak, total, status, petugas |
| `detail_mutasi` | Rincian per barang: jumlah, harga, stok sebelum dan sesudah |
| `pengguna` | Akun. Sandi disimpan sebagai hash + salt, tidak pernah dalam bentuk teks asli. |
| `pengaturan` | Nama, aturan, tema warna, dan id logo |
| `media` | Gambar (logo, foto barang, sampul) dalam bentuk **base64**, dipotong per 45.000 karakter |
| `log` | Catatan aktivitas pengguna |

> Kelola data **lewat aplikasi**, jangan dengan mengedit spreadsheet langsung. Jangan mengganti nama
> sheet atau judul kolom. Membuka spreadsheet hanya untuk melihat data tetap aman.

---

## 2. Instalasi di Google Apps Script (±5 menit)

### Langkah 1: Buat proyek
1. Buka **https://script.google.com** lalu klik **Proyek baru**.
2. Klik judul "Proyek tanpa judul" dan beri nama, misalnya `Inventaris`.

### Langkah 2: Salin file kode
Di panel **File** sebelah kiri, buat file-file berikut lalu tempel isinya (hapus dulu isi bawaannya):

| File di folder ini | Cara membuat di editor | Nama di editor |
|---|---|---|
| `Konfigurasi.gs` | Ganti nama `Code.gs` bawaan, atau klik **＋ › Skrip** | `Konfigurasi` |
| `Inti.gs` | **＋ › Skrip** | `Inti` |
| `Domain.gs` | **＋ › Skrip** | `Domain` |
| `Index.html` | **＋ › HTML** | `Index` |
| `Style.html` | **＋ › HTML** | `Style` |
| `JsInti.html` | **＋ › HTML** | `JsInti` |
| `JsHalaman.html` | **＋ › HTML** | `JsHalaman` |

> Saat membuat file, ketik namanya **tanpa ekstensi**. Editor menambahkan `.gs` / `.html` sendiri.
> Huruf besar-kecil harus sama persis.

### Langkah 3: Manifes (izin akses)
1. Klik ⚙️ **Setelan proyek**, lalu centang **"Tampilkan file manifes 'appsscript.json' di editor"**.
2. Kembali ke **Editor**, buka `appsscript.json`, lalu ganti seluruh isinya dengan file `appsscript.json` dari folder ini.
3. Klik 💾 **Simpan** (Ctrl+S).

Izin yang diminta aplikasi:
- **Spreadsheet**: membuat dan membaca database.
- **Drive**: backup (menyalin spreadsheet), mencari, dan mengganti database.
- **Pemicu skrip**: backup otomatis terjadwal.

### Langkah 4: Deploy sebagai aplikasi web
1. Klik **Terapkan › Deployment baru**.
2. Di ikon ⚙️ pilih jenis **Aplikasi web**.
3. Isi kolomnya:
   - **Jalankan sebagai:** *Saya (email Anda)*
   - **Yang memiliki akses:** *Siapa saja* (pengguna tetap harus login dengan akun aplikasi), atau *Siapa saja yang memiliki Akun Google*.
4. Klik **Terapkan**, lalu **Izinkan akses** dan pilih akun Google Anda.
   - Jika muncul *"Google belum memverifikasi aplikasi ini"*, klik **Lanjutan › Buka Inventaris (tidak aman)**. Ini normal untuk skrip buatan sendiri.
5. Salin **URL aplikasi web** (berakhiran `/exec`).

### Langkah 5: Wizard pemasangan
Buka URL `/exec` tadi. Wizard akan memandu Anda:
1. **Identitas**: nama aplikasi/usaha, lalu pilih *buat spreadsheet baru* (disarankan) atau *pakai spreadsheet kosong*.
2. **Tampilan**: pilih warna tema dan unggah logo (opsional).
3. **Akun admin**: nama, username, dan kata sandi (minimal 8 karakter).
4. **Aturan**: stok minimum bawaan, izin stok minus, awalan mata uang.
5. **Pasang**: centang *data contoh* bila ingin mencoba dulu.

> ⚠️ **Selesaikan wizard segera setelah deploy** agar tidak didahului orang lain. Setelah selesai,
> wizard terkunci otomatis.

---

## 3. Penggunaan sehari-hari

- **Tambah barang**: menu Barang › *Tambah Barang*. Stok yang diisi saat menambah barang dicatat sebagai mutasi "Stok awal".
- **Barang masuk / keluar**: menu Mutasi Stok › pilih jenisnya › cari dan tambahkan barang › isi jumlah › *Simpan*.
- **Stok opname**: Mutasi Stok › *Stok Opname* › isi **hasil hitung fisik**. Selisihnya dicatat otomatis.
- **Batalkan mutasi** *(admin)*: buka detail mutasi › *Batalkan mutasi*. Stok kembali seperti sebelum transaksi.
- **Foto barang dan logo**: dipilih dari perangkat, otomatis dikecilkan, lalu disimpan sebagai base64 di sheet `media`.

## 4. Tampilan: warna, mode gelap, logo

Buka **Pengaturan › Tampilan**:
- Pilih salah satu dari 8 tema siap pakai (Kopi, Laut, Hutan, Senja, Anggur, Grafit, Mawar, Emas), atau atur **warna utama** dan **warna latar** sendiri.
- **Mode tampilan**: Terang, Gelap, atau Ikuti perangkat.
- **Logo**: PNG/SVG transparan paling bagus. Logo tampil di menu atas dan halaman login.
- **Gambar sampul beranda**: menggantikan ilustrasi bawaan. **Judul** dan **teks sampul** juga bisa diganti (kosongkan untuk teks bawaan).
  Cara cepat: buka **Beranda** sebagai admin, lalu klik tombol **Ubah sampul** di pojok gambar.

Pratinjau berubah langsung. Klik **Simpan Tampilan** agar berlaku untuk semua pengguna.

## 5. Backup & ganti spreadsheet

Buka **Pengaturan › Data & Backup**:

| Fitur | Penjelasan |
|---|---|
| **Backup sekarang** | Menyalin utuh spreadsheet database (semua tabel, akun, logo, dan gambar) ke folder **"<Nama> — Backup"** di Google Drive Anda. |
| **Backup otomatis** | Harian (±01.00) atau setiap Senin. Backup otomatis lama yang melewati batas *simpan N terakhir* dipindah ke Sampah. |
| **Ganti / pulihkan database** | Daftar database dan backup di Drive. Anda juga bisa mencari spreadsheet berdasarkan nama atau menempel tautannya. Klik **Gunakan** untuk memakai file itu sebagai database aktif. Struktur dicek lebih dulu, sheet atau kolom yang kurang bisa dilengkapi otomatis, dan akun Anda bisa ikut disalin. |
| **Buat database baru** | Spreadsheet kosong baru, misalnya untuk tutup buku tahunan. Akun dan tampilan ikut disalin, dan data lama tetap aman di file lama. |

Catatan:
- Spreadsheet lama **tidak pernah dihapus** saat Anda mengganti database.
- Setelah database diganti, **semua pengguna lain diminta masuk ulang**, dan akun yang berlaku adalah akun di spreadsheet baru.
- Untuk memulihkan dari backup, pilih file backup › *Gunakan*. Centang *Backup database aktif terlebih dahulu* supaya kondisi sekarang tetap tersimpan.

### Darurat: spreadsheet database terhapus
1. Buka editor Apps Script, lalu file `Inti`.
2. Cari baris `var DARURAT_URL = '';` dan isi dengan URL spreadsheet backup.
3. Pilih fungsi **`daruratGantiDatabase`** di toolbar, lalu klik **Jalankan**.
4. Kosongkan lagi `DARURAT_URL`, lalu simpan.

---

## 6. Memperbarui kode tanpa kehilangan data

1. Tempel kode baru di editor, lalu simpan.
2. Klik **Terapkan › Kelola deployment › ✏️ Edit › Versi: Versi baru › Terapkan**.
3. URL tetap sama dan data aman. Bila versi baru menambah tabel atau kolom, sheet dan kolom yang kurang
   **ditambahkan otomatis** saat aplikasi pertama kali dipakai setelah update. Data lama tidak diubah.
4. Sebelum update besar, buat **Backup sekarang** dulu.

## 7. Batasan & tips

- Cocok untuk usaha kecil atau menengah: ribuan sampai puluhan ribu baris, dan beberapa pengguna bersamaan.
- Satu gambar maksimal ±1 MB setelah dikompres. Foto otomatis diperkecil ke sisi terpanjang 900 px.
- Batas Google: 10 juta sel per spreadsheet, 50.000 karakter per sel (karena itu gambar dipotong), dan waktu eksekusi 6 menit per permintaan.
- Setiap permintaan tulis dikunci (`LockService`) agar dua petugas tidak saling menimpa.
- Sesi login berlaku 6 jam. Setelah 5 kali gagal login, akun dikunci selama 5 menit.

## 8. Pemecahan masalah

| Gejala | Solusi |
|---|---|
| Halaman putih / "Gagal memuat" | Pastikan semua file HTML ada dan namanya persis `Index`, `Style`, `JsInti`, `JsHalaman`. |
| "Sheet … tidak ditemukan" | Sheet di spreadsheet terhapus atau berganti nama. Pakai *Ganti database* dengan opsi *Lengkapi struktur* pada file yang sama, atau pulihkan dari backup. |
| Tidak bisa login setelah ganti database | Akun yang berlaku adalah akun di spreadsheet baru. Gunakan opsi *Salin akun saya* saat mengganti database. |
| Backup otomatis tidak jalan | Simpan ulang jadwal di Pengaturan › Data & Backup, lalu cek menu **Pemicu** (⏰) di editor. |
| "Izin ditolak" ketika backup | Deploy ulang dengan manifes terbaru, lalu buka URL dan izinkan akses Drive. |
