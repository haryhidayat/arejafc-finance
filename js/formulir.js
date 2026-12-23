// Dialog dan formulir.
const dialog = $('#dialog');

/** kirim(formData, form) dijalankan saat form dikirim. Dialog tertutup bila tidak ada galat. */
function bukaDialog({ judul, isi, tombol, bawah = '', kirim }) {
  dialog.innerHTML = `<form novalidate><header><h2 id="dialog-judul">${judul}</h2><button type="button" class="tombol-bulat gelap" data-aksi="tutupDialog" aria-label="Tutup">${ikon('tutup')}</button></header>
    <div class="dialog-isi">${isi}</div>
    <footer><p class="galat" role="alert" hidden></p>${tombol ? `<button class="tombol lebar" type="submit">${tombol}</button>` : ''}${bawah}</footer></form>`;
  const form = $('form', dialog);
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!kirim) return;
    await jalankan(form, async () => {
      const lanjut = await kirim(new FormData(form), form);
      if (lanjut !== false && $('form', dialog) === form) dialog.close();
    });
  };
  if (!dialog.open) dialog.showModal();
}

/** Mengunci form selama proses, supaya tidak terkirim dua kali. */
async function jalankan(form, kerja) {
  if (form.dataset.sibuk) return;
  const galat = $('.galat', form);
  const tombol = $('[type=submit]', form);
  const teks = tombol?.textContent;
  form.dataset.sibuk = '1';
  galat.hidden = true;
  form.querySelectorAll('button, input, select').forEach((x) => { x.dataset.mati = x.disabled ? '1' : ''; });
  const data = kerja();                       // FormData dibaca sebelum kolom dinonaktifkan
  form.querySelectorAll('button, input, select').forEach((x) => { x.disabled = true; });
  if (tombol) tombol.innerHTML = '<i class="putar"></i>Sebentar...';
  try {
    await data;
  } catch (err) {
    galat.textContent = err.message;
    galat.hidden = false;
    if (!(err instanceof GalatServer) && !err.untukPengguna) console.error(err);
  } finally {
    delete form.dataset.sibuk;
    form.querySelectorAll('button, input, select').forEach((x) => { x.disabled = x.dataset.mati === '1'; });
    if (tombol) tombol.textContent = teks;
  }
}

function salah(pesan) { const e = new Error(pesan); e.untukPengguna = true; throw e; }

function tanyaDulu(judul, teks, tombol) {
  const d = $('#tanya');
  d.innerHTML = `<form method="dialog"><h2 id="tanya-judul">${judul}</h2><p>${teks}</p><footer class="berdampingan"><button class="tombol kedua" value="">Batal</button><button class="tombol bahaya" value="ya">${tombol}</button></footer></form>`;
  d.returnValue = '';
  d.showModal();
  return new Promise((oke) => d.addEventListener('close', () => oke(d.returnValue === 'ya'), { once: true }));
}

