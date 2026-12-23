// Isi setiap halaman. Semua fungsi mengembalikan HTML.
const atur = () => keadaan.publik?.pengaturan || {
  nama_aplikasi: CONFIG.NAMA_APLIKASI, nama_tim: CONFIG.NAMA_TIM, warna_tema: 'biru', logo_mode: 'bawaan', logo_versi: ''
};
const admin = () => keadaan.sesi?.admin;
const adminUtama = () => admin()?.peran === 'utama';

function htmlLogo() {
  const a = atur();
  const gambar = a.logo_mode === 'bawaan' ? CONFIG.LOGO_BAWAAN : a.logo_mode === 'unggah' ? keadaan.logo : '';
  if (gambar) return `<img src="${aman(gambar)}" alt="Logo ${aman(a.nama_tim)}">`;
  return `<svg viewBox="0 0 100 116" role="img" aria-label="Logo ${aman(a.nama_tim)}">
    <path d="M50 3 95 16v42c0 27-19 44-45 55C24 102 5 85 5 58V16z" fill="var(--tema)"/>
    <path d="M50 12 87 22v36c0 22-15 36-37 46C28 94 13 80 13 58V22z" fill="none" stroke="#fff" stroke-width="2.5"/>
    <text x="50" y="68" text-anchor="middle" fill="#fff" font-size="38" class="huruf-skor">${aman(inisial(a.nama_tim))}</text></svg>`;
}

function gambarKepala(judul, isi = '') {
  const a = atur();
  return `<svg class="garis-lapangan" viewBox="0 0 400 260" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      <circle cx="310" cy="130" r="72"/><circle cx="310" cy="130" r="3"/><path d="M310 0v260M400 62h-34v136h34M0 40h52v180H0"/></svg>
    <div class="kepala-atas">
      <a class="lencana" href="#beranda" aria-label="Beranda">${htmlLogo()}</a>
      <div class="kepala-nama"><strong>${aman(a.nama_tim)}</strong><span>${aman(admin() ? 'Halo, ' + admin().nama : a.nama_aplikasi)}</span></div>
      <button class="tombol-bulat" data-aksi="muatUlang" aria-label="Perbarui data">${ikon('muat')}</button>
    </div>
    ${judul ? `<h1 class="kepala-judul">${judul}</h1>` : ''}${isi}`;
}

const MENU = [['beranda', 'rumah', 'Beranda'], ['laporan', 'laporan', 'Laporan'], ['pertandingan', 'piala', 'Pertandingan']];
function gambarMenu() {
  const tautan = ([rute, i, teks]) => `<a href="#${rute}"${keadaan.rute === rute || (rute === 'beranda' && keadaan.rute === 'transaksi') ? ' aria-current="page"' : ''}>${ikon(i)}<span>${teks}</span></a>`;
  const akhir = admin() ? ['pengaturan', 'atur', 'Pengaturan'] : ['masuk', 'masukAkun', 'Masuk'];
  const tambah = admin() ? `<button class="menu-tambah" data-aksi="tambah" aria-label="Catat ${keadaan.rute === 'pertandingan' ? 'pertandingan' : 'transaksi'}">${ikon('tambah')}<span>Catat</span></button>` : '';
  return tautan(MENU[0]) + tautan(MENU[1]) + tambah + tautan(MENU[2]) + tautan(akhir);
}

function kosong(namaIkon, judul, teks) {
  return `<div class="kosong">${ikon(namaIkon)}<strong>${judul}</strong><p>${teks}</p></div>`;
}
const rangka = '<div class="rangka"></div><div class="rangka"></div><div class="rangka"></div>';

// ---------- Transaksi ----------
const kategoriDari = (id) => keadaan.publik.kategori.find((k) => k.id === id) || { nama: 'Lainnya', jenis: '' };

