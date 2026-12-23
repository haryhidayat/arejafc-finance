// Fungsi bantu: format, tanggal, dan pengolahan gambar.
const $ = (pilih, akar = document) => akar.querySelector(pilih);

const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus',
  'September', 'Oktober', 'November', 'Desember'];
const MAKS_GAMBAR = 75 * 1024;

/** Semua teks dari pengguna wajib lewat sini sebelum masuk ke HTML. */
function aman(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function ribuan(n) { return String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function rupiah(n) { return (n < 0 ? '-' : '') + 'Rp' + ribuan(n); }

function ringkasUang(n) {
  const pendek = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
  if (n >= 1e9) return pendek(n / 1e9) + ' M';
  if (n >= 1e6) return pendek(n / 1e6) + ' jt';
  if (n >= 1e3) return pendek(n / 1e3) + ' rb';
  return String(n);
}

function hariIni() { return new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); }   // WIB
function geserHari(tgl, n) {
  const d = new Date(tgl + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function geserBulan(bulan, n) {
  const [t, b] = bulan.split('-').map(Number);
  return new Date(Date.UTC(t, b - 1 + n, 1)).toISOString().slice(0, 7);
}
function namaBulan(bulan) { return `${NAMA_BULAN[+bulan.slice(5) - 1]} ${bulan.slice(0, 4)}`; }
function namaTanggal(tgl) {
  if (tgl === hariIni()) return 'Hari ini';
  if (tgl === geserHari(hariIni(), -1)) return 'Kemarin';
  return tanggalPendek(tgl);
}
function tanggalPendek(tgl) { return `${+tgl.slice(8)} ${NAMA_BULAN[+tgl.slice(5, 7) - 1].slice(0, 3)} ${tgl.slice(0, 4)}`; }

function idBaru() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const h = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function inisial(nama) {
  const kata = nama.trim().split(/\s+/);
  return (kata.length > 1 ? kata[0][0] + kata[1][0] : kata[0].slice(0, 2)).toUpperCase();
}

/** Penyimpanan perangkat. Tetap berjalan walau browser memblokirnya (mode privat). */
const simpanan = {
  ambil(k) { try { return JSON.parse(localStorage.getItem('kas_' + k)); } catch { return null; } },
  taruh(k, v) { try { localStorage.setItem('kas_' + k, JSON.stringify(v)); } catch { /* tidak masalah */ } },
  buang(k) { try { localStorage.removeItem('kas_' + k); } catch { /* tidak masalah */ } }
};

function bukaGambar(berkas) {
  return new Promise((oke, gagal) => {
    const url = URL.createObjectURL(berkas);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); oke(img); };
    img.onerror = () => { URL.revokeObjectURL(url); gagal(new Error('Gambar tidak bisa dibuka. Pakai foto JPG atau PNG.')); };
    img.src = url;
  });
}

function keBlob(img, sisi, tipe, mutu) {
  const lebar = img.naturalWidth || sisi;
  const tinggi = img.naturalHeight || sisi;
  const skala = Math.min(1, sisi / Math.max(lebar, tinggi));
  const kanvas = document.createElement('canvas');
  kanvas.width = Math.max(1, Math.round(lebar * skala));
  kanvas.height = Math.max(1, Math.round(tinggi * skala));
  const g = kanvas.getContext('2d');
  if (tipe === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, kanvas.width, kanvas.height); }
  g.drawImage(img, 0, 0, kanvas.width, kanvas.height);
  return new Promise((oke) => kanvas.toBlob(oke, tipe, mutu));
}

function keDataUrl(blob) {
  return new Promise((oke) => { const r = new FileReader(); r.onload = () => oke(r.result); r.readAsDataURL(blob); });
}

/** Mengecilkan gambar sampai di bawah 75 KB. Logo mempertahankan latar transparan. */
async function kecilkanGambar(berkas, logo) {
  const img = await bukaGambar(berkas);
  const tipe = logo ? 'image/webp' : 'image/jpeg';      // Safari otomatis memakai PNG bila WebP tidak didukung
  const ukuran = logo ? [512, 400, 320, 256, 200, 160, 120] : [1400, 1200, 1000, 800, 640, 480, 320];
  for (const sisi of ukuran) {
    for (const mutu of logo ? [0.9, 0.75] : [0.8, 0.65, 0.5]) {
      const blob = await keBlob(img, sisi, tipe, mutu);
      if (blob && blob.size < MAKS_GAMBAR) return { url: await keDataUrl(blob), kb: Math.ceil(blob.size / 1024) };
    }
  }
  throw new Error('Gambar tidak bisa dikecilkan. Coba gambar lain.');
}