const kolom = (label, atribut, bantuan = '') => `<label class="kolom-isi">${label}<input ${atribut}>${bantuan ? `<small>${bantuan}</small>` : ''}</label>`;
const pilihanJenis = (nama, daftar, terpilih) => `<div class="saklar">${daftar.map(([v, t]) => `<label class="s-${v}"><input type="radio" name="${nama}" value="${v}"${v === terpilih ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
const saklarAktif = (aktif, teks) => `<label class="saklar-aktif"><span>${teks}</span><input type="checkbox" role="switch" name="aktif"${aktif ? ' checked' : ''}></label>`;

// ---------- Transaksi ----------
function formTransaksi(lama) {
  const id = lama?.id || idBaru();
  const jenisAwal = lama?.jenis || 'masuk';
  let bukti = '';
  let hapusBukti = false;
  bukaDialog({
    judul: lama ? 'Ubah transaksi' : 'Catat transaksi',
    tombol: 'Simpan',
    bawah: lama ? `<button type="button" class="tombol tipis lebar" data-hapus>${ikon('hapus')}Hapus transaksi</button>` : '',
    isi: `${pilihanJenis('jenis', [['masuk', 'Uang masuk'], ['keluar', 'Uang keluar']], jenisAwal)}
      <label class="kolom-isi uang">Jumlah uang<span><b>Rp</b><input name="jumlah" inputmode="numeric" autocomplete="off" placeholder="0" value="${lama ? ribuan(lama.jumlah) : ''}"></span></label>
      <fieldset class="kolom-isi"><legend>Kategori</legend><div class="pilihan-baris bungkus" id="pilih-kategori"></div></fieldset>
      ${kolom('Tanggal', `type="date" name="tanggal" max="${hariIni()}" value="${lama?.tanggal || hariIni()}"`)}
      ${kolom('Keterangan (boleh kosong)', `name="keterangan" maxlength="120" autocomplete="off" placeholder="Contoh: Patungan Budi" value="${aman(lama?.keterangan)}"`, 'Bisa dilihat semua orang. Jangan tulis nomor rekening atau nomor HP.')}
      <div class="kolom-isi"><span>Foto bukti (boleh kosong)</span><div class="foto" id="foto"></div><input type="file" accept="image/*" id="berkas" class="tersembunyi" tabindex="-1" aria-label="Pilih foto bukti"></div>`,
    async kirim(f) {
      const jumlah = Number(String(f.get('jumlah')).replace(/\D/g, ''));
      if (!jumlah) salah('Isi jumlah uangnya dulu.');
      if (!f.get('kategori_id')) salah('Pilih salah satu kategori.');
      if (!f.get('tanggal')) salah('Isi tanggalnya dulu.');
      const hasil = await panggil('saveTransaction', {
        id, baru: !lama, jenis: f.get('jenis'), jumlah, kategori_id: f.get('kategori_id'),
        tanggal: f.get('tanggal'), keterangan: f.get('keterangan'), bukti, hapus_bukti: hapusBukti
      });
      if (keadaan.transaksi) {
        keadaan.transaksi = null;
        muatTransaksi();
      }
      beriPesan(`${hasil.jenis === 'masuk' ? 'Uang masuk' : 'Uang keluar'} ${rupiah(hasil.jumlah)} tersimpan.`);
    }
  });

  const tampilKategori = () => {
    const jenis = $('[name=jenis]:checked', dialog).value;
    $('#pilih-kategori').innerHTML = keadaan.publik.kategori
      .filter((k) => k.jenis === jenis && (k.aktif || k.id === lama?.kategori_id))
      .map((k) => `<label class="keping"><input type="radio" name="kategori_id" value="${aman(k.id)}"${k.id === lama?.kategori_id ? ' checked' : ''}><span>${ikon(ikonKategori(k.nama, jenis))}${aman(k.nama)}</span></label>`).join('');
  };
  const tampilFoto = (keterangan = '') => {
    const ada = bukti || (lama?.ada_bukti && !hapusBukti);
    $('#foto').innerHTML = (bukti ? `<img src="${bukti}" alt="Foto bukti yang dipilih">` : '') +
      `<button type="button" class="tombol kedua" data-foto="pilih">${ikon('kamera')}${ada ? 'Ganti foto' : 'Tambah foto'}</button>` +
      (ada && !bukti ? '<button type="button" class="tombol kedua" data-foto="lihat">Lihat foto</button>' : '') +
      (ada ? '<button type="button" class="tombol tipis" data-foto="buang">Hapus foto</button>' : '') + (keterangan ? `<small>${keterangan}</small>` : '');
  };
  tampilKategori();
  tampilFoto();
  const form = $('form', dialog);
  form.addEventListener('change', async (e) => {
    if (e.target.name === 'jenis') tampilKategori();
    if (e.target.id !== 'berkas' || !e.target.files[0]) return;
    const galat = $('.galat', form);
    galat.hidden = true;
    try {
      const g = await kecilkanGambar(e.target.files[0], false);
      bukti = g.url;
      tampilFoto(`Foto dikecilkan menjadi ${g.kb} KB.`);
    } catch (err) { galat.textContent = err.message; galat.hidden = false; }
    e.target.value = '';
  });
  $('[name=jumlah]', form).addEventListener('input', (e) => {
    const angka = e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 12);
    e.target.value = angka ? ribuan(Number(angka)) : '';
  });
  form.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-foto], [data-hapus]');
    if (!t) return;
    if (t.dataset.foto === 'pilih') $('#berkas').click();
    if (t.dataset.foto === 'buang') { bukti = ''; hapusBukti = true; tampilFoto(); }
    if (t.dataset.foto === 'lihat') {
      t.disabled = true;
      t.textContent = 'Memuat...';
      try {
        const { gambar } = await panggil('getProof', { id });
        $('#foto').insertAdjacentHTML('afterbegin', `<img src="${aman(gambar)}" alt="Foto bukti">`);
        t.remove();
      } catch (err) { t.disabled = false; t.textContent = 'Lihat foto'; beriPesan(err.message, true); }
    }
    if ('hapus' in t.dataset && await tanyaDulu('Hapus transaksi ini?', `${aman(lama.keterangan || kategoriDari(lama.kategori_id).nama)}, ${rupiah(lama.jumlah)}. Saldo akan dihitung ulang.`, 'Hapus')) {
      await jalankan(form, async () => {
        await panggil('deleteTransaction', { id });
        keadaan.transaksi = keadaan.transaksi?.filter((x) => x.id !== id) || null;
        gambar();
        dialog.close();
        beriPesan('Transaksi dihapus.');
      });
    }
  });
  if (!lama) $('[name=jumlah]', form).focus();
}

