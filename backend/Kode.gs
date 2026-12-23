/**
 * AREJA FC FINANCE - Server (Google Apps Script)
 *
 * Cara pakai: tempel seluruh isi berkas ini ke Apps Script, jalankan setup() sekali,
 * lalu Deploy > Web app (Execute as: Me, Who has access: Anyone).
 *
 * Tidak ada ID, email, atau PIN pribadi di berkas ini. ID disimpan di Script Properties.
 */

const NAMA_AWAL = { aplikasi: 'Areja FC Finance', tim: 'Areja FC' };
const TZ = 'Asia/Jakarta';
const PIN_AWAL = '1234';
const PER_HALAMAN = 20;             // jumlah transaksi per halaman di Beranda
const MAKS_GAMBAR = 75 * 1024;      // 75 KB
const SESI_DETIK = 21600;           // 6 jam, batas maksimal CacheService
const MAKS_SALAH_PIN = 5;
const KUNCI_DETIK = 300;            // 5 menit
const WARNA = ['biru', 'merah', 'hijau', 'hitam'];
const JENIS_LAGA = ['Persahabatan', 'Turnamen', 'Liga'];

const SKEMA = {
  Transaksi: ['id', 'tanggal', 'jenis', 'kategori_id', 'jumlah', 'keterangan', 'bukti_file_id',
    'dicatat_oleh', 'dibuat_pada', 'diubah_pada', 'dihapus'],
  Kategori: ['id', 'nama', 'jenis', 'aktif'],
  Pertandingan: ['id', 'tanggal', 'lawan', 'jenis', 'lokasi', 'gol_kita', 'gol_lawan', 'catatan',
    'dicatat_oleh', 'dibuat_pada', 'diubah_pada', 'dihapus'],
  Admin: ['id', 'nama', 'pin', 'peran', 'aktif', 'dibuat_pada'],
  Pengaturan: ['kunci', 'nilai'],
  Log: ['waktu', 'admin_id', 'aksi', 'data_id']
};
const KOLOM_ANGKA = ['jumlah', 'gol_kita', 'gol_lawan'];

// ============================================================
// PINTU MASUK
// ============================================================

/** akses: publik | admin | utama. tulis: true berarti data berubah. */
const RUTE = {
  getPublicData: { akses: 'publik', fn: function () { return dataPublik_(); } },
  getTransactionPage: { akses: 'publik', fn: halamanTransaksi_ },
  getLogo: { akses: 'publik', fn: ambilLogo_ },
  login: { akses: 'publik', fn: login_ },
  logout: { akses: 'admin', fn: logout_ },
  changeOwnPin: { akses: 'admin', fn: gantiPinSendiri_ },
  listTransactions: { akses: 'admin', fn: daftarTransaksi_ },
  getProof: { akses: 'admin', fn: ambilBukti_ },
  saveTransaction: { akses: 'admin', tulis: true, fn: simpanTransaksi_ },
  deleteTransaction: { akses: 'admin', tulis: true, fn: hapusTransaksi_ },
  saveMatch: { akses: 'admin', tulis: true, fn: simpanPertandingan_ },
  deleteMatch: { akses: 'admin', tulis: true, fn: hapusPertandingan_ },
  getSettings: { akses: 'utama', fn: ambilSetelan_ },
  saveSettings: { akses: 'utama', tulis: true, fn: simpanSetelan_ },
  uploadLogo: { akses: 'utama', tulis: true, fn: unggahLogo_ },
  saveCategory: { akses: 'utama', tulis: true, fn: simpanKategori_ },
  saveAdmin: { akses: 'utama', tulis: true, fn: simpanAdmin_ },
  sendTestReport: { akses: 'utama', fn: kirimPercobaan_ }
};

function doGet() {
  return json_({ ok: true, data: { pesan: 'Server aktif. Salin alamat ini ke js/config.js.' } });
}

function doPost(e) {
  try {
    const kiriman = JSON.parse(e.postData.contents);
    return json_(proses_(kiriman.action, kiriman.token, kiriman.data || {}));
  } catch (err) {
    if (err.untukPengguna) return json_({ ok: false, error: err.message, code: err.kode });
    console.error(err && err.stack ? err.stack : err);
    return json_({ ok: false, error: 'Terjadi gangguan di server. Coba lagi sebentar.', code: 'SERVER' });
  }
}

function proses_(aksi, token, data) {
  const rute = Object.prototype.hasOwnProperty.call(RUTE, aksi) ? RUTE[aksi] : null;
  if (!rute) galat_('Perintah tidak dikenal.');
  resetMemo_();
  let ctx = { admin: null, token: null };
  if (rute.akses !== 'publik') {
    ctx = { admin: periksaSesi_(token), token: token };
    if (rute.akses === 'utama' && ctx.admin.peran !== 'utama') {
      galat_('Hanya Admin Utama yang boleh melakukan ini.', 'AKSES');
    }
  }
  const hasil = rute.fn(data, ctx);
  if (!rute.tulis) return { ok: true, data: hasil };
  naikkanVersi_();
  resetMemo_();
  return { ok: true, data: hasil, publik: dataPublik_() };
}

function json_(isi) {
  return ContentService.createTextOutput(JSON.stringify(isi)).setMimeType(ContentService.MimeType.JSON);
}

function galat_(pesan, kode) {
  const err = new Error(pesan);
  err.untukPengguna = true;
  err.kode = kode || 'DATA';
  throw err;
}

// ============================================================
// DATA PUBLIK (tanpa login)
// ============================================================

