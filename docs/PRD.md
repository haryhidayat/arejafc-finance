# PRD FINAL: Areja FC Finance

Aplikasi catatan keuangan tim sepak bola berbasis Google Apps Script

| | |
|---|---|
| Versi | 1.0 |
| Tanggal | 23 Desember 2026 |
| Status | Disetujui pemilik |
| Bahasa aplikasi | Indonesia |
| Mata uang dan zona waktu | Rupiah, Asia/Jakarta (WIB) |

---

## 1. Ringkasan Eksekutif

Areja FC Finance adalah aplikasi web untuk mencatat uang masuk dan uang keluar tim sepak bola. Siapa saja yang punya link dapat melihat saldo, laporan, dan daftar transaksi tanpa login. Hanya admin yang dapat mencatat atau mengubah data.

Hasil pertandingan dan statistik menang/seri/kalah tersedia sebagai menu kedua.

Satu aplikasi dipakai untuk satu tim. Nama, logo, dan warna dapat diganti, sehingga tim lain dapat memakai salinannya sendiri tanpa mengubah kode program.

## 2. Latar Belakang dan Tujuan Produk

**Masalah:** kas tim perlu dicatat dengan rapi dan mudah dilihat bersama oleh pemain dan donatur, termasuk yang tidak terbiasa membaca laporan keuangan.

**Tujuan:**

1. Admin dapat mencatat satu transaksi dalam waktu kurang dari 30 detik.
2. Pengunjung langsung memahami saldo, total masuk, dan total keluar dari halaman pertama.
3. Pemilik menerima laporan bulanan lewat email tanpa harus membuatnya sendiri.
4. Tim lain dapat memakai aplikasi ini cukup dengan membuat salinan dan mengisi Pengaturan.

**Di luar cakupan versi 1:**

- Daftar anggota dan pelacakan siapa yang belum bayar patungan
- Banyak tim dalam satu aplikasi
- Pembayaran online
- Statistik per pemain, seperti pencetak gol
- Notifikasi WhatsApp

## 3. Target Pengguna dan Matriks Hak Akses

| Peran | Siapa | Cara masuk |
|---|---|---|
| Pengunjung | Pemain, donatur, siapa saja yang punya link | Tanpa login |
| Bendahara | Pemegang atau pencatat keuangan tim | PIN |
| Admin Utama | Pemilik/developer | PIN |

| Kemampuan | Pengunjung | Bendahara | Admin Utama |
|---|:---:|:---:|:---:|
| Lihat saldo, laporan, grafik | Ya | Ya | Ya |
| Lihat daftar transaksi di Beranda (20 per halaman) | Ya | Ya | Ya |
| Cari dan saring lengkap semua transaksi | – | Ya | Ya |
| Lihat foto bukti | – | Ya | Ya |
| Tambah, ubah, hapus transaksi | – | Ya | Ya |
| Lihat riwayat dan statistik pertandingan | Ya | Ya | Ya |
| Tambah, ubah, hapus pertandingan | – | Ya | Ya |
| Ganti PIN sendiri | – | Ya | Ya |
| Ganti nama tim, logo, warna | – | – | Ya |
| Kelola kategori dan pemegang keuangan | – | – | Ya |
| Kelola admin dan ganti PIN siapa pun | – | – | Ya |
| Atur email laporan bulanan | – | – | Ya |

Hak akses diperiksa di server pada setiap permintaan. Menyembunyikan tombol di layar saja tidak cukup.

**Pemegang Keuangan** adalah keterangan yang tampil di aplikasi (nama dan jabatan, misalnya "Bendahara"). Pengaturan ini tidak memberi hak akses; hak akses ditentukan oleh peran akun.

## 4. Arsitektur Data dan Integrasi Google Workspace

### 4.1 Gambaran sistem

| Bagian | Teknologi | Fungsi |
|---|---|---|
| Tampilan | HTML, CSS, JavaScript di GitHub Pages | Halaman yang dibuka pengguna |
| Server | Google Apps Script Web App | Memeriksa hak akses, menyimpan dan membaca data |
| Database | Google Sheets | Semua catatan |
| Berkas | Google Drive | Logo dan foto bukti |
| Email | MailApp dan pemicu terjadwal | Laporan bulanan |