function ikonKategori(nama, jenis) {
  const cocok = [[/donat|sponsor|sumbang/i, 'donatur'], [/patung|iuran|anggota|kas/i, 'orang'], [/hadiah|juara|bonus/i, 'hadiah'],
    [/sewa|lapang(?!an)/i, 'lapang'], [/perbaik|rawat|servis/i, 'perbaikan'], [/turnamen|liga|daftar/i, 'medali'], [/jersey|kaos|baju|seragam/i, 'baju']]
    .find(([pola]) => pola.test(nama));
  return cocok ? cocok[1] : jenis === 'masuk' ? 'uang' : 'struk';
}

function barisTransaksi(t, bisaDibuka) {
  const k = kategoriDari(t.kategori_id);
  const tag = bisaDibuka ? 'button' : 'div';
  return `<${tag} class="baris"${bisaDibuka ? ` data-aksi="bukaTransaksi" data-id="${aman(t.id)}"` : ''}>
    <span class="baris-ikon ${t.jenis}">${ikon(ikonKategori(k.nama, t.jenis))}</span>
    <span class="baris-teks"><strong>${aman(t.keterangan || k.nama)}</strong><small>${aman(t.keterangan ? k.nama : t.jenis === 'masuk' ? 'Uang masuk' : 'Uang keluar')}${t.pencatat ? ' · ' + aman(t.pencatat) : ''}${t.ada_bukti ? ' · Ada foto' : ''}</small></span>
    <span class="baris-uang ${t.jenis}">${t.jenis === 'masuk' ? '+' : '-'}${rupiah(t.jumlah)}</span></${tag}>`;
}

function kelompokTanggal(daftar, bisaDibuka) {
  let tgl = '';
  return daftar.map((t) => {
    const kepala = t.tanggal !== tgl ? `<h3 class="tanggal">${namaTanggal(tgl = t.tanggal)}</h3>` : '';
    return kepala + barisTransaksi(t, bisaDibuka);
  }).join('');
}

function saringJenis(aktif) {
  return `<div class="pilihan-baris" role="group" aria-label="Saring transaksi">${[['', 'Semua'], ['masuk', 'Uang masuk'], ['keluar', 'Uang keluar']]
    .map(([v, t]) => `<button class="keping" data-aksi="saringJenis" data-jenis="${v}" aria-pressed="${v === aktif}">${t}</button>`).join('')}</div>`;
}

// ---------- Beranda ----------
/** Isi halaman yang sedang dibuka, atau null bila masih harus diminta ke server. */
function isiHalaman() {
  const p = keadaan.publik;
  const jumlah = p.jumlah_transaksi ?? p.terakhir.length;
  // Semua transaksi sudah ada di perangkat: saring langsung tanpa menunggu server.
  if (jumlah <= p.terakhir.length) {
    const daftar = p.terakhir.filter((t) => !keadaan.jenis || t.jenis === keadaan.jenis);
    return { jumlah: daftar.length, daftar };
  }
  if (!keadaan.jenis && keadaan.halaman === 1) return { jumlah, daftar: p.terakhir };
  return keadaan.isiHalaman[keadaan.jenis + keadaan.halaman] || null;
}

function daftarBeranda() {
  const isi = isiHalaman();
  if (!isi) return `<div class="daftar-tunggu">${rangka}</div>`;
  if (isi.galat) return `<div class="daftar">${kosong('awas', 'Transaksi belum bisa dimuat', aman(isi.galat))}<button class="tombol kedua lebar" data-aksi="ulangHalaman">Coba lagi</button></div>`;
  if (!isi.daftar.length) {
    return `<div class="daftar">${keadaan.publik.terakhir.length ? kosong('struk', 'Tidak ada di daftar ini', 'Pilih Semua untuk melihat transaksi lain.')
      : kosong('dompet', 'Belum ada transaksi', admin() ? 'Ketuk tombol + untuk mencatat yang pertama.' : 'Catatan kas akan muncul di sini.')}</div>`;
  }
  const akhir = Math.ceil(isi.jumlah / (keadaan.publik.per_halaman || 20));
  const n = keadaan.halaman;
  return `<div class="daftar">${kelompokTanggal(isi.daftar, false)}</div>${akhir > 1 ? `<nav class="halaman-nav" aria-label="Halaman transaksi">
    <button class="tombol kedua" data-aksi="pindahHalaman" data-ke="${n - 1}"${n <= 1 ? ' disabled' : ''}>${ikon('kiri')}Sebelumnya</button>
    <span aria-live="polite">${n} dari ${akhir}</span>
    <button class="tombol kedua" data-aksi="pindahHalaman" data-ke="${n + 1}"${n >= akhir ? ' disabled' : ''}>Berikutnya${ikon('kanan')}</button></nav>` : ''}`;
}