/** Satu paket berisi semua yang boleh dilihat pengunjung, agar cukup satu panggilan. */
function dataPublik_() {
  const cache = CacheService.getScriptCache();
  const kunci = 'publik_' + (cache.get('versi') || '0') + '_' + hariIni_();
  const tersimpan = cache.get(kunci);
  if (tersimpan) return JSON.parse(tersimpan);

  const atur = pengaturan_();
  const transaksi = transaksiAktif_();
  const perBulan = {};
  let masuk = 0;
  let keluar = 0;
  transaksi.forEach(function (t) {
    const bulan = t.tanggal.slice(0, 7);
    const b = perBulan[bulan] || (perBulan[bulan] = { bulan: bulan, masuk: 0, keluar: 0, kategori: {} });
    b[t.jenis] += t.jumlah;
    b.kategori[t.kategori_id] = (b.kategori[t.kategori_id] || 0) + t.jumlah;
    if (t.jenis === 'masuk') masuk += t.jumlah; else keluar += t.jumlah;
  });

  const hasil = {
    hari_ini: hariIni_(),
    pengaturan: {
      nama_aplikasi: atur.nama_aplikasi,
      nama_tim: atur.nama_tim,
      warna_tema: atur.warna_tema,
      logo_mode: atur.logo_mode,
      logo_versi: atur.logo_versi,
      pemegang_nama: atur.pemegang_nama,
      pemegang_jabatan: atur.pemegang_jabatan
    },
    ringkasan: { saldo: masuk - keluar, masuk: masuk, keluar: keluar },
    terakhir: transaksi.slice(0, PER_HALAMAN).map(transaksiPublik_),
    jumlah_transaksi: transaksi.length,
    per_halaman: PER_HALAMAN,
    bulanan: Object.keys(perBulan).sort().map(function (k) { return perBulan[k]; }),
    kategori: tabel_('Kategori').map(function (k) {
      return { id: k.id, nama: k.nama, jenis: k.jenis, aktif: benar_(k.aktif) };
    }),
    pertandingan: pertandinganAktif_().map(function (p) {
      return {
        id: p.id, tanggal: p.tanggal, lawan: p.lawan, jenis: p.jenis, lokasi: p.lokasi,
        gol_kita: p.gol_kita, gol_lawan: p.gol_lawan, catatan: p.catatan
      };
    })
  };
  try {
    cache.put(kunci, JSON.stringify(hasil), 300);
  } catch (err) {
    console.warn('Data publik terlalu besar untuk cache: ' + err.message);
  }
  return hasil;
}

/** Yang boleh dilihat pengunjung: tanpa info foto bukti dan pencatat. */
function transaksiPublik_(t) {
  return {
    id: t.id, tanggal: t.tanggal, jenis: t.jenis, kategori_id: t.kategori_id,
    jumlah: t.jumlah, keterangan: t.keterangan
  };
}

/** Satu halaman transaksi untuk Beranda, bisa disaring menurut jenis. */
function halamanTransaksi_(d) {
  const nomor = bulat_(d.halaman, 1, 100000, 'Halaman tidak ditemukan.');
  const daftar = transaksiAktif_().filter(function (t) { return !d.jenis || t.jenis === d.jenis; });
  return {
    jumlah: daftar.length,
    daftar: daftar.slice((nomor - 1) * PER_HALAMAN, nomor * PER_HALAMAN).map(transaksiPublik_)
  };
}

function ambilLogo_() {
  const atur = pengaturan_();
  if (atur.logo_mode !== 'unggah' || !atur.logo_file_id) return { versi: atur.logo_versi, gambar: '' };
  return { versi: atur.logo_versi, gambar: gambarDrive_(atur.logo_file_id) };
}

// ============================================================
// LOGIN DAN SESI
// ============================================================

/** Masuk cukup dengan PIN. Karena itu setiap admin wajib punya PIN yang berbeda. */
function login_(d) {
  const pin = String(d.pin || '').trim();
  if (!pin) galat_('Isi PIN dulu.');
  const cocok = tabel_('Admin').filter(function (a) { return benar_(a.aktif) && a.pin === pin; });
  cekPercobaan_('login', cocok.length > 0, 'PIN salah.');
  // Hanya bisa terjadi bila PIN diubah langsung di Sheets.
  if (cocok.length > 1) galat_('PIN ini dipakai lebih dari satu admin. Bedakan PIN-nya di sheet Admin.');
  return buatSesi_(cocok[0]);
}

/** Menghitung kegagalan. Dikunci agar percobaan serentak tetap terhitung. */
function cekPercobaan_(nama, benar, pesan) {
  denganKunci_(function () {
    const cache = CacheService.getScriptCache();
    const kGagal = 'gagal_' + nama;
    const kKunci = 'kunci_' + nama;
    if (cache.get(kKunci)) galat_('Terlalu banyak salah PIN. Coba lagi setelah 5 menit.', 'TERKUNCI');
    if (benar) {
      cache.remove(kGagal);
      return;
    }
    const gagal = Number(cache.get(kGagal) || 0) + 1;
    if (gagal >= MAKS_SALAH_PIN) {
      cache.put(kKunci, '1', KUNCI_DETIK);
      cache.remove(kGagal);
      galat_('Terlalu banyak salah PIN. Coba lagi setelah 5 menit.', 'TERKUNCI');
    }
    cache.put(kGagal, String(gagal), 900);
    galat_(pesan + ' Sisa percobaan: ' + (MAKS_SALAH_PIN - gagal) + '.', 'PIN');
  });
}