Tampilan dan server dipisah agar link lebih rapi, tampilan lebih cepat dimuat, dan pembaruan tampilan cukup dilakukan lewat repo ini.

### 4.2 Struktur Google Sheets

**Transaksi**

| Kolom | Isi |
|---|---|
| id | Kode unik |
| tanggal | YYYY-MM-DD |
| jenis | `masuk` atau `keluar` |
| kategori_id | Merujuk ke Kategori |
| jumlah | Bilangan bulat rupiah, lebih dari 0 |
| keterangan | Contoh: "Patungan - Budi" |
| bukti_file_id | ID berkas Drive, boleh kosong |
| dicatat_oleh | ID admin |
| dibuat_pada, diubah_pada | Waktu |
| dihapus | TRUE/FALSE |

**Kategori:** id, nama, jenis, aktif

- Awal masuk: Donatur, Patungan, Hadiah, Lain-lain
- Awal keluar: Sewa Lapang, Bayar Turnamen, Perbaikan Lapangan, Lain-lain

**Pertandingan:** id, tanggal, lawan, jenis (Persahabatan/Turnamen/Liga), lokasi, gol_kita, gol_lawan, catatan, dicatat_oleh, dibuat_pada, diubah_pada, dihapus

**Admin:** id, nama, pin, peran (`utama`/`bendahara`), aktif, dibuat_pada

- Akun awal: satu Admin Utama dengan PIN `1234`.
- PIN disimpan apa adanya (tanpa hash) sesuai permintaan pemilik, dengan format kolom teks agar angka nol di depan tidak hilang.

**Pengaturan:** kunci, nilai

- `nama_aplikasi`, `nama_tim`, `logo_mode`, `logo_file_id`, `logo_versi`, `warna_tema`, `pemegang_nama`, `pemegang_jabatan`, `email_laporan`, `laporan_aktif`

**Log:** waktu, admin_id, aksi, data_id. PIN tidak pernah ditulis di sini.

### 4.3 Google Drive

- Folder `Areja FC Finance/Logo` dan `Areja FC Finance/Bukti`, keduanya **privat**.
- Foto bukti hanya dikirim lewat server setelah admin terbukti login. Tidak ada link Drive publik.
- Logo awal: `assets/logo-default.webp` (versi asli: `assets/logo-default.png`) di repo ini.

### 4.4 Script Properties

ID spreadsheet dan ID folder Drive disimpan di Script Properties, bukan di kode atau repo. Alamat email laporan hanya disimpan di sheet Pengaturan.

## 5. Persyaratan Fungsional

### F1. Beranda (publik)

*Sebagai pengunjung, saya ingin langsung melihat kondisi kas tim.*

- Menampilkan logo, nama tim, saldo, total masuk, dan total keluar.
- Saldo = seluruh pemasukan dikurangi seluruh pengeluaran yang tidak dihapus.
- Menampilkan 20 transaksi per halaman, diurutkan dari tanggal terbaru. Tombol Sebelumnya dan Berikutnya muncul bila lebih dari 20.
- Pemasukan berwarna hijau dengan tanda `+`, pengeluaran merah dengan tanda `-`. Makna tidak hanya bergantung pada warna.
- Menampilkan nama dan jabatan pemegang keuangan.
- Server mengirim paling banyak 20 transaksi per permintaan kepada pengunjung, tanpa informasi foto bukti dan pencatat.

### F2. Catat transaksi (admin)

*Sebagai bendahara, saya ingin mencatat transaksi dengan cepat.*

