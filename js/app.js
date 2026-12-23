// Pengatur utama: data, perpindahan halaman, dan tombol.
const keadaan = {
  publik: simpanan.ambil('publik'),
  sesi: simpanan.ambil('sesi'),
  logo: simpanan.ambil('logo')?.gambar || '',
  transaksi: null,
  rute: 'beranda',
  jenis: '',
  halaman: 1,
  isiHalaman: {},          // halaman transaksi Beranda yang sudah diambil
  jenisLaporan: 'keluar',
  bulan: '',
  saring: { teks: '', bulan: '', kategori: '', batas: 50 }
};

const HALAMAN = {
  beranda: halamanBeranda, laporan: halamanLaporan, pertandingan: halamanPertandingan,
  masuk: halamanMasuk, transaksi: halamanTransaksi, pengaturan: halamanPengaturan
};
const WARNA_TEMA = { biru: '#1E4DB7', merah: '#C81E1E', hijau: '#15803D', hitam: '#1F2937' };

// ---------- Menggambar ----------
function gambar() {
  let rute = location.hash.slice(1);
  if (!Object.hasOwn(HALAMAN, rute)) rute = 'beranda';
  if (!admin() && (rute === 'transaksi' || rute === 'pengaturan')) rute = 'masuk';
  if (admin() && rute === 'masuk') rute = 'beranda';
  const pindah = rute !== keadaan.rute;
  keadaan.rute = rute;
  const [kepala, isi] = HALAMAN[rute]();
  $('#kepala').innerHTML = kepala;
  $('#kepala').className = 'kepala' + (rute === 'beranda' ? ' besar' : '');
  $('#isi').innerHTML = isi;
  $('#menu').innerHTML = gambarMenu();
  if (pindah) {
    scrollTo(0, 0);
    $('#isi').focus({ preventScroll: true });
  }
  if (rute === 'transaksi' && !keadaan.transaksi) muatTransaksi();
  if (rute === 'beranda' && keadaan.publik && !isiHalaman()) muatHalaman();
}

function pakaiTampilan() {
  const a = atur();
  document.documentElement.dataset.tema = Object.hasOwn(WARNA_TEMA, a.warna_tema) ? a.warna_tema : 'biru';
  $('meta[name=theme-color]').content = WARNA_TEMA[a.warna_tema] || WARNA_TEMA.biru;
  document.title = a.nama_aplikasi;
  if (a.logo_mode === 'unggah' && keadaan.logo) $('link[rel=icon]').href = keadaan.logo;
}

let waktuPesan;
function beriPesan(teks, galat) {
  const p = $('#pesan');
  p.innerHTML = ikon(galat ? 'awas' : 'centang') + `<span>${aman(teks)}</span>`;
  p.className = 'pesan tampil' + (galat ? ' salah' : '');
  clearTimeout(waktuPesan);
  waktuPesan = setTimeout(() => p.classList.remove('tampil'), 4000);
}

// ---------- Data ----------
function terimaPublik(data) {
  keadaan.publik = data;
  keadaan.isiHalaman = {};
  simpanan.taruh('publik', data);
  const p = data.pengaturan;
  if (p.logo_mode === 'unggah' && simpanan.ambil('logo')?.versi !== p.logo_versi) muatLogo();
  pakaiTampilan();
  // Jangan mengganti halaman masuk saat pengguna sedang mengetik.
  if (keadaan.rute === 'masuk' && location.hash === '#masuk' && !admin()) return;
  gambar();
}

async function muatLogo() {
  try {
    const { versi, gambar: isi } = await panggil('getLogo');
    keadaan.logo = isi;
    simpanan.taruh('logo', { versi, gambar: isi });
    pakaiTampilan();
    if (keadaan.rute !== 'masuk') gambar();
  } catch (err) { console.warn(err.message); }
}

async function muatPublik(beritahu) {
  document.body.classList.add('memuat');
  try {
    terimaPublik(await panggil('getPublicData'));
    if (beritahu) beriPesan('Data sudah terbaru.');
  } catch (err) {
    if (keadaan.publik) beriPesan(err.message + ' Menampilkan data terakhir.', true);
    else if (keadaan.rute !== 'masuk') {
      $('#isi').innerHTML = `<div class="kosong">${ikon('awas')}<strong>Data belum bisa dimuat</strong><p>${aman(err.message)}</p><button class="tombol" data-aksi="muatUlang">Coba lagi</button></div>`;
    }
  } finally { document.body.classList.remove('memuat'); }
}

async function muatHalaman() {
  const wadah = keadaan.isiHalaman;           // diganti baru setiap data berubah
  const { jenis, halaman } = keadaan;
  const kunci = jenis + halaman;
  let isi;
  try {
    isi = await panggil('getTransactionPage', { jenis, halaman });
  } catch (err) { isi = { galat: err.message }; }
  if (wadah !== keadaan.isiHalaman) return;
  wadah[kunci] = isi;
  if (kunci !== keadaan.jenis + keadaan.halaman) return;
  // Halaman terakhir bisa hilang setelah ada transaksi yang dihapus.
  if (!isi.galat && !isi.daftar.length && halaman > 1) { keadaan.halaman = 1; gambar(); return; }
  const tempat = $('#daftar-beranda');
  if (tempat) tempat.innerHTML = daftarBeranda();
}