function halamanBeranda() {
  const p = keadaan.publik;
  const r = p?.ringkasan;
  const kepala = gambarKepala('', `<div class="saldo"><span>Saldo kas tim</span><strong>${r ? rupiah(r.saldo) : '<i class="rangka-saldo"></i>'}</strong></div>
    <dl class="dua-angka"><div><dt>${ikon('masuk')}Uang masuk</dt><dd>${r ? rupiah(r.masuk) : '-'}</dd></div><div><dt>${ikon('keluar')}Uang keluar</dt><dd>${r ? rupiah(r.keluar) : '-'}</dd></div></dl>`);
  if (!p) return [kepala, rangka];

  const laga = p.pertandingan[0];
  const isi = `${admin()?.pin_awal ? `<button class="peringatan" data-aksi="gantiPin">${ikon('kunci')}<span><strong>PIN Anda masih 1234</strong>Ketuk untuk menggantinya sekarang.</span></button>` : ''}
    <section class="kolom-utama"><div class="judul-baris"><h2 id="judul-transaksi">Transaksi terakhir</h2>${admin() ? '<a href="#transaksi">Lihat semua</a>' : ''}</div>
      ${saringJenis(keadaan.jenis)}
      <div id="daftar-beranda">${daftarBeranda()}</div></section>
    <aside class="kolom-samping">
      ${p.pengaturan.pemegang_nama ? `<div class="kartu pemegang">${ikon('pemegang')}<div><small>${aman(p.pengaturan.pemegang_jabatan || 'Pemegang keuangan')}</small><strong>${aman(p.pengaturan.pemegang_nama)}</strong></div></div>` : ''}
      ${laga ? `<div class="judul-baris"><h2>Hasil terakhir</h2><a href="#pertandingan">Semua hasil</a></div>${papanSkor(laga, false)}` : ''}
    </aside>`;
  return [kepala, `<div class="dua-kolom">${isi}</div>`];
}

// ---------- Semua transaksi (admin) ----------
function halamanTransaksi() {
  const s = keadaan.saring;
  const kepala = gambarKepala('Semua transaksi');
  const bulan = [...new Set((keadaan.transaksi || []).map((t) => t.tanggal.slice(0, 7)))];
  return [kepala, `<div class="saringan">
      <label class="cari">${ikon('cari')}<span class="tersembunyi">Cari keterangan</span><input type="search" data-saring="teks" placeholder="Cari keterangan" value="${aman(s.teks)}"></label>
      <label><span class="tersembunyi">Bulan</span><select data-saring="bulan"><option value="">Semua bulan</option>${bulan.map((b) => `<option value="${b}"${s.bulan === b ? ' selected' : ''}>${namaBulan(b)}</option>`).join('')}</select></label>
      <label><span class="tersembunyi">Kategori</span><select data-saring="kategori"><option value="">Semua kategori</option>${['masuk', 'keluar'].map((j) => `<optgroup label="Uang ${j}">${(keadaan.publik?.kategori || []).filter((k) => k.jenis === j).map((k) => `<option value="${aman(k.id)}"${s.kategori === k.id ? ' selected' : ''}>${aman(k.nama)}</option>`).join('')}</optgroup>`).join('')}</select></label>
    </div>${saringJenis(keadaan.jenis)}<div id="hasil-saring">${hasilSaring()}</div>`];
}

