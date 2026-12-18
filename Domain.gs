/**
 * ============================================================
 *  LOGIKA DOMAIN — khusus aplikasi ini (contoh: INVENTARIS)
 *  - HANDLER_DOMAIN : aksi API tambahan (dashboard, transaksi, laporan)
 *  - HOOK           : kait sebelum/sesudah simpan & hapus untuk MODUL generik
 *  - isiContoh()    : data contoh untuk wizard
 *  Semua handler menerima (p, s): p = parameter dari UI, s = sesi {u, n, r}.
 *  Tandai tulis:1 untuk aksi yang mengubah data (dikunci LockService),
 *  admin:1 untuk aksi khusus admin.
 * ============================================================
 */

var HANDLER_DOMAIN = {
  dashboard:    { fn: aksiDashboard_ },
  mutasi_list:  { fn: aksiMutasiList_ },
  mutasi_baru:  { fn: aksiMutasiBaru_, tulis: 1 },
  mutasi_batal: { fn: aksiMutasiBatal_, tulis: 1, admin: 1 },
  laporan:      { fn: aksiLaporan_ }
};

var HOOK = {
  barang: {
    // stok awal yang diisi saat menambah barang dicatat sebagai mutasi "awal" agar riwayat lengkap
    setelahSimpan: function (baru, lama, s) {
      if (lama || !(num_(baru.stok) > 0)) return;
      var idm = nextId_('mutasi', 'id_mutasi', 'MT', 5).make(1);
      insert_('mutasi', { id_mutasi: idm, tanggal: hariIni_(), jenis: 'awal', pihak: '', catatan: 'Stok awal ' + baru.nama, total_item: num_(baru.stok), total_nilai: num_(baru.stok) * num_(baru.harga), status: 'aktif', petugas: s.u, dibuat_pada: sekarang_() });
      insert_('detail_mutasi', { id_detail: nextId_('detail_mutasi', 'id_detail', 'DM', 6).make(1), id_mutasi: idm, id_barang: baru.id_barang, jumlah: num_(baru.stok), harga: num_(baru.harga), stok_sebelum: 0, stok_sesudah: num_(baru.stok) });
    }
  }
};

var JENIS_MUTASI = { masuk: 'Barang masuk', keluar: 'Barang keluar', penyesuaian: 'Penyesuaian (stok opname)', awal: 'Stok awal' };

/* ---------- util domain ---------- */
function stokMin_(b, cfg) { return b.stok_min === '' || b.stok_min === undefined ? cfg.stok_min_bawaan : num_(b.stok_min); }
function namaKategori_() { var o = {}; all_('kategori').forEach(function (k) { o[k.id_kategori] = k.nama; }); return o; }

/* ============================================================
 *  Transaksi mutasi stok (pola header + detail)
 * ============================================================ */
function aksiMutasiBaru_(p, s) {
  return buatMutasi_(p, s.u);
}