// ---------- Pertandingan ----------
function formLaga(lama) {
  const id = lama?.id || idBaru();
  bukaDialog({
    judul: lama ? 'Ubah pertandingan' : 'Catat pertandingan',
    tombol: 'Simpan',
    bawah: lama ? `<button type="button" class="tombol tipis lebar" data-hapus>${ikon('hapus')}Hapus pertandingan</button>` : '',
    isi: `${kolom('Tim lawan', `name="lawan" maxlength="40" autocomplete="off" value="${aman(lama?.lawan)}"`)}
      <div class="isi-skor"><label>${aman(atur().nama_tim)}<input name="gol_kita" inputmode="numeric" maxlength="2" autocomplete="off" value="${lama?.gol_kita ?? ''}"></label><i>-</i><label>Lawan<input name="gol_lawan" inputmode="numeric" maxlength="2" autocomplete="off" value="${lama?.gol_lawan ?? ''}"></label></div>
      ${pilihanJenis('jenis', [['Persahabatan', 'Persahabatan'], ['Turnamen', 'Turnamen'], ['Liga', 'Liga']], lama?.jenis || 'Persahabatan')}
      ${kolom('Tanggal', `type="date" name="tanggal" max="${hariIni()}" value="${lama?.tanggal || hariIni()}"`)}
      ${kolom('Lokasi (boleh kosong)', `name="lokasi" maxlength="60" autocomplete="off" value="${aman(lama?.lokasi)}"`)}
      ${kolom('Catatan (boleh kosong)', `name="catatan" maxlength="160" autocomplete="off" value="${aman(lama?.catatan)}"`)}`,
    async kirim(f) {
      if (!f.get('lawan').trim()) salah('Isi nama tim lawan dulu.');
      if (![f.get('gol_kita'), f.get('gol_lawan')].every((x) => /^\d{1,2}$/.test(x))) salah('Isi kedua skor dengan angka.');
      await panggil('saveMatch', { ...Object.fromEntries(f), id, baru: !lama });
      beriPesan('Hasil pertandingan tersimpan.');
    }
  });
  const form = $('form', dialog);
  $('[data-hapus]', form)?.addEventListener('click', async () => {
    if (!await tanyaDulu('Hapus pertandingan ini?', `Lawan ${aman(lama.lawan)}, ${tanggalPendek(lama.tanggal)}. Statistik akan dihitung ulang.`, 'Hapus')) return;
    await jalankan(form, async () => { await panggil('deleteMatch', { id }); dialog.close(); beriPesan('Pertandingan dihapus.'); });
  });
}

// ---------- Pengaturan ----------
function formTim() {
  const a = atur();
  bukaDialog({
    judul: 'Nama tim dan aplikasi', tombol: 'Simpan',
    isi: kolom('Nama tim', `name="nama_tim" maxlength="40" value="${aman(a.nama_tim)}"`) + kolom('Nama aplikasi', `name="nama_aplikasi" maxlength="40" value="${aman(a.nama_aplikasi)}"`),
    async kirim(f) { await panggil('saveSettings', Object.fromEntries(f)); beriPesan('Nama tersimpan.'); }
  });
}

