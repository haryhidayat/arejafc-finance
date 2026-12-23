// Jalankan: node --test tests/
const test = require('node:test'), assert = require('node:assert/strict'), { randomUUID } = require('node:crypto');
const muat = require('./muat.js');
const trx = (o) => ({ id: randomUUID(), baru: true, tanggal: '2026-12-20', jenis: 'masuk', kategori_id: 'k-donatur', jumlah: 500000, keterangan: 'Uji', ...o });
const PNG = 'data:image/png;base64,' + Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4, 5, 6, 7, 8, 9]).toString('base64');

test('saldo, ringkasan bulanan, dan 20 transaksi per halaman', () => {
  const a = muat(), t = a.masuk();
  a.kirim('saveTransaction', trx(), t);
  const r = a.kirim('saveTransaction', trx({ jenis: 'keluar', kategori_id: 'k-sewa', jumlah: 200000, tanggal: '2026-11-02', bukti: PNG }), t);
  assert.equal(r.publik.ringkasan.saldo, 300000);
  assert.deepEqual(r.publik.bulanan.map((b) => [b.bulan, b.masuk, b.keluar]), [['2026-11', 0, 200000], ['2026-12', 500000, 0]]);
  for (let i = 0; i < 23; i++) a.kirim('saveTransaction', trx({ keterangan: 'n' + i }), t);
  const p = a.kirim('getPublicData').data;
  assert.equal(p.terakhir.length, 20);
  assert.equal(p.terakhir[0].keterangan, 'n22');
  assert.equal(p.jumlah_transaksi, 25);
  const dua = a.kirim('getTransactionPage', { halaman: 2 });
  assert.equal(dua.data.daftar.length, 5);
  assert.ok(!/bukti|pencatat|dicatat|file/.test(JSON.stringify(dua)));
  assert.deepEqual([1, 2].map((h) => a.kirim('getTransactionPage', { halaman: h, jenis: 'keluar' }).data.daftar.length), [1, 0]);
  assert.equal(a.kirim('getTransactionPage', { halaman: 0 }).ok, false);
  assert.ok(!/bukti|pencatat|dicatat|pin"|email|file/.test(JSON.stringify(p)));
  assert.equal(a.kirim('listTransactions', {}, t).data.length, 25);
});

test('aksi admin tanpa token ditolak, Bendahara tidak bisa mengubah pengaturan', () => {
  const a = muat(), publik = ['getPublicData', 'getLogo', 'login'];
  for (const aksi of ['logout', 'changeOwnPin', 'listTransactions', 'getProof', 'saveTransaction', 'deleteTransaction', 'saveMatch', 'deleteMatch', 'getSettings', 'saveSettings', 'uploadLogo', 'saveCategory', 'saveAdmin', 'sendTestReport']) {
    assert.ok(!publik.includes(aksi));
    assert.equal(a.kirim(aksi, trx()).code, 'SESI', aksi);
    assert.equal(a.kirim(aksi, trx(), 'a'.repeat(64)).code, 'SESI', aksi);
  }
  assert.equal(a.kirim('constructor').ok, false);
  const t = a.masuk();
  assert.ok(a.kirim('saveAdmin', { nama: 'Budi', pin: '0123', peran: 'bendahara' }, t).ok);
  const b = a.masuk('0123');
  assert.ok(a.kirim('saveTransaction', trx(), b).ok);
  for (const aksi of ['getSettings', 'saveSettings', 'uploadLogo', 'saveCategory', 'saveAdmin', 'sendTestReport']) assert.equal(a.kirim(aksi, {}, b).code, 'AKSES', aksi);
  assert.ok(!/pin|0123/.test(JSON.stringify(a.kirim('getSettings', {}, t))));
});

test('kiriman ganda tidak membuat transaksi ganda', () => {
  const a = muat(), t = a.masuk(), d = trx();
  a.kirim('saveTransaction', d, t); a.kirim('saveTransaction', d, t);
  assert.equal(a.kirim('listTransactions', {}, t).data.length, 1);
});

test('PIN salah 5 kali terkunci 5 menit', () => {
  const a = muat();
  for (let i = 0; i < 4; i++) assert.equal(a.kirim('login', { pin: '0000' }).code, 'PIN');
  assert.equal(a.kirim('login', { pin: '0000' }).code, 'TERKUNCI');
  assert.equal(a.kirim('login', { pin: '1234' }).code, 'TERKUNCI');
  a.waktu.ms += 301e3;
  assert.ok(a.kirim('login', { pin: '1234' }).ok);
});

test('ganti PIN dan penonaktifan menggugurkan sesi lama, sesi habis setelah 6 jam', () => {
  const a = muat(), lama = a.masuk(), kini = a.masuk();
  const r = a.kirim('changeOwnPin', { pin_lama: '1234', pin_baru: '778899' }, kini);
  assert.equal(r.data.admin.pin_awal, false);
  assert.equal(a.kirim('listTransactions', {}, lama).code, 'SESI');
  assert.ok(a.kirim('listTransactions', {}, r.data.token).ok);
  assert.equal(a.kirim('login', { pin: '1234' }).ok, false);
  a.kirim('saveAdmin', { nama: 'Budi', pin: '4321' }, r.data.token);
  const b = a.masuk('4321'), id = a.kirim('getSettings', {}, r.data.token).data.admin[1].id;
  a.kirim('saveAdmin', { id, nama: 'Budi', peran: 'bendahara', aktif: false }, r.data.token);
  assert.equal(a.kirim('listTransactions', {}, b).code, 'SESI');
  a.waktu.ms += 21601e3;
  assert.equal(a.kirim('listTransactions', {}, r.data.token).code, 'SESI');
});

test('Admin Utama terakhir tidak bisa dinonaktifkan atau diturunkan', () => {
  const a = muat(), t = a.masuk();
  assert.match(a.kirim('saveAdmin', { id: 'a-utama', nama: 'Admin', peran: 'utama', aktif: false }, t).error, /Minimal satu Admin Utama/);
  assert.match(a.kirim('saveAdmin', { id: 'a-utama', nama: 'Admin', peran: 'bendahara' }, t).error, /Minimal satu Admin Utama/);
  const r = a.kirim('saveAdmin', { id: 'a-utama', nama: 'Hary', peran: 'utama', pin: '5555' }, t);
  assert.ok(a.kirim('listTransactions', {}, r.data.sesi.token).ok);
});

test('data tidak valid ditolak, rumus tidak masuk ke Sheets', () => {
  const a = muat(), t = a.masuk();
  for (const o of [{ jumlah: 0 }, { jumlah: -5 }, { jumlah: 1.5 }, { jumlah: '' }, { tanggal: '2026-12-24' }, { tanggal: '2026-02-30' }, { jenis: 'x' }, { kategori_id: 'k-sewa' }, { id: 'x' },
    { bukti: 'data:image/svg+xml;base64,AAAA' }, { bukti: 'data:image/png;base64,' + Buffer.from('<html>bukan gambar').toString('base64') }, { bukti: 'data:image/png;base64,' + 'A'.repeat(110000) }]) {
    assert.equal(a.kirim('saveTransaction', trx(o), t).ok, false, JSON.stringify(o).slice(0, 60));
  }
  assert.equal(a.kirim('saveTransaction', trx({ keterangan: '=IMPORTXML("x")' }), t).data.keterangan, 'IMPORTXML("x")');
  assert.equal(a.kirim('saveTransaction', trx({ keterangan: '<b>x</b>' }), t).data.keterangan, '<b>x</b>');
});

test('ubah, ganti bukti, dan hapus transaksi', () => {
  const a = muat(), t = a.masuk(), d = trx({ bukti: PNG });
  assert.equal(a.kirim('saveTransaction', d, t).data.ada_bukti, true);
  assert.equal(a.kirim('getProof', { id: d.id }, t).data.gambar, PNG);
  const f1 = a.sheet('Transaksi')[1][6];
  a.kirim('saveTransaction', { ...d, baru: false, jumlah: 100, bukti: PNG }, t);
  assert.equal(a.g.berkas[f1]._sampah, true);
  assert.equal(a.kirim('saveTransaction', { ...d, baru: false, bukti: '', hapus_bukti: true, jumlah: 700 }, t).data.ada_bukti, false);
  const r = a.kirim('deleteTransaction', { id: d.id }, t);
  assert.equal(r.publik.ringkasan.saldo, 0);
  assert.equal(a.sheet('Transaksi').length, 2);
  assert.equal(a.kirim('saveTransaction', { ...d, baru: false }, t).ok, false);
});

test('pertandingan, kategori, pengaturan, dan logo', () => {
  const a = muat(), t = a.masuk();
  const m = { id: randomUUID(), baru: true, tanggal: '2026-12-01', lawan: 'Garuda FC', jenis: 'Liga', gol_kita: 3, gol_lawan: 1 };
  assert.equal(a.kirim('saveMatch', m, t).publik.pertandingan[0].gol_kita, 3);
  assert.equal(a.kirim('saveMatch', { ...m, id: randomUUID(), gol_lawan: '' }, t).ok, false);
  assert.equal(a.kirim('deleteMatch', { id: m.id }, t).publik.pertandingan.length, 0);
  assert.equal(a.kirim('saveCategory', { nama: 'donatur', jenis: 'masuk' }, t).ok, false);
  const k = a.kirim('saveCategory', { nama: 'Sponsor', jenis: 'masuk' }, t);
  assert.ok(k.publik.kategori.some((x) => x.nama === 'Sponsor'));
  a.kirim('saveCategory', { id: k.data.id, nama: 'Sponsor', aktif: false }, t);
  assert.equal(a.kirim('saveTransaction', trx({ kategori_id: k.data.id }), t).ok, false);
  assert.equal(a.kirim('saveSettings', { warna_tema: 'ungu' }, t).ok, false);
  assert.equal(a.kirim('saveSettings', { email_laporan: 'a@b.co,c@d.co' }, t).ok, false);
  assert.equal(a.kirim('saveSettings', { warna_tema: 'merah', nama_tim: 'Elang FC' }, t).publik.pengaturan.warna_tema, 'merah');
  assert.equal(a.kirim('uploadLogo', { gambar: PNG }, t).publik.pengaturan.logo_mode, 'unggah');
  assert.equal(a.kirim('getLogo').data.gambar, PNG);
});

test('laporan bulanan: bulan lalu, angka benar, tidak terkirim dua kali', () => {
  const a = muat(), t = a.masuk();
  a.kirim('saveTransaction', trx({ tanggal: '2026-10-10', jumlah: 100000 }), t);
  a.kirim('saveTransaction', trx({ tanggal: '2026-12-10', jumlah: 50000, keterangan: '<i>A</i>' }), t);
  a.kirim('saveTransaction', trx({ tanggal: '2026-12-11', jumlah: 20000, jenis: 'keluar', kategori_id: 'k-sewa' }), t);
  assert.ok(a.kirim('sendTestReport', {}, t).ok);
  a.waktu.ms = Date.UTC(2026, 11, 31, 23, 30);              // 1 Jan 2027, 06.30 WIB
  a.ctx.kirimLaporanBulanan(); a.ctx.kirimLaporanBulanan();
  assert.equal(a.g.email.length, 2);
  const m = a.g.email[1], pdf = m.attachments[0]._isi;
  assert.equal(m.subject, 'Laporan Kas Areja FC - Desember 2026');
  for (const s of ['Rp100.000', 'Rp50.000', '-Rp20.000', 'Rp130.000']) assert.ok(m.htmlBody.includes(s), s);
  assert.ok(pdf.includes('&lt;i&gt;A') && !pdf.includes('<i>A'));
});

test('setup aman diulang', () => {
  const a = muat(), t = a.masuk();
  a.kirim('saveTransaction', trx(), t); a.kirim('changeOwnPin', { pin_lama: '1234', pin_baru: '9999' }, t);
  const id = a.g.props.SPREADSHEET_ID;
  a.ctx.setup();
  assert.equal(a.g.props.SPREADSHEET_ID, id);
  assert.equal(a.g.pemicu.length, 1);
  assert.equal(a.sheet('Transaksi').length, 2);
  assert.ok(a.kirim('login', { pin: '9999' }).ok);
});

test('PIN harus berbeda antar admin dan tidak bisa dipakai menebak PIN lain', () => {
  const a = muat(), t = a.masuk();
  assert.match(a.kirim('saveAdmin', { nama: 'Budi', pin: '1234' }, t).error, /sudah dipakai/);
  assert.ok(a.kirim('saveAdmin', { nama: 'Budi', pin: '4321' }, t).ok);
  const b = a.masuk('4321');
  assert.equal(a.kirim('login', { pin: '4321' }).data.admin.nama, 'Budi');
  for (let i = 0; i < 4; i++) assert.equal(a.kirim('changeOwnPin', { pin_lama: '4321', pin_baru: '1234' }, b).code, 'PIN');
  assert.equal(a.kirim('changeOwnPin', { pin_lama: '4321', pin_baru: '1234' }, b).code, 'TERKUNCI');
  assert.ok(a.kirim('login', { pin: '1234' }).ok);
  a.sheet('Admin')[2][2] = '1234';
  assert.equal(a.kirim('login', { pin: '1234' }).ok, false);
});