async function muatTransaksi() {
  try {
    keadaan.transaksi = await panggil('listTransactions');
    if (keadaan.rute === 'transaksi') gambar();
  } catch (err) {
    beriPesan(err.message, true);
    const wadah = $('#hasil-saring');
    if (wadah) wadah.innerHTML = '<button class="tombol kedua lebar" data-aksi="muatUlang">Coba lagi</button>';
  }
}

function mulaiSesi(sesi) { keadaan.sesi = sesi; simpanan.taruh('sesi', sesi); }

function akhiriSesi() {
  keadaan.sesi = null;
  keadaan.transaksi = null;
  simpanan.buang('sesi');
  if (dialog.open) dialog.close();
  beriPesan('Anda sudah keluar. Silakan masuk lagi untuk mencatat.');
  gambar();
}

// ---------- Tombol ----------
const AKSI = {
  async muatUlang() {
    if (keadaan.rute === 'transaksi') { keadaan.transaksi = null; gambar(); }
    await muatPublik(true);
  },
  tambah() {
    if (!keadaan.publik) return beriPesan('Tunggu sampai data selesai dimuat.', true);
    if (keadaan.rute === 'pertandingan') formLaga(); else formTransaksi();
  },
  saringJenis(t) { keadaan.jenis = t.dataset.jenis; keadaan.halaman = 1; gambar(); },
  pindahHalaman(t) {
    keadaan.halaman = Number(t.dataset.ke);
    gambar();
    $('#judul-transaksi').scrollIntoView({ block: 'start' });
  },
  ulangHalaman() { delete keadaan.isiHalaman[keadaan.jenis + keadaan.halaman]; gambar(); },
  jenisLaporan(t) { keadaan.jenisLaporan = t.dataset.jenis; gambar(); },
  pilihBulan(t) { keadaan.bulan = t.dataset.bulan; gambar(); },
  lebihBanyak() { keadaan.saring.batas += 50; $('#hasil-saring').innerHTML = hasilSaring(); },
  bukaTransaksi(t) { formTransaksi(keadaan.transaksi.find((x) => x.id === t.dataset.id)); },
  bukaLaga(t) { formLaga(keadaan.publik.pertandingan.find((x) => x.id === t.dataset.id)); },
  tutupDialog() { dialog.close(); },
  gantiPin: formPin,
  aturTim: formTim,
  aturLogo: formLogo,
  aturPemegang: formPemegang,
  aturKategori: daftarKategori,
  aturEmail: formEmail,
  aturAdmin: daftarAdmin,
  async aturWarna(t) {
    const lama = document.documentElement.dataset.tema;
    document.documentElement.dataset.tema = t.dataset.warna;       // langsung terlihat, lalu disimpan
    try {
      await panggil('saveSettings', { warna_tema: t.dataset.warna });
      beriPesan('Warna aplikasi diganti.');
    } catch (err) { document.documentElement.dataset.tema = lama; beriPesan(err.message, true); }
  },
  async keluar() {
    panggil('logout').catch(() => {});
    akhiriSesi();
    location.hash = 'beranda';
  }
};

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-aksi]');
  if (t && !t.disabled) { const fokus = t.dataset; AKSI[fokus.aksi](t); kembalikanFokus(fokus); }
});
/** Setelah halaman digambar ulang, fokus keyboard kembali ke tombol yang sama. */
function kembalikanFokus(d) {
  if (document.activeElement !== document.body) return;
  const kunci = ['jenis', 'bulan', 'warna'].find((k) => d[k] !== undefined);
  if (kunci) $(`[data-aksi="${d.aksi}"][data-${kunci}="${d[kunci]}"]:not(:disabled)`)?.focus({ preventScroll: true });
}
document.addEventListener('keydown', (e) => {
  const t = e.target.closest?.('g[data-aksi]');
  if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); AKSI[t.dataset.aksi](t); kembalikanFokus(t.dataset); }
});
document.addEventListener('input', (e) => {
  const kunci = e.target.dataset?.saring;
  if (!kunci) return;
  keadaan.saring[kunci] = e.target.value;
  keadaan.saring.batas = 50;
  $('#hasil-saring').innerHTML = hasilSaring();
});
document.addEventListener('submit', (e) => {
  if (e.target.dataset.form !== 'masuk') return;
  e.preventDefault();
  const f = new FormData(e.target);
  jalankan(e.target, async () => {
    if (!f.get('pin')) salah('Isi PIN dulu.');
    mulaiSesi(await panggil('login', { pin: f.get('pin') }));
    location.hash = 'beranda';
    gambar();
    beriPesan('Selamat datang, ' + admin().nama + '.');
  });
});
dialog.addEventListener('cancel', (e) => { if ($('form', dialog)?.dataset.sibuk) e.preventDefault(); });
addEventListener('hashchange', gambar);

// ---------- Mulai ----------
function pembuka() {
  const p = $('#pembuka');
  p.innerHTML = `<div class="pembuka-logo">${htmlLogo()}<i></i></div><strong>${aman(atur().nama_tim)}</strong>`;
  const gambarLogo = $('img', p);
  // Kilau mengikuti bentuk logo, bukan kotaknya.
  if (gambarLogo) $('i', p).style.maskImage = $('i', p).style.webkitMaskImage = `url("${gambarLogo.src}")`;
  setTimeout(() => {
    p.classList.add('selesai');
    setTimeout(() => p.remove(), 350);
  }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 300 : 1300);
}

pakaiTampilan();
pembuka();
gambar();
muatPublik();