function formLogo() {
  let baru = '';
  bukaDialog({
    judul: 'Logo tim', tombol: 'Simpan logo',
    isi: `<div class="pratinjau" id="pratinjau">${htmlLogo()}</div><p class="tengah">Gambar PNG dengan latar transparan paling bagus. Ukurannya dikecilkan otomatis.</p>
      <button type="button" class="tombol kedua lebar" data-logo="pilih">${ikon('gambar')}Pilih gambar</button><input type="file" accept="image/*" id="berkas" class="tersembunyi" tabindex="-1" aria-label="Pilih logo">
      <div class="berdampingan"><button type="button" class="tombol tipis" data-logo="bawaan">Logo awal</button><button type="button" class="tombol tipis" data-logo="inisial">Perisai inisial</button></div>`,
    async kirim() {
      if (!baru) salah('Pilih gambar logo dulu.');
      await panggil('uploadLogo', { gambar: baru });
      beriPesan('Logo baru tersimpan.');
    }
  });
  const form = $('form', dialog);
  form.addEventListener('click', (e) => {
    const mode = e.target.closest('[data-logo]')?.dataset.logo;
    if (mode === 'pilih') $('#berkas').click();
    else if (mode) jalankan(form, async () => { await panggil('saveSettings', { logo_mode: mode }); dialog.close(); beriPesan('Logo diganti.'); });
  });
  $('#berkas').addEventListener('change', async (e) => {
    const galat = $('.galat', form);
    galat.hidden = true;
    try {
      baru = (await kecilkanGambar(e.target.files[0], true)).url;
      $('#pratinjau').innerHTML = `<img src="${baru}" alt="Logo yang dipilih">`;
    } catch (err) { galat.textContent = err.message; galat.hidden = false; }
  });
}

function formPemegang() {
  const a = atur();
  bukaDialog({
    judul: 'Pemegang keuangan', tombol: 'Simpan',
    isi: `<p>Nama ini tampil di Beranda, supaya semua tahu siapa yang memegang uang kas.</p>` +
      kolom('Nama', `name="pemegang_nama" maxlength="40" autocomplete="off" value="${aman(a.pemegang_nama)}"`) + kolom('Jabatan', `name="pemegang_jabatan" maxlength="40" autocomplete="off" value="${aman(a.pemegang_jabatan)}"`),
    async kirim(f) { await panggil('saveSettings', Object.fromEntries(f)); beriPesan('Pemegang keuangan tersimpan.'); }
  });
}

function daftarKategori() {
  const bagian = (jenis) => `<h3>Uang ${jenis}</h3>${keadaan.publik.kategori.filter((k) => k.jenis === jenis).map((k) => `<button type="button" class="butir${k.aktif ? '' : ' redup'}" data-id="${aman(k.id)}">${ikon(ikonKategori(k.nama, jenis))}<span><strong>${aman(k.nama)}</strong>${k.aktif ? '' : '<small>Tidak aktif</small>'}</span>${ikon('ubah')}</button>`).join('')}
    <button type="button" class="tombol kedua lebar" data-baru="${jenis}">${ikon('tambah')}Kategori uang ${jenis}</button>`;
  bukaDialog({ judul: 'Kategori', isi: bagian('masuk') + bagian('keluar') });
  $('.dialog-isi', dialog).addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (t) formKategori(keadaan.publik.kategori.find((k) => k.id === t.dataset.id), t.dataset.baru);
  });
}

function formKategori(lama, jenis) {
  bukaDialog({
    judul: lama ? 'Ubah kategori' : `Kategori uang ${jenis} baru`, tombol: 'Simpan',
    isi: kolom('Nama kategori', `name="nama" maxlength="30" autocomplete="off" value="${aman(lama?.nama)}"`) +
      (lama ? saklarAktif(lama.aktif, 'Tampilkan saat mencatat') + '<p>Kategori yang dimatikan tetap ada di laporan lama.</p>' : ''),
    async kirim(f) {
      await panggil('saveCategory', { id: lama?.id, jenis, nama: f.get('nama'), aktif: !lama || f.get('aktif') === 'on' });
      daftarKategori();
      beriPesan('Kategori tersimpan.');
      return false;
    }
  });
}

async function bukaSetelan(judul, tampil) {
  bukaDialog({ judul, isi: rangka });
  const form = $('form', dialog);
  try {
    const setelan = await panggil('getSettings');
    if ($('form', dialog) === form && dialog.open) tampil(setelan);
  } catch (err) {
    if ($('form', dialog) === form) $('.dialog-isi', dialog).innerHTML = `<p class="galat" role="alert">${aman(err.message)}</p>`;
  }
}