function pinDipakai_(pin, kecualiId) {
  return tabel_('Admin').some(function (a) { return a.pin === pin && a.id !== kecualiId; });
}

function buatSesi_(admin) {
  const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  // Sidik PIN ikut disimpan: begitu PIN berubah, sesi lama otomatis gugur.
  CacheService.getScriptCache().put('sesi_' + token,
    JSON.stringify({ id: admin.id, sidik: sidik_(token + admin.pin) }), SESI_DETIK);
  return {
    token: token,
    admin: { id: admin.id, nama: admin.nama, peran: admin.peran, pin_awal: admin.pin === PIN_AWAL }
  };
}

function periksaSesi_(token) {
  const pesan = 'Sesi login sudah berakhir. Silakan masuk lagi.';
  if (!/^[a-f0-9]{64}$/i.test(String(token || ''))) galat_(pesan, 'SESI');
  const isi = CacheService.getScriptCache().get('sesi_' + token);
  if (!isi) galat_(pesan, 'SESI');
  const sesi = JSON.parse(isi);
  const admin = cari_('Admin', sesi.id);
  if (!admin || !benar_(admin.aktif) || sidik_(token + admin.pin) !== sesi.sidik) galat_(pesan, 'SESI');
  return admin;
}

function logout_(d, ctx) {
  CacheService.getScriptCache().remove('sesi_' + ctx.token);
  return {};
}

function gantiPinSendiri_(d, ctx) {
  const baru = pinValid_(d.pin_baru);
  const percobaan = 'ganti_' + ctx.admin.id;
  // PIN bentrok ikut dihitung sebagai percobaan, agar tidak dipakai menebak PIN admin lain.
  // Keduanya diperiksa sekali jalan supaya hitungan tidak kembali ke nol di tengah.
  const lamaBenar = ctx.admin.pin === String(d.pin_lama || '').trim();
  cekPercobaan_(percobaan, lamaBenar && !pinDipakai_(baru, ctx.admin.id),
    lamaBenar ? 'PIN baru ini tidak bisa dipakai. Pilih PIN lain.' : 'PIN sekarang salah.');
  return denganKunci_(function () {
    const admin = cari_('Admin', ctx.admin.id);
    if (pinDipakai_(baru, admin.id)) galat_('PIN baru ini tidak bisa dipakai. Pilih PIN lain.');
    admin.pin = baru;
    ubahBaris_('Admin', admin);
    catat_(ctx, 'ganti_pin_sendiri', admin.id);
    return buatSesi_(admin);
  });
}

// ============================================================
// TRANSAKSI
// ============================================================

function daftarTransaksi_() {
  const nama = {};
  tabel_('Admin').forEach(function (a) { nama[a.id] = a.nama; });
  return transaksiAktif_().map(function (t) { return transaksiAdmin_(t, nama[t.dicatat_oleh]); });
}

function transaksiAdmin_(t, pencatat) {
  return {
    id: t.id, tanggal: t.tanggal, jenis: t.jenis, kategori_id: t.kategori_id, jumlah: t.jumlah,
    keterangan: t.keterangan, ada_bukti: !!t.bukti_file_id, pencatat: pencatat || '-'
  };
}

/** d.baru = true untuk data baru. ID dibuat di perangkat, sehingga kiriman ulang tidak menjadi ganda. */
function simpanTransaksi_(d, ctx) {
  const id = idValid_(d.id);
  const isi = {
    tanggal: tanggalValid_(d.tanggal),
    jenis: d.jenis === 'masuk' || d.jenis === 'keluar' ? d.jenis : galat_('Pilih uang masuk atau uang keluar.'),
    jumlah: bulat_(d.jumlah, 1, 1e12, 'Jumlah uang harus lebih dari 0.'),
    keterangan: teks_(d.keterangan, 120)
  };
  const sudahAda = cari_('Transaksi', id);
  if (d.baru && sudahAda) return hasilTransaksi_(sudahAda);

  const kategori = cari_('Kategori', String(d.kategori_id || ''));
  const kategoriLama = sudahAda && sudahAda.kategori_id === d.kategori_id;
  if (!kategori || kategori.jenis !== isi.jenis || (!benar_(kategori.aktif) && !kategoriLama)) {
    galat_('Pilih kategori yang sesuai.');
  }
  isi.kategori_id = kategori.id;

  // Unggah foto sebelum mengunci agar admin lain tidak menunggu lama.
  const berkas = d.bukti ? simpanGambar_(d.bukti, 'FOLDER_BUKTI', 'bukti-' + isi.tanggal + '-' + id.slice(0, 8)) : '';
  let buang = '';
  try {
    const hasil = denganKunci_(function () {
      const lama = cari_('Transaksi', id);
      if (d.baru) {
        if (lama) { buang = berkas; return lama; }
        const t = Object.assign({
          id: id, bukti_file_id: berkas, dicatat_oleh: ctx.admin.id,
          dibuat_pada: sekarang_(), diubah_pada: '', dihapus: 'FALSE'
        }, isi);
        tambahBaris_('Transaksi', t);
        catat_(ctx, 'tambah_transaksi', id);
        return t;
      }
      if (!lama || benar_(lama.dihapus)) galat_('Transaksi tidak ditemukan.');
      if (berkas || d.hapus_bukti) {
        buang = lama.bukti_file_id;
        lama.bukti_file_id = berkas;
      }
      Object.assign(lama, isi, { diubah_pada: sekarang_() });
      ubahBaris_('Transaksi', lama);
      catat_(ctx, 'ubah_transaksi', id);
      return lama;
    });
    if (buang) buangBerkas_(buang);
    return hasilTransaksi_(hasil);
  } catch (err) {
    if (berkas) buangBerkas_(berkas);
    throw err;
  }
}