- Tombol **+** membuka form: jenis, jumlah, kategori, tanggal, keterangan, foto bukti.
- Pilihan kategori menyesuaikan jenis transaksi.
- Tanggal terisi hari ini. Jumlah otomatis berformat `Rp50.000`.
- Jumlah, kategori, dan tanggal wajib diisi. Foto bukti opsional.
- Foto dikecilkan otomatis di perangkat hingga **di bawah 75 KB** sebelum dikirim. Server menolak berkas yang melebihi batas atau bukan gambar.
- Tombol simpan yang ditekan dua kali tidak membuat transaksi ganda.
- Nama pencatat tersimpan otomatis.

### F3. Kelola transaksi (admin)

- Admin dapat melihat semua transaksi, mencari berdasarkan keterangan, dan menyaring berdasarkan bulan, jenis, dan kategori.
- Menghapus memerlukan konfirmasi. Data ditandai terhapus dan masih dapat dipulihkan lewat Google Sheets.

### F4. Laporan (publik)

- Pilihan bulan dan tahun, dengan ringkasan saldo awal, masuk, keluar, dan saldo akhir.
- Grafik batang masuk dan keluar untuk 6 bulan terakhir.
- Grafik lingkaran per kategori, dilengkapi nama kategori, jumlah, dan persentase.
- Angka laporan harus sama dengan perhitungan dari sheet Transaksi.

### F5. Pertandingan (menu kedua)

- Pengunjung melihat riwayat: tanggal, lawan, skor, dan label Menang, Seri, atau Kalah.
- Hasil dihitung otomatis dari skor.
- Statistik: jumlah main, menang, seri, kalah, gol masuk, gol kemasukan, dan selisih gol.
- Admin dapat menambah, mengubah, dan menghapus pertandingan.

### F6. Login dan PIN

- Admin cukup memasukkan PIN 4-6 angka. Aplikasi mengenali admin dari PIN-nya, sehingga setiap admin wajib punya PIN berbeda.
- Setelah 5 kali salah, halaman masuk terkunci selama 5 menit untuk semua orang. Admin yang sudah masuk tidak terganggu.
- Sesi login berlaku paling lama 6 jam.
- Selama PIN masih `1234`, aplikasi menampilkan pengingat untuk menggantinya.
- Setelah PIN diganti atau admin dinonaktifkan, sesi lama admin tersebut langsung tidak berlaku.
- PIN tidak pernah dikirim dari server ke layar.
- Jika Admin Utama lupa PIN, pemilik menggantinya langsung di sheet Admin.

### F7. Pengaturan (Admin Utama)

- **Identitas:** ubah nama aplikasi, nama tim, dan logo. Logo dikecilkan otomatis dengan latar transparan tetap terjaga.
- **Warna:** Biru (awal), Merah, Hijau, atau Hitam. Perubahan berlaku untuk semua pengunjung.
- **Pemegang keuangan:** nama dan jabatan.
- **Kategori:** tambah, ubah nama, nonaktifkan. Kategori yang sudah dipakai tidak dapat dihapus agar riwayat tetap utuh.
- **Admin:** tambah, ubah peran, ganti PIN, nonaktifkan. Nama admin harus unik, dan minimal satu Admin Utama harus tetap aktif.

### F8. Animasi pembuka

- Logo muncul dengan efek membesar halus dan kilau saat aplikasi dibuka, paling lama sekitar 1,5 detik.
- Logo awal adalah logo Areja FC. Jika admin menggantinya, animasi memakai logo baru.
- Jika logo gagal dimuat atau dihapus, tampil perisai otomatis berisi inisial tim dengan warna tema.
- Animasi ditiadakan bila perangkat memakai mode "kurangi gerakan".

### F9. Laporan bulanan lewat email

- Pada tanggal 1 pagi, sistem mengirim laporan bulan sebelumnya ke satu alamat email milik pemilik.
- Email berisi ringkasan, dengan lampiran PDF berisi rincian transaksi dan ringkasan kategori.
- Admin Utama dapat mengubah alamat, mematikan pengiriman, dan menekan **Kirim laporan percobaan**.
- Laporan bulan yang sama tidak terkirim dua kali secara otomatis.

## 6. Persyaratan Non-Fungsional dan Keterbatasan GAS

### 6.1 Target pemakaian dan kecepatan

