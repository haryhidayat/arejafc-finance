// Memuat backend/Kode.gs asli di atas layanan Google tiruan.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), crypto = require('node:crypto');
const buatGas = require('./gas-tiruan.js');
module.exports = function muat() {
  const g = buatGas({
    acak: () => crypto.randomInt(16),
    digest: (s) => [...crypto.createHash('sha256').update(s).digest()].map((b) => (b > 127 ? b - 256 : b)),
    enc: (b) => Buffer.from(b.map((x) => x & 255)).toString('base64'),
    dec: (s) => [...Buffer.from(s, 'base64')].map((b) => (b > 127 ? b - 256 : b))
  });
  const waktu = { ms: Date.UTC(2026, 11, 23, 5) };          // 23 Des 2026, 12.00 WIB
  g._.aturJam(() => waktu.ms);
  class Tanggal extends Date { constructor(...a) { a.length ? super(...a) : super(waktu.ms); } static now() { return waktu.ms; } }
  const ctx = vm.createContext({ ...g, Date: Tanggal, console: { log() {}, warn() {}, error: console.error } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../backend/Kode.gs'), 'utf8'), ctx);
  ctx.setup();
  const kirim = (action, data, token) => {
    waktu.ms += 5;
    return JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action, data, token }) } }).getContent());
  };
  const sheet = (n) => g._.buku[g._.props.SPREADSHEET_ID].getSheetByName(n)._sel;
  return { ctx, g: g._, waktu, kirim, sheet, masuk: (nama = 'Admin', pin = '1234') => kirim('login', { nama, pin }).data.token };
};