function hasilSaring() {
  if (!keadaan.transaksi || !keadaan.publik) return rangka;
  const s = keadaan.saring;
  const cari = s.teks.trim().toLowerCase();
  const cocok = keadaan.transaksi.filter((t) => (!keadaan.jenis || t.jenis === keadaan.jenis) && (!s.bulan || t.tanggal.startsWith(s.bulan)) &&
    (!s.kategori || t.kategori_id === s.kategori) && (!cari || (t.keterangan + ' ' + kategoriDari(t.kategori_id).nama).toLowerCase().includes(cari)));
  if (!cocok.length) return kosong('cari', 'Tidak ada transaksi', keadaan.transaksi.length ? 'Coba ubah kata pencarian atau saringan.' : 'Ketuk tombol + untuk mencatat yang pertama.');
  const total = cocok.reduce((n, t) => n + (t.jenis === 'masuk' ? t.jumlah : -t.jumlah), 0);
  return `<p class="info-hasil">${cocok.length} transaksi, selisih <strong>${rupiah(total)}</strong></p><div class="daftar">${kelompokTanggal(cocok.slice(0, s.batas), true)}</div>
    ${cocok.length > s.batas ? '<button class="tombol kedua lebar" data-aksi="lebihBanyak">Tampilkan lebih banyak</button>' : ''}`;
}

// ---------- Laporan ----------
function halamanLaporan() {
  const kepala = gambarKepala('Laporan keuangan');
  const p = keadaan.publik;
  if (!p) return [kepala, rangka];
  const kini = p.hari_ini.slice(0, 7);
  const bulan = keadaan.bulan || kini;
  const data = (b) => p.bulanan.find((x) => x.bulan === b) || { bulan: b, masuk: 0, keluar: 0, kategori: {} };
  const d = data(bulan);
  const awal = p.bulanan.filter((b) => b.bulan < bulan).reduce((n, b) => n + b.masuk - b.keluar, 0);
  const ujung = bulan > geserBulan(kini, -6) ? kini : bulan;
  const enam = [-5, -4, -3, -2, -1, 0].map((n) => data(geserBulan(ujung, n)));
  const pertama = p.bulanan.length ? p.bulanan[0].bulan : kini;

  // Warna mengikuti kategori, bukan peringkat, supaya tidak berubah antar bulan.
  const jenis = keadaan.jenisLaporan;
  let sisa = 0;
  const bagian = [];
  p.kategori.filter((k) => k.jenis === jenis).forEach((k, i) => {
    const nilai = d.kategori[k.id] || 0;
    if (nilai && i < WARNA_KATEGORI.length) bagian.push({ nama: k.nama, nilai, warna: WARNA_KATEGORI[i] });
    else sisa += nilai;
  });
  if (sisa) bagian.push({ nama: 'Kategori lainnya', nilai: sisa, warna: WARNA_SISA });
  const total = d[jenis];

  return [kepala, `<div class="pilih-bulan"><button class="tombol-bulat gelap" data-aksi="pilihBulan" data-bulan="${geserBulan(bulan, -1)}" aria-label="Bulan sebelumnya"${bulan <= pertama ? ' disabled' : ''}>${ikon('kiri')}</button>
      <h2 aria-live="polite">${namaBulan(bulan)}</h2><button class="tombol-bulat gelap" data-aksi="pilihBulan" data-bulan="${geserBulan(bulan, 1)}" aria-label="Bulan berikutnya"${bulan >= kini ? ' disabled' : ''}>${ikon('kanan')}</button></div>
    <div class="kisi-laporan">
    <section class="kartu"><h2>Ringkasan</h2><dl class="buku">
      <div><dt>Saldo awal bulan</dt><dd>${rupiah(awal)}</dd></div>
      <div><dt>Uang masuk</dt><dd class="masuk">+${rupiah(d.masuk)}</dd></div>
      <div><dt>Uang keluar</dt><dd class="keluar">-${rupiah(d.keluar)}</dd></div>
      <div class="total"><dt>Saldo akhir bulan</dt><dd>${rupiah(awal + d.masuk - d.keluar)}</dd></div></dl></section>
    <section class="kartu tinggi"><h2>${ujung === kini ? '6 bulan terakhir' : '6 bulan sampai ' + namaBulan(ujung)}</h2>
      <p class="legenda"><span><i class="k-masuk"></i>Uang masuk</span><span><i class="k-keluar"></i>Uang keluar</span></p>
      ${grafikBatang(enam, bulan)}
      <details><summary>Lihat dalam angka</summary><table><thead><tr><th>Bulan</th><th>Masuk</th><th>Keluar</th></tr></thead><tbody>${enam.map((b) => `<tr><td>${namaBulan(b.bulan)}</td><td>${rupiah(b.masuk)}</td><td>${rupiah(b.keluar)}</td></tr>`).join('')}</tbody></table></details></section>
    <section class="kartu"><h2>Per kategori</h2>
      <div class="saklar" role="group" aria-label="Jenis kategori">${[['masuk', 'Uang masuk'], ['keluar', 'Uang keluar']].map(([v, t]) => `<button data-aksi="jenisLaporan" data-jenis="${v}" aria-pressed="${v === jenis}">${t}</button>`).join('')}</div>
      ${total ? `<div class="pembagian">${grafikLingkaran(bagian, total)}<ul>${[...bagian].sort((a, b) => b.nilai - a.nilai).map((b) => `<li><i style="background:${b.warna}"></i><span>${aman(b.nama)}<small>${(b.nilai / total * 100).toFixed(1).replace('.0', '').replace('.', ',')}%</small></span><strong>${rupiah(b.nilai)}</strong></li>`).join('')}</ul></div>`
        : kosong('laporan', `Tidak ada uang ${jenis}`, `Belum ada catatan pada ${namaBulan(bulan)}.`)}</section></div>`];
}