function hasilTransaksi_(t) {
  const pencatat = cari_('Admin', t.dicatat_oleh);
  return transaksiAdmin_(t, pencatat && pencatat.nama);
}

function hapusTransaksi_(d, ctx) { return hapusLunak_('Transaksi', d, ctx, 'hapus_transaksi'); }

function ambilBukti_(d) {
  const t = cari_('Transaksi', String(d.id || ''));
  if (!t || benar_(t.dihapus) || !t.bukti_file_id) galat_('Foto bukti tidak ditemukan.');
  return { gambar: gambarDrive_(t.bukti_file_id) };
}

function transaksiAktif_() {
  return tabel_('Transaksi').filter(function (t) {
    return t.id && !benar_(t.dihapus) && (t.jenis === 'masuk' || t.jenis === 'keluar');
  }).sort(terbaruDulu_);
}

// ============================================================
// PERTANDINGAN
// ============================================================

function simpanPertandingan_(d, ctx) {
  const id = idValid_(d.id);
  const isi = {
    tanggal: tanggalValid_(d.tanggal),
    lawan: teks_(d.lawan, 40) || galat_('Isi nama tim lawan.'),
    jenis: JENIS_LAGA.indexOf(d.jenis) >= 0 ? d.jenis : JENIS_LAGA[0],
    lokasi: teks_(d.lokasi, 60),
    gol_kita: bulat_(d.gol_kita, 0, 99, 'Isi skor dengan angka 0 sampai 99.'),
    gol_lawan: bulat_(d.gol_lawan, 0, 99, 'Isi skor dengan angka 0 sampai 99.'),
    catatan: teks_(d.catatan, 160)
  };
  return denganKunci_(function () {
    const lama = cari_('Pertandingan', id);
    if (d.baru) {
      if (lama) return { id: id };
      tambahBaris_('Pertandingan', Object.assign({
        id: id, dicatat_oleh: ctx.admin.id, dibuat_pada: sekarang_(), diubah_pada: '', dihapus: 'FALSE'
      }, isi));
      catat_(ctx, 'tambah_pertandingan', id);
      return { id: id };
    }
    if (!lama || benar_(lama.dihapus)) galat_('Pertandingan tidak ditemukan.');
    ubahBaris_('Pertandingan', Object.assign(lama, isi, { diubah_pada: sekarang_() }));
    catat_(ctx, 'ubah_pertandingan', id);
    return { id: id };
  });
}

function hapusPertandingan_(d, ctx) { return hapusLunak_('Pertandingan', d, ctx, 'hapus_pertandingan'); }

function pertandinganAktif_() {
  return tabel_('Pertandingan').filter(function (p) { return p.id && !benar_(p.dihapus); }).sort(terbaruDulu_);
}

/** Data hanya ditandai terhapus. Untuk memulihkan, ubah kolom "dihapus" menjadi FALSE di Sheets. */
function hapusLunak_(sheet, d, ctx, aksi) {
  return denganKunci_(function () {
    const baris = cari_(sheet, String(d.id || ''));
    if (!baris) galat_('Data tidak ditemukan.');
    baris.dihapus = 'TRUE';
    baris.diubah_pada = sekarang_();
    ubahBaris_(sheet, baris);
    catat_(ctx, aksi, baris.id);
    return { id: baris.id };
  });
}

// ============================================================
// PENGATURAN (Admin Utama)
// ============================================================

function ambilSetelan_() {
  const atur = pengaturan_();
  return {
    email_laporan: atur.email_laporan,
    laporan_aktif: benar_(atur.laporan_aktif),
    admin: tabel_('Admin').map(function (a) {       // PIN tidak pernah dikirim
      return { id: a.id, nama: a.nama, peran: a.peran, aktif: benar_(a.aktif) };
    })
  };
}

function simpanSetelan_(d, ctx) {
  const aturan = {
    nama_aplikasi: function (v) { return teks_(v, 40) || galat_('Nama aplikasi tidak boleh kosong.'); },
    nama_tim: function (v) { return teks_(v, 40) || galat_('Nama tim tidak boleh kosong.'); },
    warna_tema: function (v) { return WARNA.indexOf(v) >= 0 ? v : galat_('Pilihan warna tidak tersedia.'); },
    logo_mode: function (v) { return v === 'bawaan' || v === 'inisial' ? v : galat_('Pilihan logo tidak tersedia.'); },
    pemegang_nama: function (v) { return teks_(v, 40); },
    pemegang_jabatan: function (v) { return teks_(v, 40); },
    email_laporan: function (v) {
      const s = String(v || '').trim();
      return !s || /^[^\s@,;=+][^\s@,;]*@[^\s@,;]+\.[^\s@,;]+$/.test(s) ? s : galat_('Alamat email belum benar.');
    },
    laporan_aktif: function (v) { return v ? 'TRUE' : 'FALSE'; }
  };
  const perubahan = {};
  Object.keys(aturan).forEach(function (k) {
    if (Object.prototype.hasOwnProperty.call(d, k)) perubahan[k] = aturan[k](d[k]);
  });
  denganKunci_(function () {
    if (perubahan.logo_mode) perubahan.logo_versi = String(Date.now());
    tulisPengaturan_(perubahan);
    catat_(ctx, 'ubah_pengaturan', Object.keys(perubahan).join(', '));
  });
  return {};
}