- Sekitar 20 pengunjung per hari dan asumsi 5-20 transaksi per minggu.
- Data yang pernah dibuka tampil segera dari penyimpanan perangkat, lalu diperbarui dari server.
- Panggilan server GAS umumnya memerlukan beberapa detik, sehingga layar harus menampilkan status memuat.

### 6.2 Keterbatasan GAS

| Batasan | Penanganan |
|---|---|
| Satu proses dibatasi 6 menit | Baca dan tulis data sekaligus, bukan per baris |
| Email dibatasi kuota harian | Hanya satu email laporan per bulan |
| Dua admin dapat menyimpan bersamaan | Penulisan memakai `LockService` |
| Permintaan lintas domain terbatas | POST memakai `text/plain` berisi JSON |
| Data sementara maksimal 6 jam | Sesi login mengikuti batas ini |
| Jadwal tidak tepat ke menit | Email dikirim dalam rentang jam pagi |

### 6.3 Keamanan dan privasi

- **Risiko yang diterima pemilik:** PIN tersimpan apa adanya. Siapa pun yang dapat membuka spreadsheet dapat membaca PIN. Spreadsheet karena itu tidak boleh dibagikan.
- **Risiko yang diterima pemilik:** laporan terbuka bagi siapa saja yang punya link. Nama dalam keterangan semua transaksi ikut terlihat.
- Form mengingatkan admin agar tidak menulis nomor rekening atau nomor telepon di keterangan.
- Semua masukan divalidasi di server dan ditampilkan sebagai teks biasa untuk mencegah penyisipan kode. Teks yang diawali tanda rumus tidak boleh dijalankan sebagai rumus di Sheets.
- Repo tidak memuat PIN aktif, email pribadi, atau ID spreadsheet.

### 6.4 Kemudahan pakai

- Mengutamakan layar HP mulai lebar 360 px, tetap rapi di komputer.
- Memakai istilah sederhana seperti "Uang Masuk" dan "Uang Keluar".
- Ukuran teks utama minimal 16 px, area sentuh minimal 44 px, dan kontras teks minimal 4,5:1 di semua tema.

## 7. Spesifikasi Antarmuka dan Alur Kerja

### 7.1 Gaya visual

Mengikuti gambar referensi pemilik: bagian atas berwarna tema dengan saldo besar, panel putih bersudut membulat, daftar berikon, dan menu bawah dengan tombol **+** di tengah.

| Tema | Warna utama | Warna gelap |
|---|---|---|
| Biru (awal) | `#1E4DB7` | `#153A8A` |
| Merah | `#C81E1E` | `#8F1414` |
| Hijau | `#15803D` | `#0F5A2B` |
| Hitam | `#1F2937` | `#0B0F19` |

Latar halaman putih dan abu-abu sangat muda di semua tema. Logo diletakkan di atas bidang putih agar tetap jelas pada setiap warna.

### 7.2 Navigasi

| Posisi | Pengunjung | Admin |
|---|---|---|
| 1 | Beranda | Beranda |
| 2 | Laporan | Laporan |
| 3 (tengah) | – | **+** Catat |
| 4 | Pertandingan | Pertandingan |
| 5 | Masuk | Pengaturan |

Bendahara hanya melihat pilihan ganti PIN dan keluar di menu Pengaturan. Daftar semua transaksi dibuka dari **Lihat semua** di Beranda dan hanya tampil untuk admin.

### 7.3 Alur client-server

1. Halaman dibuka, animasi logo tampil, dan data publik diminta bersamaan.
2. Admin login. Server memeriksa PIN dan memberi token acak.
3. Setiap aksi admin menyertakan token. Server memeriksa sesi, status aktif, dan peran.
4. Server memvalidasi, mengunci, menyimpan, membuka kunci, lalu membersihkan cache.
5. Layar memperbarui saldo dan daftar, lalu menampilkan pesan berhasil atau gagal.

Format jawaban server: `{ "ok": true, "data": {} }` atau `{ "ok": false, "error": "pesan" }`.

