/**
 * ============================================================
 *  KONFIGURASI APLIKASI
 *  File ini yang paling sering diubah saat membuat aplikasi baru.
 *  Contoh bawaan: INVENTARIS BARANG.
 *
 *  ATURAN PENTING (Apps Script memuat file satu per satu):
 *  - Isi file ini HANYA literal (objek/array/string/angka).
 *  - Jangan memanggil fungsi dari file lain di tingkat atas file.
 * ============================================================
 */

var APP = {
  kode: 'inventaris',            // huruf kecil + angka saja. Penanda database & backup di Drive.
  nama: 'Inventaris',            // nama bawaan (bisa diganti di wizard / Pengaturan)
  tagline: 'Sistem Inventaris Barang',
  versi: '1.0.0',
  ikon: 'box',                   // ikon bawaan bila logo belum diunggah (lihat ICON di JsInti)
  tema: { primer: '#a9795a', latar: '#d8c7bc', mode: 'terang' },
  hero: {
    judul: 'Kelola stok barang dengan lebih tenang',
    lead: 'Catat barang masuk dan keluar, pantau stok menipis, dan lihat laporan kapan saja — langsung dari Google Spreadsheet Anda.'
  },
  // Kartu ringkasan di langkah pertama wizard
  fitur: [
    ['Database otomatis', 'Spreadsheet baru berisi tabel barang, kategori, mutasi stok, dan detailnya.'],
    ['Akun admin', 'Akun pertama untuk mengelola petugas, tampilan, dan backup.'],
    ['Tampilan Anda', 'Pilih warna tema dan unggah logo — tersimpan di spreadsheet.'],
    ['Siap pakai', 'Opsional: isi data contoh untuk mencoba.']
  ],
  contoh: 'Isi dengan data contoh (4 kategori, 8 barang, 3 mutasi)'
};

/**
 * MODUL = tabel master yang otomatis punya halaman daftar + formulir (CRUD).
 * Tipe field: teks, paragraf, angka, uang, tanggal, pilihan, ref, gambar, email, telepon, ya_tidak
 * Opsi field: wajib, unik, maks, min, max, awal, opsi, ref, kunci (hanya diisi saat tambah),
 *             baca (tidak pernah diisi dari formulir), ket (petunjuk), penuh (lebar penuh)
 */
var MODUL = {
  barang: {
    label: 'Barang', tunggal: 'Barang',
    idKolom: 'id_barang', idPrefix: 'BRG', idPad: 4,
    judul: 'nama', sub: 'id_kategori', gambar: 'foto',
    tampilan: 'kartu',            // 'kartu' (grid bergambar) atau 'tabel'
    field: [
      { k: 'foto', l: 'Foto', t: 'gambar', penuh: 1 },
      { k: 'kode', l: 'Kode / SKU', t: 'teks', unik: 1, maks: 40 },
      { k: 'nama', l: 'Nama barang', t: 'teks', wajib: 1, maks: 120 },
      { k: 'id_kategori', l: 'Kategori', t: 'ref', ref: 'kategori' },
      { k: 'satuan', l: 'Satuan', t: 'pilihan', opsi: ['pcs', 'unit', 'box', 'pak', 'kg', 'liter', 'meter'], awal: 'pcs' },
      { k: 'lokasi', l: 'Lokasi / rak', t: 'teks', maks: 60 },
      { k: 'harga', l: 'Harga satuan', t: 'uang' },
      { k: 'stok', l: 'Stok', t: 'angka', kunci: 1, awal: 0, min: 0, ket: 'Stok awal. Setelah tersimpan, stok hanya berubah lewat Mutasi Stok.' },
      { k: 'stok_min', l: 'Stok minimum', t: 'angka', min: 0, ket: 'Kosongkan untuk memakai nilai bawaan di Pengaturan.' },
      { k: 'status', l: 'Status', t: 'pilihan', opsi: [['aktif', 'Aktif'], ['nonaktif', 'Nonaktif']], awal: 'aktif' },
      { k: 'catatan', l: 'Catatan', t: 'paragraf', penuh: 1 }
    ],
    kolomDaftar: ['kode', 'nama', 'id_kategori', 'stok', 'harga', 'status'],
    cari: ['kode', 'nama', 'lokasi'],
    filter: ['id_kategori', 'status'],
    dipakai: [{ tabel: 'detail_mutasi', kolom: 'id_barang', pesan: 'Barang sudah punya riwayat mutasi. Ubah statusnya menjadi Nonaktif agar riwayat tetap utuh.' }]
  },
  kategori: {
    label: 'Kategori', tunggal: 'Kategori',
    idKolom: 'id_kategori', idPrefix: 'KTG', idPad: 3,
    judul: 'nama', tampilan: 'tabel',
    field: [
      { k: 'nama', l: 'Nama kategori', t: 'teks', wajib: 1, unik: 1, maks: 60 },
      { k: 'keterangan', l: 'Keterangan', t: 'paragraf', penuh: 1 }
    ],
    kolomDaftar: ['nama', 'keterangan'],
    cari: ['nama', 'keterangan'],
    dipakai: [{ tabel: 'barang', kolom: 'id_kategori', pesan: 'Kategori masih dipakai oleh barang.' }]
  }
};