function unggahLogo_(d, ctx) {
  const berkas = simpanGambar_(d.gambar, 'FOLDER_LOGO', 'logo-' + Date.now());
  const lama = denganKunci_(function () {
    const sebelumnya = pengaturan_().logo_file_id;
    tulisPengaturan_({ logo_file_id: berkas, logo_mode: 'unggah', logo_versi: String(Date.now()) });
    catat_(ctx, 'ganti_logo', berkas);
    return sebelumnya;
  });
  if (lama) buangBerkas_(lama);
  return {};
}

function simpanKategori_(d, ctx) {
  const nama = teks_(d.nama, 30) || galat_('Isi nama kategori.');
  return denganKunci_(function () {
    const semua = tabel_('Kategori');
    const lama = d.id ? cari_('Kategori', String(d.id)) : null;
    if (d.id && !lama) galat_('Kategori tidak ditemukan.');
    const jenis = lama ? lama.jenis : d.jenis;
    if (jenis !== 'masuk' && jenis !== 'keluar') galat_('Pilih jenis kategori.');
    const kembar = semua.some(function (k) {
      return k.jenis === jenis && k.nama.toLowerCase() === nama.toLowerCase() && (!lama || k.id !== lama.id);
    });
    if (kembar) galat_('Nama kategori itu sudah ada.');
    const aktif = d.aktif === false ? 'FALSE' : 'TRUE';
    if (aktif === 'FALSE' && !semua.some(function (k) {
      return k.jenis === jenis && benar_(k.aktif) && (!lama || k.id !== lama.id);
    })) galat_('Minimal satu kategori harus tetap aktif.');
    if (lama) {
      ubahBaris_('Kategori', Object.assign(lama, { nama: nama, aktif: aktif }));
      catat_(ctx, 'ubah_kategori', lama.id);
      return { id: lama.id };
    }
    const id = 'k-' + Utilities.getUuid().slice(0, 8);
    tambahBaris_('Kategori', { id: id, nama: nama, jenis: jenis, aktif: aktif });
    catat_(ctx, 'tambah_kategori', id);
    return { id: id };
  });
}

function simpanAdmin_(d, ctx) {
  const nama = teks_(d.nama, 30) || galat_('Isi nama admin.');
  const peran = d.peran === 'utama' ? 'utama' : 'bendahara';
  const pin = d.pin || !d.id ? pinValid_(d.pin) : '';
  return denganKunci_(function () {
    const semua = tabel_('Admin');
    const lama = d.id ? cari_('Admin', String(d.id)) : null;
    if (d.id && !lama) galat_('Admin tidak ditemukan.');
    const lain = semua.filter(function (a) { return !lama || a.id !== lama.id; });
    if (lain.some(function (a) { return a.nama.toLowerCase() === nama.toLowerCase(); })) {
      galat_('Nama admin itu sudah dipakai.');
    }
    if (pinDipakai_(pin || lama.pin, lama ? lama.id : '')) galat_('PIN itu sudah dipakai admin lain. Setiap admin harus punya PIN berbeda.');
    const aktif = d.aktif === false ? 'FALSE' : 'TRUE';
    const adaUtama = lain.some(function (a) { return a.peran === 'utama' && benar_(a.aktif); });
    if (!adaUtama && !(peran === 'utama' && aktif === 'TRUE')) {
      galat_('Minimal satu Admin Utama harus tetap aktif.');
    }
    let hasil;
    if (lama) {
      hasil = Object.assign(lama, { nama: nama, peran: peran, aktif: aktif });
      if (pin) hasil.pin = pin;
      ubahBaris_('Admin', hasil);
      catat_(ctx, 'ubah_admin', hasil.id);
    } else {
      hasil = {
        id: 'a-' + Utilities.getUuid().slice(0, 8), nama: nama, pin: pin, peran: peran,
        aktif: aktif, dibuat_pada: sekarang_()
      };
      tambahBaris_('Admin', hasil);
      catat_(ctx, 'tambah_admin', hasil.id);
    }
    // Bila Admin Utama mengubah akunnya sendiri, beri sesi baru agar tidak terlempar keluar.
    return hasil.id === ctx.admin.id && aktif === 'TRUE' ? { sesi: buatSesi_(hasil) } : {};
  });
}

// ============================================================
// LAPORAN BULANAN LEWAT EMAIL
// ============================================================

/** Dijalankan otomatis setiap tanggal 1 pagi. */
function kirimLaporanBulanan() {
  resetMemo_();
  const atur = pengaturan_();
  if (!benar_(atur.laporan_aktif) || !atur.email_laporan) return;
  const p = hariIni_().split('-').map(Number);
  const bulan = p[1] === 1 ? (p[0] - 1) + '-12' : p[0] + '-' + ('0' + (p[1] - 1)).slice(-2);
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('LAPORAN_TERAKHIR') === bulan) return;
  kirimLaporan_(bulan, atur, '');
  props.setProperty('LAPORAN_TERAKHIR', bulan);
}

function kirimPercobaan_() {
  const atur = pengaturan_();
  if (!atur.email_laporan) galat_('Isi dan simpan alamat email dulu.');
  kirimLaporan_(hariIni_().slice(0, 7), atur, '[Percobaan] ');
  return {};
}

