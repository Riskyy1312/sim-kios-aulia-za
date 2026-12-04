# SIM Kios AULIA ZA — Demo Web App

Demo sistem informasi manajemen untuk kios kelontong: kasir, stok barang, laporan penjualan, dan analisis ABC. Dibuat dengan **HTML, CSS, dan JavaScript murni** (ES modules), tanpa framework, tanpa build step, dan **tanpa database**.

Demo ini berjalan sepenuhnya di peramban. Data contoh disimpan di `localStorage` perangkat pengunjung dan dibuat ulang setiap hari, jadi Beranda, laporan, dan peringatan kedaluwarsa selalu terlihat relevan.

## Mencoba

Buka situs demo (GitHub Pages) atau jalankan secara lokal:

```bash
# dari akar folder proyek, pilih salah satu
npx serve .
# atau
python3 -m http.server 8080
```

Lalu buka `http://localhost:8080`. Jangan membuka `index.html` lewat `file://` karena modul ES membutuhkan server statis.

## Yang bisa dicoba

- **Beranda** — penjualan dan untung hari ini, penjualan terakhir, stok hampir habis, dan peringatan kedaluwarsa.
- **Kasir** — cari barang, susun keranjang, bayar dengan uang cepat, lihat kembalian, batalkan penjualan hari ini, dan catat pakai pribadi.
- **Stok Barang** — tambah barang, tambah stok per batch dengan harga beli dan tanggal kedaluwarsa, koreksi stok, rincian stok masuk, arsip, dan buang stok kedaluwarsa.
- **Laporan** — rekap harian, grafik penjualan SVG, untung per barang, perlu dibeli per supplier, pemakaian pribadi, kedaluwarsa, unduh CSV, dan cetak PDF lewat dialog cetak peramban.
- **Analisis ABC** — kelompok Laku, Kurang laku, dan Nggak laku beserta rekomendasi tindakan.

Data contoh mencakup 30 barang, 5 supplier, 70 hari riwayat penjualan, beberapa batch kedaluwarsa, stok menipis/habis, dan pemakaian pribadi. Semua nama, angka, dan transaksi bersifat fiktif.

Untuk mengembalikan data contoh: buka **Bantuan** di halaman mana pun → **Data demo** → **Muat ulang data contoh**.

## Catatan mode demo

- Tidak ada permintaan jaringan sama sekali: tanpa database, API, CDN, akun, atau kunci rahasia.
- Data hanya milik peramban pengunjung. Menghapus data situs akan memunculkan data contoh baru.
- Data contoh otomatis dibuat ulang pada hari berikutnya (WIT) agar demo tetap segar.
- Karena itu, perubahan yang dibuat pengunjung tidak bertahan sebagai data bersama antarperangkat. Ini memang batas demo, bukan aplikasi produksi.
- Perubahan stok tetap hanya lewat fungsi data di `js/demo-db.js`, meniru fungsi RPC pada versi aslinya.
- Semua teks pengguna ditampilkan dengan `textContent`, bukan `innerHTML`.

## Struktur

```
index.html            kerangka halaman, sidebar, lima rute hash
css/tokens.css        token warna (satu-satunya sumber warna)
css/app.css           tata letak dan komponen dasar
css/komponen.css      komponen antarmuka
js/main.js            perutean hash dan perpindahan halaman
js/beranda.js         halaman Beranda
js/kasir.js           halaman Kasir (Penjualan, Riwayat, Pakai pribadi)
js/stok.js            halaman Stok Barang
js/laporan.js         halaman Laporan dan dokumen cetak
js/abc.js             halaman Analisis ABC
js/komponen.js        komponen bersama (kartu, tabel, dialog, grafik, dsb.)
js/data.js            pembacaan data dan util tanggal/rupiah
js/db.js              antarmuka akses data (jalankan, RPC, status)
js/demo-db.js         mesin data lokal dan fungsi stok
js/demo-data.js       pembuat data contoh harian
js/ikon.js            ikon SVG
assets/fonts/         fonta lokal
scripts/uji-demo.mjs  uji mesin data demo
scripts/uji-kontras.mjs  uji kontras palet
docs/                 PRD, catatan UI/warna, dan dokumen pengujian
```

## Uji

```bash
node scripts/uji-demo.mjs
node scripts/uji-kontras.mjs
```

`uji-demo.mjs` memeriksa pembacaan relasi, invarian stok (stok = jumlah sisa batch), penjualan idempoten, pembatalan, stok masuk, koreksi, pemakaian pribadi, dan buang kedaluwarsa tanpa peramban.

## Teknologi

HTML, CSS, JavaScript (ES modules), `localStorage`, SVG buatan sendiri, dan fitur cetak peramban. Tanpa dependensi runtime, tanpa build step, tanpa layanan pihak ketiga.

## Tentang versi asli

Proyek ini awalnya dibuat untuk kios keluarga dengan Supabase sebagai database bersama dan fungsi RPC PostgreSQL. Untuk versi portofolio publik, seluruh akses database, konfigurasi kunci, dan fitur administrasi reset dihapus; perilakunya kini disimulasikan penuh di peramban. PRD di `docs/` dipertahankan sebagai catatan desain versi asli.