// ---------- Pertandingan ----------
const hasilLaga = (p) => p.gol_kita > p.gol_lawan ? 'menang' : p.gol_kita < p.gol_lawan ? 'kalah' : 'seri';
const NAMA_HASIL = { menang: 'Menang', seri: 'Seri', kalah: 'Kalah' };

function papanSkor(p, bisaDibuka) {
  const h = hasilLaga(p);
  const tag = bisaDibuka ? 'button' : 'div';
  return `<${tag} class="skor"${bisaDibuka ? ` data-aksi="bukaLaga" data-id="${aman(p.id)}"` : ''}>
    <span class="skor-atas"><span>${tanggalPendek(p.tanggal)} · ${aman(p.jenis)}</span><span class="hasil ${h}">${NAMA_HASIL[h]}</span></span>
    <span class="skor-isi"><span class="tim"><span class="tim-logo">${htmlLogo()}</span><b>${aman(atur().nama_tim)}</b></span>
      <span class="angka-skor"><b>${p.gol_kita}</b><i>-</i><b>${p.gol_lawan}</b></span>
      <span class="tim"><span class="tim-logo lawan">${aman(inisial(p.lawan))}</span><b>${aman(p.lawan)}</b></span></span>
    ${p.lokasi || p.catatan ? `<span class="skor-bawah">${p.lokasi ? `${ikon('lokasi')}${aman(p.lokasi)}` : ''}${p.lokasi && p.catatan ? ' · ' : ''}${aman(p.catatan)}</span>` : ''}</${tag}>`;
}

function halamanPertandingan() {
  const kepala = gambarKepala('Pertandingan');
  const p = keadaan.publik;
  if (!p) return [kepala, rangka];
  const laga = p.pertandingan;
  if (!laga.length) return [kepala, kosong('piala', 'Belum ada pertandingan', admin() ? 'Ketuk tombol + untuk mencatat hasil pertama.' : 'Hasil pertandingan akan muncul di sini.')];
  const n = { menang: 0, seri: 0, kalah: 0 };
  let gol = 0, bobol = 0;
  laga.forEach((x) => { n[hasilLaga(x)]++; gol += x.gol_kita; bobol += x.gol_lawan; });
  const selisih = gol - bobol;
  return [kepala, `<div class="dua-kolom terbalik"><section class="kolom-samping"><div class="kartu statistik">
      <h2>${laga.length} kali main</h2>
      <div class="batang-hasil" aria-hidden="true">${Object.keys(n).filter((h) => n[h]).map((h) => `<span class="${h}" style="flex:${n[h]}"></span>`).join('')}</div>
      <dl class="tiga">${Object.keys(n).map((h) => `<div><dd>${n[h]}</dd><dt><i class="titik ${h}"></i>${NAMA_HASIL[h]}</dt></div>`).join('')}</dl>
      <dl class="tiga gol"><div><dd>${gol}</dd><dt>Gol masuk</dt></div><div><dd>${bobol}</dd><dt>Kemasukan</dt></div><div><dd>${selisih > 0 ? '+' : ''}${selisih}</dd><dt>Selisih gol</dt></div></dl>
      <p class="lima"><span>5 laga terakhir</span>${laga.slice(0, 5).reverse().map((x) => { const h = hasilLaga(x); return `<b class="hasil ${h}" title="${aman(x.lawan)}" aria-label="${NAMA_HASIL[h]}">${NAMA_HASIL[h][0]}</b>`; }).join('')}</p></div></section>
    <section class="kolom-utama"><h2>Riwayat</h2><div class="daftar-skor">${laga.map((x) => papanSkor(x, !!admin())).join('')}</div></section></div>`];
}