function kirimLaporan_(bulan, atur, awalan) {
  const kategori = {};
  tabel_('Kategori').forEach(function (k) { kategori[k.id] = k.nama; });
  const semua = transaksiAktif_();
  const bulanIni = semua.filter(function (t) { return t.tanggal.slice(0, 7) === bulan; }).reverse();
  const jumlahkan = function (daftar, jenis) {
    return daftar.reduce(function (n, t) { return n + (t.jenis === jenis ? t.jumlah : 0); }, 0);
  };
  const sebelum = semua.filter(function (t) { return t.tanggal.slice(0, 7) < bulan; });
  const awal = jumlahkan(sebelum, 'masuk') - jumlahkan(sebelum, 'keluar');
  const masuk = jumlahkan(bulanIni, 'masuk');
  const keluar = jumlahkan(bulanIni, 'keluar');
  const judul = 'Laporan Kas ' + atur.nama_tim + ' - ' + namaBulan_(bulan);

  const baris = function (label, nilai, tebal) {
    const gaya = 'padding:8px 0;border-bottom:1px solid #e5e7eb;' + (tebal ? 'font-weight:bold;' : '');
    return '<tr><td style="' + gaya + '">' + label + '</td><td style="' + gaya + 'text-align:right">' + rupiah_(nilai) + '</td></tr>';
  };
  const ringkas = '<table style="width:100%;border-collapse:collapse;font-size:14px">' +
    baris('Saldo awal bulan', awal) + baris('Uang masuk', masuk) + baris('Uang keluar', -keluar) +
    baris('Saldo akhir bulan', awal + masuk - keluar, true) + '</table>';

  const totalKategori = function (jenis) {
    const total = {};
    bulanIni.forEach(function (t) {
      if (t.jenis === jenis) total[t.kategori_id] = (total[t.kategori_id] || 0) + t.jumlah;
    });
    const isi = Object.keys(total).sort(function (a, b) { return total[b] - total[a]; })
      .map(function (k) { return baris(html_(kategori[k] || 'Lainnya'), total[k]); }).join('');
    return isi ? '<table style="width:100%;border-collapse:collapse;font-size:12px">' + isi + '</table>'
      : '<p style="color:#6b7280;font-size:12px">Tidak ada catatan.</p>';
  };
  const sel = 'padding:6px 4px;border-bottom:1px solid #e5e7eb;text-align:left;vertical-align:top;';
  const rincian = bulanIni.length ? '<table style="width:100%;border-collapse:collapse;font-size:11px"><tr>' +
    ['Tanggal', 'Kategori', 'Keterangan', 'Masuk', 'Keluar'].map(function (h, i) {
      return '<th style="' + sel + (i > 2 ? 'text-align:right' : '') + '">' + h + '</th>';
    }).join('') + '</tr>' + bulanIni.map(function (t) {
      return '<tr><td style="' + sel + '">' + t.tanggal.split('-').reverse().join('/') + '</td>' +
        '<td style="' + sel + '">' + html_(kategori[t.kategori_id] || 'Lainnya') + '</td>' +
        '<td style="' + sel + '">' + html_(t.keterangan || '-') + '</td>' +
        '<td style="' + sel + 'text-align:right">' + (t.jenis === 'masuk' ? rupiah_(t.jumlah) : '') + '</td>' +
        '<td style="' + sel + 'text-align:right">' + (t.jenis === 'keluar' ? rupiah_(t.jumlah) : '') + '</td></tr>';
    }).join('') + '</table>' : '<p style="color:#6b7280;font-size:12px">Tidak ada transaksi bulan ini.</p>';

  const pemegang = atur.pemegang_nama
    ? '<p style="font-size:12px;color:#4b5563">' + html_(atur.pemegang_jabatan || 'Pemegang keuangan') + ': ' + html_(atur.pemegang_nama) + '</p>' : '';
  const pdf = '<html><head><meta charset="utf-8"></head><body style="font-family:Arial,sans-serif;color:#111827">' +
    '<h1 style="font-size:20px;margin-bottom:4px">' + html_(judul) + '</h1>' + pemegang + ringkas +
    '<h2 style="font-size:15px;margin-top:24px">Uang masuk per kategori</h2>' + totalKategori('masuk') +
    '<h2 style="font-size:15px;margin-top:24px">Uang keluar per kategori</h2>' + totalKategori('keluar') +
    '<h2 style="font-size:15px;margin-top:24px">Rincian transaksi</h2>' + rincian + '</body></html>';

  MailApp.sendEmail({
    to: atur.email_laporan,
    subject: awalan + judul,
    name: atur.nama_aplikasi,
    htmlBody: '<div style="font-family:Arial,sans-serif;max-width:480px;color:#111827"><h2>' + html_(judul) +
      '</h2>' + ringkas + '<p style="font-size:13px;color:#4b5563">Rincian lengkap ada di lampiran PDF.</p></div>',
    attachments: [Utilities.newBlob(pdf, 'text/html', 'laporan.html').getAs('application/pdf')
      .setName('laporan-kas-' + bulan + '.pdf')]
  });
}

// ============================================================
// GOOGLE DRIVE
// ============================================================

/** Menerima data URL gambar, memeriksa ukuran dan isi berkas, lalu menyimpannya secara privat. */
function simpanGambar_(dataUrl, kunciFolder, nama) {
  const cocok = /^data:image\/(?:png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!cocok) galat_('Berkas harus berupa gambar JPG, PNG, atau WebP.');
  if (cocok[1].length > MAKS_GAMBAR * 4 / 3 + 4) galat_('Ukuran gambar melebihi 75 KB.');
  const bytes = Utilities.base64Decode(cocok[1]);
  if (bytes.length > MAKS_GAMBAR) galat_('Ukuran gambar melebihi 75 KB.');
  const jenis = jenisGambar_(bytes);
  if (!jenis) galat_('Berkas harus berupa gambar JPG, PNG, atau WebP.');
  const folder = DriveApp.getFolderById(properti_(kunciFolder));
  return folder.createFile(Utilities.newBlob(bytes, jenis, nama + '.' + jenis.split('/')[1])).getId();
}

