# Areja FC Finance

Catatan kas tim sepak bola yang mudah dibaca semua orang, lengkap dengan hasil pertandingan.

- **Tanpa login:** saldo, laporan, statistik, dan 10 transaksi terakhir
- **Admin:** mencatat uang masuk dan keluar, foto bukti, hasil pertandingan
- **Admin Utama:** nama tim, logo, warna, kategori, admin, dan laporan bulanan lewat email

Mulai dari [panduan pemasangan](docs/PANDUAN-INSTALASI.md). Rancangan lengkap ada di [PRD](docs/PRD.md).

| Lokasi | Isi |
|---|---|
| `index.html`, `css/`, `js/`, `assets/` | Tampilan aplikasi (GitHub Pages) |
| `js/config.js` | Alamat server, satu-satunya berkas yang perlu diubah |
| `backend/Kode.gs` | Server, ditempel ke Google Apps Script |
| `tests/` | Pengujian server: `node --test tests/backend.test.js` |

Ikon: [Lucide](https://lucide.dev) (ISC). Huruf: Plus Jakarta Sans dan Barlow Condensed (SIL OFL).