// ---------- Masuk ----------
function halamanMasuk() {
  return [gambarKepala('Masuk sebagai admin'), `<form class="kartu form-masuk" data-form="masuk" novalidate>
    <p>Khusus pengurus yang mencatat kas. Untuk melihat laporan, Anda tidak perlu masuk.</p>
    <label class="kolom-isi isi-pin">Masukkan PIN Anda<input name="pin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="6" required></label>
    <p class="galat" role="alert" hidden></p><button class="tombol lebar" type="submit">Masuk</button></form>`];
}

// ---------- Pengaturan ----------
function halamanPengaturan() {
  const a = atur();
  const butir = (aksi, i, judul, ket) => `<button class="butir" data-aksi="${aksi}">${ikon(i)}<span><strong>${judul}</strong><small>${ket}</small></span>${ikon('kanan')}</button>`;
  const warna = { biru: 'Biru', merah: 'Merah', hijau: 'Hijau', hitam: 'Hitam' };
  const umum = `<section class="kartu rapat"><h2>Akun saya</h2>${butir('gantiPin', 'kunci', 'Ganti PIN', admin().pin_awal ? 'PIN masih 1234, sebaiknya diganti' : 'Ubah PIN untuk masuk')}
    ${butir('keluar', 'keluarAkun', 'Keluar', 'Masuk sebagai ' + aman(admin().nama))}</section>`;
  if (!adminUtama()) return [gambarKepala('Pengaturan'), umum];
  return [gambarKepala('Pengaturan'), `<div class="kisi-laporan"><section class="kartu rapat"><h2>Tampilan tim</h2>
      ${butir('aturTim', 'perisai', 'Nama tim dan aplikasi', aman(a.nama_tim))}
      ${butir('aturLogo', 'gambar', 'Logo tim', a.logo_mode === 'unggah' ? 'Logo unggahan' : a.logo_mode === 'inisial' ? 'Perisai inisial' : 'Logo awal')}
      <fieldset class="pilih-warna"><legend>${ikon('warna')}Warna aplikasi</legend><div>${Object.keys(warna).map((w) => `<button type="button" data-aksi="aturWarna" data-warna="${w}" aria-pressed="${a.warna_tema === w}"><i class="w-${w}">${ikon('centang')}</i>${warna[w]}</button>`).join('')}</div></fieldset></section>
    <section class="kartu rapat"><h2>Keuangan</h2>
      ${butir('aturPemegang', 'pemegang', 'Pemegang keuangan', a.pemegang_nama ? `${aman(a.pemegang_nama)} (${aman(a.pemegang_jabatan)})` : 'Belum diisi')}
      ${butir('aturKategori', 'label', 'Kategori', 'Tambah, ubah nama, atau nonaktifkan')}
      ${butir('aturEmail', 'surat', 'Laporan bulanan', 'Kirim ke email setiap tanggal 1')}</section>
    <section class="kartu rapat"><h2>Pengurus</h2>${butir('aturAdmin', 'admin', 'Kelola admin', 'Tambah admin, ganti PIN, atur peran')}</section>${umum}</div>`];
}