function jenisGambar_(bytes) {
  const awal = bytes.slice(0, 12).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
  if (awal.indexOf('89504e47') === 0) return 'image/png';
  if (awal.indexOf('ffd8ff') === 0) return 'image/jpeg';
  if (awal.indexOf('52494646') === 0 && awal.slice(16) === '57454250') return 'image/webp';
  return '';
}

function gambarDrive_(id) {
  const blob = DriveApp.getFileById(id).getBlob();
  return 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
}

function buangBerkas_(id) {
  try {
    DriveApp.getFileById(id).setTrashed(true);
  } catch (err) {
    console.warn('Berkas lama tidak bisa dibuang: ' + err.message);
  }
}

// ============================================================
// GOOGLE SHEETS
// ============================================================

let memo_ = {};
let buku_ = null;
function resetMemo_() { memo_ = {}; }

function properti_(kunci) {
  const nilai = PropertiesService.getScriptProperties().getProperty(kunci);
  if (!nilai) galat_('Aplikasi belum disiapkan. Jalankan fungsi setup() di Apps Script.', 'SETUP');
  return nilai;
}

function sheet_(nama) {
  if (!buku_) buku_ = SpreadsheetApp.openById(properti_('SPREADSHEET_ID'));
  return buku_.getSheetByName(nama) || galat_('Sheet ' + nama + ' hilang. Jalankan setup() lagi.', 'SETUP');
}

/** Membaca satu sheet sekaligus menjadi daftar objek. Semua nilai teks, kecuali KOLOM_ANGKA. */
function tabel_(nama) {
  if (memo_[nama]) return memo_[nama];
  const nilai = sheet_(nama).getDataRange().getValues();
  const daftar = [];
  for (let i = 1; i < nilai.length; i++) {
    const obj = { _baris: i + 1 };
    SKEMA[nama].forEach(function (k, j) {
      let v = nilai[i][j];
      if (Object.prototype.toString.call(v) === '[object Date]') {
        v = Utilities.formatDate(v, TZ, k === 'tanggal' ? 'yyyy-MM-dd' : "yyyy-MM-dd'T'HH:mm:ss");
      }
      obj[k] = KOLOM_ANGKA.indexOf(k) >= 0 ? Number(v) || 0 : String(v === null || v === undefined ? '' : v).trim();
    });
    daftar.push(obj);
  }
  memo_[nama] = daftar;
  return daftar;
}

function cari_(nama, id) {
  return id ? tabel_(nama).filter(function (b) { return b.id === id; })[0] || null : null;
}

function keBaris_(nama, obj) {
  return SKEMA[nama].map(function (k) { return obj[k] === undefined ? '' : obj[k]; });
}

function tambahBaris_(nama, obj) {
  const s = sheet_(nama);
  tulis_(nama, s, s.getLastRow() + 1, [keBaris_(nama, obj)]);
}

function ubahBaris_(nama, obj) { tulis_(nama, sheet_(nama), obj._baris, [keBaris_(nama, obj)]); }

/** Kolom teks diberi format teks lebih dulu, agar PIN 0123 dan tanggal tidak diubah oleh Sheets. */
function tulis_(nama, s, baris, nilai) {
  if (baris + nilai.length - 1 > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), 200);
  const format = SKEMA[nama].map(function (k) { return KOLOM_ANGKA.indexOf(k) >= 0 ? '#,##0' : '@'; });
  s.getRange(baris, 1, nilai.length, format.length)
    .setNumberFormats(nilai.map(function () { return format; })).setValues(nilai);
  delete memo_[nama];
}

function pengaturan_() {
  const hasil = {};
  tabel_('Pengaturan').forEach(function (b) { hasil[b.kunci] = b.nilai; });
  return hasil;
}

function tulisPengaturan_(perubahan) {
  Object.keys(perubahan).forEach(function (k) {
    const lama = tabel_('Pengaturan').filter(function (b) { return b.kunci === k; })[0];
    if (lama) ubahBaris_('Pengaturan', Object.assign(lama, { nilai: perubahan[k] }));
    else tambahBaris_('Pengaturan', { kunci: k, nilai: perubahan[k] });
  });
}

function denganKunci_(kerja) {
  const kunci = LockService.getScriptLock();
  if (!kunci.tryLock(20000)) galat_('Server sedang sibuk. Coba lagi sebentar.', 'SIBUK');
  try {
    resetMemo_();                 // baca ulang, mungkin admin lain baru saja menyimpan
    const hasil = kerja();
    SpreadsheetApp.flush();
    return hasil;
  } finally {
    kunci.releaseLock();
  }
}

function catat_(ctx, aksi, dataId) {
  tambahBaris_('Log', { waktu: sekarang_(), admin_id: ctx.admin.id, aksi: aksi, data_id: dataId });
}

function naikkanVersi_() { CacheService.getScriptCache().put('versi', Utilities.getUuid(), SESI_DETIK); }

// ============================================================
// PEMERIKSAAN DAN FORMAT
// ============================================================

