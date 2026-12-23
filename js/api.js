// Komunikasi dengan server Google Apps Script.
class GalatServer extends Error {
  constructor(pesan, kode) { super(pesan); this.kode = kode; }
}

async function panggil(action, data = {}) {
  if (/GANTI|XXXX/.test(CONFIG.GAS_URL)) throw new GalatServer('Alamat server belum diisi di js/config.js.', 'SETUP');
  const batal = new AbortController();
  const waktu = setTimeout(() => batal.abort(), 45000);
  let hasil;
  try {
    const res = await fetch(CONFIG.GAS_URL, {
      method: 'POST',
      // Wajib text/plain: JSON akan memicu pemeriksaan CORS yang tidak dilayani Apps Script.
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, data, token: keadaan.sesi?.token }),
      signal: batal.signal
    });
    const teks = await res.text();
    try { hasil = JSON.parse(teks); } catch {
      throw new GalatServer('Server belum siap. Pastikan kode Apps Script sudah dipasang dan di-deploy.', 'SETUP');
    }
  } catch (err) {
    if (err instanceof GalatServer) throw err;
    throw new GalatServer('Tidak bisa terhubung. Periksa internet Anda, lalu coba lagi.', 'JARINGAN');
  } finally {
    clearTimeout(waktu);
  }
  if (!hasil.ok) {
    if (hasil.code === 'SESI' && keadaan.sesi) akhiriSesi();
    throw new GalatServer(hasil.error || 'Terjadi gangguan. Coba lagi.', hasil.code);
  }
  if (hasil.publik) terimaPublik(hasil.publik);
  return hasil.data;
}