function buatMutasi_(p, petugas) {
  var cfg = cfg_(), jenis = String(p.jenis || '');
  if (['masuk', 'keluar', 'penyesuaian'].indexOf(jenis) < 0) throw new Error('Jenis mutasi tidak valid.');
  var tanggal = String(p.tanggal || hariIni_());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) throw new Error('Tanggal tidak valid.');
  if (tanggal > hariIni_()) throw new Error('Tanggal tidak boleh di masa depan.');
  var items = (p.items || []).filter(function (x) { return x && x.id_barang; });
  if (!items.length) throw new Error('Tambahkan minimal satu barang.');
  if (uniq_(items.map(function (x) { return String(x.id_barang); })).length !== items.length) throw new Error('Barang yang sama tercantum dua kali.');

  var B = idx_(all_('barang'), 'id_barang'), detail = [], totalItem = 0, totalNilai = 0;
  items.forEach(function (x) {
    var b = B[x.id_barang];
    if (!b) throw new Error('Barang ' + x.id_barang + ' tidak ditemukan.');
    if (b.status === 'nonaktif') throw new Error('"' + b.nama + '" berstatus nonaktif.');
    var j = Number(x.jumlah);
    if (!isFinite(j) || j < 0 || (jenis !== 'penyesuaian' && j <= 0)) throw new Error('Jumlah untuk "' + b.nama + '" tidak valid.');
    var sebelum = num_(b.stok), sesudah, delta;
    if (jenis === 'masuk') { delta = j; }
    else if (jenis === 'keluar') { delta = -j; }
    else { delta = j - sebelum; }                       // penyesuaian: j = hasil hitung fisik
    sesudah = sebelum + delta;
    if (sesudah < 0 && cfg.izinkan_minus !== 'ya') throw new Error('Stok "' + b.nama + '" tidak cukup (tersedia ' + sebelum + ' ' + b.satuan + ').');
    var harga = x.harga === '' || x.harga === undefined ? num_(b.harga) : Math.max(0, Math.round(Number(x.harga) || 0));
    detail.push({ id_barang: b.id_barang, jumlah: delta, harga: harga, stok_sebelum: sebelum, stok_sesudah: sesudah });
    totalItem += Math.abs(delta); totalNilai += Math.abs(delta) * harga;
  });

  var idm = nextId_('mutasi', 'id_mutasi', 'MT', 5).make(1);
  var gen = nextId_('detail_mutasi', 'id_detail', 'DM', 6);
  insert_('mutasi', {
    id_mutasi: idm, tanggal: tanggal, jenis: jenis, pihak: String(p.pihak || '').trim().slice(0, 80),
    catatan: String(p.catatan || '').trim().slice(0, 300), total_item: totalItem, total_nilai: totalNilai,
    status: 'aktif', petugas: petugas, dibuat_pada: sekarang_()
  });
  insertMany_('detail_mutasi', detail.map(function (d, i) { d.id_detail = gen.make(i + 1); d.id_mutasi = idm; return d; }));
  detail.forEach(function (d) { update_('barang', 'id_barang', d.id_barang, { stok: d.stok_sesudah, diubah_pada: sekarang_() }); });
  log_(petugas, 'mutasi_' + jenis, idm + ' (' + detail.length + ' barang)');
  return { id_mutasi: idm, jumlah: detail.length, total_item: totalItem };
}

/** Batalkan mutasi: kembalikan stok sebesar selisih yang dulu dicatat. */
function aksiMutasiBatal_(p, s) {
  var mt = all_('mutasi').filter(function (x) { return x.id_mutasi === p.id_mutasi; })[0];
  if (!mt) throw new Error('Mutasi tidak ditemukan.');
  if (mt.status === 'batal') throw new Error('Mutasi ini sudah dibatalkan.');
  var cfg = cfg_(), B = idx_(all_('barang'), 'id_barang');
  var D = all_('detail_mutasi').filter(function (d) { return d.id_mutasi === mt.id_mutasi; });
  D.forEach(function (d) {
    var b = B[d.id_barang]; if (!b) return;
    var baru = num_(b.stok) - num_(d.jumlah);
    if (baru < 0 && cfg.izinkan_minus !== 'ya') throw new Error('Pembatalan membuat stok "' + b.nama + '" minus. Batalkan mutasi keluar yang lebih baru terlebih dahulu.');
    b.stok = baru;
  });
  D.forEach(function (d) { var b = B[d.id_barang]; if (b) update_('barang', 'id_barang', b.id_barang, { stok: b.stok, diubah_pada: sekarang_() }); });
  update_('mutasi', 'id_mutasi', mt.id_mutasi, { status: 'batal', catatan: (mt.catatan ? mt.catatan + ' · ' : '') + 'Dibatalkan ' + s.u + ' ' + sekarang_() });
  log_(s.u, 'mutasi_batal', mt.id_mutasi);
  return true;
}

/** Gabungkan header + detail + nama barang. */
function gabungMutasi_(filter) {
  var B = idx_(all_('barang'), 'id_barang'), byM = {};
  all_('detail_mutasi').forEach(function (d) { (byM[d.id_mutasi] = byM[d.id_mutasi] || []).push(d); });
  return all_('mutasi').filter(filter || function () { return true; }).map(function (m) {
    m.items = (byM[m.id_mutasi] || []).map(function (d) {
      var b = B[d.id_barang] || {};
      return { id_barang: d.id_barang, nama: b.nama || '(barang dihapus)', satuan: b.satuan || '', jumlah: num_(d.jumlah), harga: num_(d.harga), stok_sebelum: num_(d.stok_sebelum), stok_sesudah: num_(d.stok_sesudah) };
    });
    m.total_item = num_(m.total_item); m.total_nilai = num_(m.total_nilai);
    m.jenis_label = JENIS_MUTASI[m.jenis] || m.jenis;
    return m;
  });
}

function aksiMutasiList_(p, s) {
  var dari = p.dari || '', sampai = p.sampai || '';
  return gabungMutasi_(function (m) { return (!dari || m.tanggal >= dari) && (!sampai || m.tanggal <= sampai); })
    .sort(function (a, b) { return a.id_mutasi < b.id_mutasi ? 1 : -1; }).slice(0, 500);
}