/** Membuang karakter kontrol dan tanda rumus di awal (= + - @), agar tidak dijalankan Sheets. */
function teks_(v, maks) {
  return String(v === null || v === undefined ? '' : v)
    .replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/^[\s=+\-@']+/, '').trim().slice(0, maks);
}

function idValid_(v) {
  return /^[a-f0-9-]{36}$/i.test(String(v || '')) ? String(v) : galat_('Data tidak lengkap. Muat ulang halaman.');
}

function pinValid_(v) {
  return /^\d{4,6}$/.test(String(v || '')) ? String(v) : galat_('PIN harus 4 sampai 6 angka.');
}

function bulat_(v, min, maks, pesan) {
  const n = v === '' || v === null || v === undefined ? NaN : Number(v);
  return Number.isInteger(n) && n >= min && n <= maks ? n : galat_(pesan);
}

function tanggalValid_(v) {
  const s = String(v || '');
  const d = /^20\d\d-\d\d-\d\d$/.test(s) ? new Date(s + 'T00:00:00Z') : null;
  if (!d || isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) galat_('Tanggal belum benar.');
  if (s > hariIni_()) galat_('Tanggal tidak boleh di masa depan.');
  return s;
}

function benar_(v) { return String(v).toUpperCase() === 'TRUE'; }
function hariIni_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function sekarang_() { return Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd'T'HH:mm:ss.SSS"); }

function terbaruDulu_(a, b) {
  const x = a.tanggal + a.dibuat_pada;
  const y = b.tanggal + b.dibuat_pada;
  return x < y ? 1 : x > y ? -1 : b._baris - a._baris;
}

function sidik_(s) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8));
}

function rupiah_(n) {
  return (n < 0 ? '-' : '') + 'Rp' + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function namaBulan_(b) {
  const nama = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus',
    'September', 'Oktober', 'November', 'Desember'];
  return nama[Number(b.slice(5)) - 1] + ' ' + b.slice(0, 4);
}

function html_(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ============================================================
// PEMASANGAN - jalankan setup() dari editor. Aman dijalankan ulang.
// ============================================================

function setup() {
  const props = PropertiesService.getScriptProperties();
  resetMemo_();
  buku_ = null;

  if (!props.getProperty('FOLDER_UTAMA')) {
    props.setProperty('FOLDER_UTAMA', DriveApp.createFolder(NAMA_AWAL.aplikasi).getId());
  }
  const folder = DriveApp.getFolderById(props.getProperty('FOLDER_UTAMA'));
  [['FOLDER_LOGO', 'Logo'], ['FOLDER_BUKTI', 'Bukti']].forEach(function (f) {
    if (!props.getProperty(f[0])) props.setProperty(f[0], folder.createFolder(f[1]).getId());
  });
  if (!props.getProperty('SPREADSHEET_ID')) {
    const baru = SpreadsheetApp.create('Database ' + NAMA_AWAL.aplikasi);
    props.setProperty('SPREADSHEET_ID', baru.getId());
    DriveApp.getFileById(baru.getId()).moveTo(folder);
  }

  const buku = SpreadsheetApp.openById(props.getProperty('SPREADSHEET_ID'));
  buku.setSpreadsheetTimeZone(TZ);
  Object.keys(SKEMA).forEach(function (nama) {
    let s = buku.getSheetByName(nama);
    if (!s) {
      s = buku.insertSheet(nama);
      s.getRange(1, 1, 1, SKEMA[nama].length).setValues([SKEMA[nama]]).setFontWeight('bold');
      s.setFrozenRows(1);
    }
    if (s.getLastRow() < 2) isiAwal_(nama);
  });
  buku.getSheets().forEach(function (s) {
    if (!SKEMA[s.getName()] && s.getLastRow() === 0) buku.deleteSheet(s);
  });

  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'kirimLaporanBulanan') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('kirimLaporanBulanan').timeBased().onMonthDay(1).atHour(6).inTimezone(TZ).create();
  naikkanVersi_();

  console.log('SETUP SELESAI');
  console.log('Database: ' + buku.getUrl());
  console.log('Login pertama memakai PIN awal. Segera ganti PIN setelah masuk.');
  console.log('Lanjut: Deploy > New deployment > Web app.');
}

function isiAwal_(nama) {
  const tambah = function (daftar) { daftar.forEach(function (o) { tambahBaris_(nama, o); }); };
  if (nama === 'Kategori') {
    tambah([
      ['k-donatur', 'Donatur', 'masuk'], ['k-patungan', 'Patungan', 'masuk'],
      ['k-hadiah', 'Hadiah', 'masuk'], ['k-masuk-lain', 'Lain-lain', 'masuk'],
      ['k-sewa', 'Sewa Lapang', 'keluar'], ['k-turnamen', 'Bayar Turnamen', 'keluar'],
      ['k-perbaikan', 'Perbaikan Lapangan', 'keluar'], ['k-keluar-lain', 'Lain-lain', 'keluar']
    ].map(function (k) { return { id: k[0], nama: k[1], jenis: k[2], aktif: 'TRUE' }; }));
  } else if (nama === 'Admin') {
    tambah([{ id: 'a-utama', nama: 'Admin', pin: PIN_AWAL, peran: 'utama', aktif: 'TRUE', dibuat_pada: sekarang_() }]);
  } else if (nama === 'Pengaturan') {
    const awal = {
      nama_aplikasi: NAMA_AWAL.aplikasi, nama_tim: NAMA_AWAL.tim, warna_tema: 'biru',
      logo_mode: 'bawaan', logo_file_id: '', logo_versi: '1',
      pemegang_nama: '', pemegang_jabatan: 'Bendahara',
      email_laporan: Session.getEffectiveUser().getEmail(), laporan_aktif: 'TRUE'
    };
    tambah(Object.keys(awal).map(function (k) { return { kunci: k, nilai: awal[k] }; }));
  }
}