/**
 * Tabel tambahan TANPA halaman CRUD otomatis (transaksi, detail, rekap).
 * Tanda '*' = kolom teks (ID, tanggal, nomor telepon) agar tidak diubah format oleh Sheets.
 */
var SKEMA_EXTRA = {
  mutasi: ['id_mutasi*', 'tanggal*', 'jenis', 'pihak', 'catatan', 'total_item', 'total_nilai', 'status', 'petugas', 'dibuat_pada*'],
  detail_mutasi: ['id_detail*', 'id_mutasi*', 'id_barang*', 'jumlah', 'harga', 'stok_sebelum', 'stok_sesudah']
};

/**
 * Pengaturan khusus aplikasi. Tampil di wizard (langkah "Aturan") dan menu Pengaturan > Umum.
 * Tipe: teks, angka, uang, pilihan, ya_tidak
 */
var PENGATURAN_APP = [
  { k: 'stok_min_bawaan', l: 'Stok minimum bawaan', t: 'angka', awal: '5', min: 0, max: 1000000, ket: 'Dipakai bila stok minimum barang dikosongkan.' },
  { k: 'izinkan_minus', l: 'Barang keluar melebihi stok', t: 'pilihan', awal: 'tidak', opsi: [['tidak', 'Tolak transaksi'], ['ya', 'Izinkan (stok boleh minus)']] },
  { k: 'satuan_uang', l: 'Awalan mata uang', t: 'teks', awal: 'Rp', maks: 6 }
];

/**
 * Menu atas. [kunci, label, ikon, 'admin' (opsional)]
 * kunci = nama MODUL (halaman CRUD otomatis) atau nama halaman kustom di JsHalaman (App.halaman.<kunci>).
 * 'pengguna' dan 'pengaturan' sudah disediakan inti.
 */
var MENU = [
  ['beranda', 'Beranda', 'home'],
  ['barang', 'Barang', 'box'],
  ['mutasi', 'Mutasi Stok', 'swap'],
  ['kategori', 'Kategori', 'tag'],
  ['laporan', 'Laporan', 'chart']
];

/**
 * Menu akun: dropdown saat avatar di pojok kanan atas diklik. [kunci, label, ikon, 'admin' (opsional)]
 * Kunci bawaan: 'profil' (ubah nama tampilan), 'sandi' (ganti kata sandi),
 *   'mode' (terang/gelap khusus perangkat ini), 'keluar'.
 * Kunci lain: nama MODUL / halaman (dibuka seperti menu atas), atau aksi kustom App.aksiAkun.<kunci> di JsHalaman.
 * ['-'] = garis pemisah. Halaman yang jarang dibuka (pengguna, pengaturan) sebaiknya ditaruh di sini
 * agar menu atas tetap lega di layar HP.
 */
var MENU_AKUN = [
  ['profil', 'Profil saya', 'user'],
  ['sandi', 'Ganti kata sandi', 'key'],
  ['mode', 'Mode gelap', 'moon'],
  ['-'],
  ['pengguna', 'Pengguna', 'users', 'admin'],
  ['pengaturan', 'Pengaturan', 'gear', 'admin'],
  ['-'],
  ['keluar', 'Keluar', 'out']
];