/* ============================================================
 *  Dashboard
 * ============================================================ */
function aksiDashboard_(p, s) {
  var cfg = cfg_(), today = hariIni_(), bulan = today.slice(0, 7), K = namaKategori_();
  var barang = all_('barang').filter(function (b) { return b.status !== 'nonaktif'; });
  var M = gabungMutasi_(function (m) { return m.status !== 'batal'; });

  // tren 14 hari: unit masuk vs keluar
  var hari = [], peta = {};
  for (var i = 13; i >= 0; i--) { var d = tambahHari_(today, -i); peta[d] = { tgl: d, masuk: 0, keluar: 0 }; hari.push(peta[d]); }
  var keluarPer = {}, masukBulan = 0, keluarBulan = 0, nilaiKeluarBulan = 0;
  M.forEach(function (m) {
    m.items.forEach(function (it) {
      var q = Math.abs(it.jumlah);
      if (peta[m.tanggal]) { if (it.jumlah > 0) peta[m.tanggal].masuk += q; else peta[m.tanggal].keluar += q; }
      if (m.tanggal.slice(0, 7) === bulan) {
        if (m.jenis === 'masuk') masukBulan += q;
        if (m.jenis === 'keluar') { keluarBulan += q; nilaiKeluarBulan += q * it.harga; }
      }
      if (m.jenis === 'keluar' && selisih_(m.tanggal, today) <= 30) keluarPer[it.id_barang] = (keluarPer[it.id_barang] || 0) + q;
    });
  });

  function ringkas(b) {
    return { id_barang: b.id_barang, nama: b.nama, kategori: K[b.id_kategori] || 'Tanpa kategori', foto: b.foto, stok: num_(b.stok), satuan: b.satuan, stok_min: stokMin_(b, cfg), keluar30: keluarPer[b.id_barang] || 0 };
  }
  var menipis = barang.filter(function (b) { return num_(b.stok) <= stokMin_(b, cfg); })
    .sort(function (a, b) { return num_(a.stok) - num_(b.stok); }).map(ringkas);
  var unggulan = barang.filter(function (b) { return keluarPer[b.id_barang]; })
    .sort(function (a, b) { return keluarPer[b.id_barang] - keluarPer[a.id_barang]; }).slice(0, 10).map(ringkas);
  if (unggulan.length < 8) {
    var ada = {}; unggulan.forEach(function (b) { ada[b.id_barang] = 1; });
    barang.slice().reverse().forEach(function (b) { if (unggulan.length < 10 && !ada[b.id_barang]) unggulan.push(ringkas(b)); });
  }
  var terbaru = M.sort(function (a, b) { return a.id_mutasi < b.id_mutasi ? 1 : -1; }).slice(0, 6).map(function (m) {
    return { id_mutasi: m.id_mutasi, tanggal: m.tanggal, jenis: m.jenis, jenis_label: m.jenis_label, pihak: m.pihak, total_item: m.total_item, barang: m.items.map(function (x) { return x.nama; }) };
  });

  return {
    stats: {
      barang: barang.length,
      unit: sum_(barang, function (b) { return b.stok; }),
      nilai: sum_(barang, function (b) { return num_(b.stok) * num_(b.harga); }),
      menipis: menipis.length,
      habis: barang.filter(function (b) { return num_(b.stok) <= 0; }).length,
      masuk_bulan: masukBulan, keluar_bulan: keluarBulan, nilai_keluar_bulan: nilaiKeluarBulan
    },
    tren: hari, menipis: menipis.slice(0, 8), unggulan: unggulan, terbaru: terbaru
  };
}

/* ============================================================
 *  Laporan per periode
 * ============================================================ */
