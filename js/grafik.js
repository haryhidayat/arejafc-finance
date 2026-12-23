// Grafik SVG ringan tanpa pustaka luar.
// Urutan warna sudah diperiksa agar tetap terbedakan oleh pengguna buta warna.
const WARNA_KATEGORI = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2'];
const WARNA_SISA = '#94a3b8';

function skalaRapi(maks) {
  if (maks <= 0) return 100000;
  const pangkat = 10 ** Math.floor(Math.log10(maks));
  return [1, 2, 4, 5, 10].find((k) => k * pangkat >= maks) * pangkat;
}

function batang(x, y, lebar, tinggi, kelas) {
  if (tinggi <= 0) return '';
  const r = Math.min(4, tinggi);
  return `<path class="${kelas}" d="M${x} ${y + tinggi}V${y + r}q0 ${-r} ${r} ${-r}h${lebar - 2 * r}q${r} 0 ${r} ${r}V${y + tinggi}z"/>`;
}

function grafikBatang(data, terpilih) {
  const L = 340, T = 190, kiri = 46, atas = 12, bawah = 28;
  const puncak = skalaRapi(Math.max(...data.map((d) => Math.max(d.masuk, d.keluar))));
  const tinggi = T - atas - bawah;
  const lebar = (L - kiri) / data.length;
  const garis = [0, 0.5, 1].map((f) => {
    const y = atas + tinggi * (1 - f);
    return `<line class="kisi" x1="${kiri}" x2="${L}" y1="${y}" y2="${y}"/><text x="${kiri - 8}" y="${y + 4}" text-anchor="end">${ringkasUang(puncak * f)}</text>`;
  }).join('');
  const kolom = data.map((d, i) => {
    const x = kiri + i * lebar;
    const tengah = x + lebar / 2;
    const h1 = tinggi * d.masuk / puncak;
    const h2 = tinggi * d.keluar / puncak;
    const info = `${namaBulan(d.bulan)}: masuk ${rupiah(d.masuk)}, keluar ${rupiah(d.keluar)}`;
    return `<g class="kolom" role="button" tabindex="0" data-aksi="pilihBulan" data-bulan="${d.bulan}" aria-label="${info}" aria-pressed="${d.bulan === terpilih}">
      <title>${info}</title><rect class="alas" x="${x + 2}" y="${atas - 8}" width="${lebar - 4}" height="${T - atas + 6}" rx="8"/>
      ${batang(tengah - 14, atas + tinggi - h1, 13, h1, 'b-masuk')}${batang(tengah + 1, atas + tinggi - h2, 13, h2, 'b-keluar')}
      <text x="${tengah}" y="${T - 9}" text-anchor="middle">${NAMA_BULAN[+d.bulan.slice(5) - 1].slice(0, 3)}</text></g>`;
  }).join('');
  return `<svg class="grafik" viewBox="0 0 ${L} ${T}" role="group" aria-label="Grafik uang masuk dan keluar per bulan">${garis}${kolom}</svg>`;
}

function grafikLingkaran(bagian, total) {
  const r = 58, keliling = 2 * Math.PI * r;
  let mulai = 0;
  const celah = bagian.length > 1 ? 2.5 : 0;
  const busur = bagian.map((b) => {
    const panjang = keliling * b.nilai / total;
    const s = `<circle cx="80" cy="80" r="${r}" stroke="${b.warna}" stroke-dasharray="${Math.max(panjang - celah, 0.8)} ${keliling}" stroke-dashoffset="${-mulai}"><title>${aman(b.nama)}: ${rupiah(b.nilai)}</title></circle>`;
    mulai += panjang;
    return s;
  }).join('');
  return `<svg class="lingkaran" viewBox="0 0 160 160" role="img" aria-label="Pembagian per kategori, total ${rupiah(total)}">
    <g fill="none" stroke-width="20" transform="rotate(-90 80 80)">${busur}</g>
    <text class="l-kecil" x="80" y="74" text-anchor="middle">Total</text><text class="l-besar" x="80" y="94" text-anchor="middle">${ringkasUang(total)}</text></svg>`;
}
