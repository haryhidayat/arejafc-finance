# Panduan Pemasangan

Ada dua bagian: **server** (Google Apps Script) dan **tampilan** (GitHub Pages). Kerjakan berurutan.

## Bagian 1. Server

1. Buka proyek Anda di [script.google.com](https://script.google.com). Pakai akun Google yang akan menyimpan data kas.
2. Buka berkas `Kode.gs` (atau `Code.gs`), hapus semua isinya, lalu tempel seluruh isi [`backend/Kode.gs`](../backend/Kode.gs). Klik ikon **Simpan**.
3. Klik ikon roda gigi **Project Settings**, lalu centang **Show "appsscript.json" manifest file in editor**.
4. Kembali ke **Editor**, buka `appsscript.json`, ganti isinya dengan [`backend/appsscript.json`](../backend/appsscript.json), lalu **Simpan**.
5. Di bagian atas editor, pilih fungsi **`setup`**, lalu klik **Run**.
6. Google akan meminta izin. Klik **Review permissions** dan pilih akun Anda. Bila muncul "Google hasn't verified this app", klik **Advanced**, lalu **Go to ... (unsafe)**. Peringatan ini wajar karena aplikasinya buatan sendiri.
7. Tunggu sampai log menampilkan **SETUP SELESAI**. Di Google Drive akan muncul folder **Areja FC Finance** berisi database.

### Pasang ke link yang sudah ada

Langkah ini membuat link `/exec` Anda tidak berubah:

1. Klik **Deploy**, lalu **Manage deployments**.
2. Klik ikon **pensil** pada deployment yang aktif.
3. Pada **Version**, pilih **New version**.
4. Pastikan **Execute as: Me** dan **Who has access: Anyone**.
5. Klik **Deploy**.

**Cek hasilnya:** buka link `/exec` di browser. Bila muncul tulisan `Server aktif`, server sudah siap.

> Belum punya deployment? Pilih **Deploy > New deployment > Web app**, lalu salin link `/exec` ke `js/config.js`.

## Bagian 2. Tampilan

1. Buka repo di GitHub, lalu **Settings > Pages**.
2. **Source:** pilih **Deploy from a branch**.
3. **Branch:** pilih branch yang berisi aplikasi (biasanya `main`), folder **/ (root)**, lalu klik **Save**.
4. Tunggu 1-2 menit, lalu muat ulang halaman itu. Alamat aplikasi akan muncul di bagian atas.

## Bagian 3. Pertama kali masuk

1. Buka aplikasi, ketuk **Masuk**, lalu isi PIN `1234`.
2. **Segera ganti PIN** lewat peringatan kuning di Beranda. PIN 6 angka lebih aman.
3. Buka **Pengaturan** dan isi pemegang keuangan, admin lain, serta email laporan. Email awalnya memakai akun Google Anda.
4. Di **Laporan bulanan**, ketuk **Kirim laporan percobaan** dan periksa email Anda.

Di HP, buka menu browser lalu pilih **Tambahkan ke layar utama** agar aplikasi mudah dibuka.

## Hal penting

- **Jangan bagikan file Google Sheets-nya.** PIN tersimpan apa adanya di sheet `Admin`.
- **Lupa PIN?** Buka sheet `Admin`, lalu ganti isi kolom `pin` dengan 4-6 angka. Setiap admin harus punya PIN berbeda.
- **Salah hapus?** Di sheet `Transaksi` atau `Pertandingan`, ubah kolom `dihapus` menjadi `FALSE`.
- Perubahan yang dibuat langsung di Sheets muncul di aplikasi paling lama 5 menit kemudian.
- Setiap kali `Kode.gs` diubah, ulangi langkah **Pasang ke link yang sudah ada**.

## Bila ada masalah

| Yang terlihat | Penyebab dan solusi |
|---|---|
| "Server belum siap" di aplikasi | Kode belum ditempel atau versi baru belum di-deploy. Ulangi "Pasang ke link yang sudah ada" |
| "Aplikasi belum disiapkan" | Jalankan fungsi `setup` |
| "Tidak bisa terhubung" | Periksa internet, dan pastikan akses deployment adalah **Anyone** |
| Halaman 404 | Tunggu 2 menit, lalu periksa pilihan branch dan folder di **Settings > Pages** |
| Tampilan masih versi lama | Tekan **Ctrl+Shift+R**, atau tutup dan buka lagi browser HP |
| Email laporan tidak masuk | Periksa folder Spam dan alamat di Pengaturan |

## Untuk tim lain

1. Salin repo ini ke akun tim tersebut.
2. Ulangi Bagian 1 dengan akun Google tim itu, memakai proyek Apps Script dan deployment baru.
3. Di `js/config.js`, isi link `/exec` yang baru serta nama tim.
4. Ganti `assets/logo-default.webp` dan `assets/ikon.png` dengan logo tim itu. Logo juga bisa diunggah lewat Pengaturan.