function aksiLaporan_(p, s) {
  var dari = String(p.dari || hariIni_().slice(0, 8) + '01'), sampai = String(p.sampai || hariIni_());
  if (dari > sampai) throw new Error('Tanggal awal harus sebelum tanggal akhir.');
  var K = namaKategori_(), per = {}, harian = {};
  all_('barang').forEach(function (b) {
    per[b.id_barang] = { id_barang: b.id_barang, kode: b.kode, nama: b.nama, kategori: K[b.id_kategori] || '', satuan: b.satuan, masuk: 0, keluar: 0, penyesuaian: 0, nilai_masuk: 0, nilai_keluar: 0, stok_sekarang: num_(b.stok) };
  });
  var M = gabungMutasi_(function (m) { return m.status !== 'batal' && m.tanggal >= dari && m.tanggal <= sampai; });
  M.forEach(function (m) {
    var h = harian[m.tanggal] = harian[m.tanggal] || { tanggal: m.tanggal, masuk: 0, keluar: 0, transaksi: 0 };
    h.transaksi++;
    m.items.forEach(function (it) {
      var r = per[it.id_barang]; if (!r) return;
      var q = Math.abs(it.jumlah);
      if (m.jenis === 'masuk' || m.jenis === 'awal') { r.masuk += q; r.nilai_masuk += q * it.harga; h.masuk += q; }
      else if (m.jenis === 'keluar') { r.keluar += q; r.nilai_keluar += q * it.harga; h.keluar += q; }
      else { r.penyesuaian += it.jumlah; }
    });
  });
  var rows = Object.keys(per).map(function (k) { return per[k]; })
    .filter(function (r) { return r.masuk || r.keluar || r.penyesuaian || p.semua; })
    .sort(function (a, b) { return b.keluar - a.keluar || (a.nama < b.nama ? -1 : 1); });
  return {
    dari: dari, sampai: sampai, rows: rows,
    harian: Object.keys(harian).sort().map(function (k) { return harian[k]; }),
    total: {
      transaksi: M.length,
      masuk: sum_(rows, function (r) { return r.masuk; }), keluar: sum_(rows, function (r) { return r.keluar; }),
      nilai_masuk: sum_(rows, function (r) { return r.nilai_masuk; }), nilai_keluar: sum_(rows, function (r) { return r.nilai_keluar; })
    }
  };
}

/* ============================================================
 *  Data contoh (dipanggil wizard bila dicentang)
 * ============================================================ */
function isiContoh() {
  var t = sekarang_(), today = hariIni_();
  var kat = ['Elektronik', 'Alat Tulis Kantor', 'Kebersihan', 'Perabot'];
  var gk = nextId_('kategori', 'id_kategori', 'KTG', 3);
  insertMany_('kategori', kat.map(function (n, i) { return { id_kategori: gk.make(i + 1), nama: n, keterangan: '', dibuat_pada: t, diubah_pada: '' }; }));
  var data = [
    ['ELK-001', 'Proyektor Epson', 'KTG001', 'unit', 'Gudang A', 6500000, 2],
    ['ELK-002', 'Kabel HDMI 3m', 'KTG001', 'pcs', 'Gudang A', 85000, 5],
    ['ELK-003', 'Mouse Wireless', 'KTG001', 'pcs', 'Rak B2', 150000, 4],
    ['ATK-001', 'Kertas A4 80gr', 'KTG002', 'box', 'Rak C1', 245000, 3],
    ['ATK-002', 'Pulpen Hitam', 'KTG002', 'pak', 'Rak C2', 30000, 5],
    ['KBR-001', 'Sabun Cuci Tangan 500ml', 'KTG003', 'pcs', 'Rak D1', 22000, 6],
    ['KBR-002', 'Tisu Gulung', 'KTG003', 'pak', 'Rak D1', 48000, 4],
    ['PRB-001', 'Kursi Lipat', 'KTG004', 'unit', 'Gudang B', 175000, 5]
  ];
  var gb = nextId_('barang', 'id_barang', 'BRG', 4);
  insertMany_('barang', data.map(function (d, i) {
    return { id_barang: gb.make(i + 1), foto: '', kode: d[0], nama: d[1], id_kategori: d[2], satuan: d[3], lokasi: d[4], harga: d[5], stok: 0, stok_min: d[6], status: 'aktif', catatan: '', dibuat_pada: t, diubah_pada: '' };
  }));
  var awal = [3, 12, 10, 8, 20, 15, 9, 30];
  buatMutasi_({ jenis: 'masuk', tanggal: tambahHari_(today, -12), pihak: 'Stok awal', items: awal.map(function (q, i) { return { id_barang: gb.make(i + 1), jumlah: q }; }) }, 'sistem');
  buatMutasi_({ jenis: 'keluar', tanggal: tambahHari_(today, -6), pihak: 'Divisi Umum', catatan: 'Contoh barang keluar', items: [{ id_barang: 'BRG0004', jumlah: 6 }, { id_barang: 'BRG0005', jumlah: 17 }, { id_barang: 'BRG0007', jumlah: 6 }] }, 'sistem');
  buatMutasi_({ jenis: 'keluar', tanggal: tambahHari_(today, -1), pihak: 'Ruang Rapat', items: [{ id_barang: 'BRG0002', jumlah: 4 }, { id_barang: 'BRG0008', jumlah: 10 }] }, 'sistem');
}