function formEmail() {
  bukaSetelan('Laporan bulanan', (s) => {
    bukaDialog({
      judul: 'Laporan bulanan', tombol: 'Simpan',
      bawah: '<button type="button" class="tombol kedua lebar" data-coba>Kirim laporan percobaan</button>',
      isi: `<p>Setiap tanggal 1 pagi, laporan bulan sebelumnya dikirim ke email ini beserta lampiran PDF.</p>` +
        kolom('Alamat email', `type="email" name="email_laporan" autocomplete="email" value="${aman(s.email_laporan)}"`) + saklarAktif(s.laporan_aktif, 'Kirim otomatis'),
      async kirim(f) { await simpan(f); beriPesan('Pengaturan laporan tersimpan.'); }
    });
    const simpan = (f) => panggil('saveSettings', { email_laporan: f.get('email_laporan'), laporan_aktif: f.get('aktif') === 'on' });
    const form = $('form', dialog);
    $('[data-coba]', form).addEventListener('click', () => {
      const f = new FormData(form);
      jalankan(form, async () => { await simpan(f); await panggil('sendTestReport'); beriPesan('Laporan percobaan dikirim. Periksa email Anda.'); dialog.close(); });
    });
  });
}

function daftarAdmin() {
  bukaSetelan('Kelola admin', (s) => {
    bukaDialog({
      judul: 'Kelola admin',
      isi: s.admin.map((a) => `<button type="button" class="butir${a.aktif ? '' : ' redup'}" data-id="${aman(a.id)}">${ikon('orang')}<span><strong>${aman(a.nama)}</strong><small>${a.peran === 'utama' ? 'Admin Utama' : 'Bendahara'}${a.aktif ? '' : ', tidak aktif'}</small></span>${ikon('ubah')}</button>`).join('') +
        `<button type="button" class="tombol kedua lebar" data-baru>${ikon('tambah')}Tambah admin</button>`
    });
    $('.dialog-isi', dialog).addEventListener('click', (e) => {
      const t = e.target.closest('button');
      if (t) formAdmin(s.admin.find((a) => a.id === t.dataset.id));
    });
  });
}

function formAdmin(lama) {
  bukaDialog({
    judul: lama ? 'Ubah admin' : 'Tambah admin', tombol: 'Simpan',
    isi: kolom('Nama', `name="nama" maxlength="30" autocomplete="off" value="${aman(lama?.nama)}"`, 'Tercatat di setiap transaksi yang ditulis admin ini.') +
      kolom(lama ? 'PIN baru (kosongkan bila tidak diganti)' : 'PIN', 'name="pin" inputmode="numeric" maxlength="6" autocomplete="off"', '4 sampai 6 angka, harus berbeda dari admin lain.') +
      `<fieldset class="kolom-isi"><legend>Peran</legend>${pilihanJenis('peran', [['bendahara', 'Bendahara'], ['utama', 'Admin Utama']], lama?.peran || 'bendahara')}<small>Bendahara hanya mencatat transaksi dan pertandingan. Admin Utama bisa mengatur semuanya.</small></fieldset>` +
      (lama ? saklarAktif(lama.aktif, 'Boleh masuk') : ''),
    async kirim(f) {
      if (!f.get('nama').trim()) salah('Isi nama admin dulu.');
      if ((!lama || f.get('pin')) && !/^\d{4,6}$/.test(f.get('pin'))) salah('PIN harus 4 sampai 6 angka.');
      const hasil = await panggil('saveAdmin', { id: lama?.id, nama: f.get('nama'), pin: f.get('pin'), peran: f.get('peran'), aktif: !lama || f.get('aktif') === 'on' });
      if (hasil.sesi) mulaiSesi(hasil.sesi);
      else if (lama?.id === admin().id) { akhiriSesi(); return; }
      gambar();
      beriPesan('Data admin tersimpan.');
      if (!adminUtama()) return;
      daftarAdmin();
      return false;
    }
  });
}

function formPin() {
  const pin = (nama, isi) => `type="password" name="${nama}" inputmode="numeric" maxlength="6" autocomplete="${isi}"`;
  bukaDialog({
    judul: 'Ganti PIN', tombol: 'Ganti PIN',
    isi: kolom('PIN sekarang', pin('pin_lama', 'current-password')) + kolom('PIN baru', pin('pin_baru', 'new-password'), '4 sampai 6 angka. Enam angka lebih aman.') + kolom('Ulangi PIN baru', pin('ulang', 'new-password')),
    async kirim(f) {
      if (!/^\d{4,6}$/.test(f.get('pin_baru'))) salah('PIN baru harus 4 sampai 6 angka.');
      if (f.get('pin_baru') !== f.get('ulang')) salah('PIN baru dan ulangannya tidak sama.');
      mulaiSesi(await panggil('changeOwnPin', { pin_lama: f.get('pin_lama'), pin_baru: f.get('pin_baru') }));
      gambar();
      beriPesan('PIN berhasil diganti.');
    }
  });
}