| Aksi | Akses |
|---|---|
| `getPublicData` (saldo, laporan, dan pertandingan sekaligus), `getTransactionPage`, `getLogo`, `login` | Publik |
| `logout`, `changeOwnPin` | Admin |
| `listTransactions`, `saveTransaction`, `deleteTransaction`, `getProof` | Admin |
| `saveMatch`, `deleteMatch` | Admin |
| `getSettings`, `saveSettings`, `uploadLogo`, `saveCategory`, `saveAdmin`, `sendTestReport` | Admin Utama |

Token dan PIN dikirim dalam isi permintaan POST, tidak pernah di alamat link.

## 8. Rencana Deployment dan Pengujian

### 8.1 Struktur repo

```
index.html, css/, js/        tampilan (GitHub Pages)
assets/                      logo awal, ikon, huruf
backend/                     kode Google Apps Script
tests/                       pengujian server
docs/                        PRD dan panduan pemasangan
```

### 8.2 Tahap pemasangan

1. Buat proyek Apps Script di akun Google pemilik dan tempel kode `backend/`.
2. Jalankan `setup()` sekali untuk membuat spreadsheet, folder, kategori, akun awal, dan jadwal email.
3. Deploy sebagai Web App: dijalankan sebagai **pemilik**, akses **siapa saja**.
4. Isi alamat Web App di berkas konfigurasi tampilan.
5. Aktifkan GitHub Pages.
6. Login, ganti PIN awal, dan isi email laporan.

Fungsi `setup()` harus aman dijalankan ulang tanpa menghapus data. Pada akun GitHub gratis, GitHub Pages memerlukan repo publik.

**Untuk tim lain:** ulangi langkah di atas dengan salinan repo dan akun Google tim tersebut, lalu ganti nama, logo, dan warna di Pengaturan.

### 8.3 Pengujian penerimaan

| No | Skenario | Hasil yang diharapkan |
|---|---|---|
| 1 | Buka tanpa login | Tampil saldo, laporan, dan 20 transaksi per halaman |
| 2 | Panggil aksi admin tanpa token | Ditolak server |
| 3 | Masuk Rp500.000, keluar Rp200.000 | Saldo bertambah Rp300.000 |
| 4 | Unggah foto 5 MB | Tersimpan di bawah 75 KB dan tetap terbaca |
| 5 | Tekan simpan dua kali | Hanya satu transaksi tersimpan |
| 6 | Dua admin menyimpan bersamaan | Kedua transaksi tersimpan |
| 7 | Salah PIN 5 kali | Terkunci 5 menit |
| 8 | Bendahara mencoba mengubah logo | Ditolak server |
| 9 | Ganti logo dan warna | Berubah di Beranda dan animasi, termasuk di perangkat lain |
| 10 | Skor 3-1, 2-2, 0-1 | Menang 1, seri 1, kalah 1, selisih gol +1 |
| 11 | Kirim laporan percobaan | Email dan PDF diterima, angkanya sama dengan aplikasi |
| 12 | Nonaktifkan Admin Utama terakhir | Ditolak dengan pesan jelas |
| 13 | Isi keterangan dengan kode HTML atau rumus | Kode HTML tampil sebagai teks biasa, tanda rumus di awal dibuang |

---

### 🎨 Tahapan Khusus: Penentuan Visual UI/UX

> **Status:** referensi tampilan dan logo awal sudah diterima dari pemilik. Langkah berikut hanya diperlukan bila ingin mencoba gaya lain.

1. **Unggah Referensi:** Silakan unggah referensi gambaran aplikasi, skema warna, dan karakteristik UI/UX yang diinginkan untuk website ini.
2. **Jika Belum Ada Gambaran:**
   - **COPY** seluruh teks dokumen PRD FINAL di atas.
   - Buka **Google Stitch**, lalu **PASTE** hasil PRD tadi ke dalamnya.
   - Cek dan unduh hasil visualisasi UI/UX yang dibuat Google Stitch.
   - Unggah kembali file gambar hasil UI/UX tersebut ke percakapan ini untuk dibedah dan diterapkan model desainnya.
