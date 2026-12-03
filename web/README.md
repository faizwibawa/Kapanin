# Kapanin — laboratorium diskon

Website MVP satu toko ini menghubungkan dashboard ke model T-Learner hasil `notebooks/main.ipynb`. Saat halaman dibuka, server memuat `outputs/main/simulated_discount_tlearner.joblib`, data produk, dan hasil eksperimen. Form skenario mengirim stok dan hari menuju kedaluwarsa ke `POST /api/recommend`; server menjalankan keempat model diskon, menerapkan batas margin, lalu mengembalikan opsi dengan estimasi laba terbesar.

**Semua data dan hasil model diskon di website adalah simulasi sintetis.** Belum ada validasi efek diskon pada toko nyata. Website ini tidak mengubah harga, stok, atau transaksi di Supabase. Snapshot keputusan adalah 30 September 2026; perubahan input pada form adalah skenario hipotetis pada tanggal tersebut.

## Menjalankan

Dari root repo:

```bash
conda env create -f environment.yml
conda activate kapanin-analysis
python web/server.py
```

Buka `http://127.0.0.1:8000`. Bila environment sudah dibuat, jalankan `conda env update -f environment.yml --prune`. `KAPANIN_WEB_PORT` dapat mengubah port. Model dan file di `outputs/main/` harus tersedia; jalankan notebook dari awal sampai akhir untuk membuat ulang artefak. Server hanya mendengarkan pada `127.0.0.1` untuk penggunaan lokal.

## API lokal

- `GET /api/overview`: ringkasan eksperimen dan evaluasi data uji.
- `GET /api/products?q=...&category=...`: 80 produk eksperimen yang dapat dicari.
- `POST /api/recommend`: JSON `{"product_id":"P00005804","stock_open":8,"days_to_expiry":1}`. Stok harus bilangan bulat 0–10000, hari 0–365. Respons mencakup empat opsi, perkiraan unit terjual dan laba, kelayakan margin, serta opsi terpilih.

Estimasi `expected_profit` memasukkan margin penjualan dan biaya produk tersisa dengan bobot kedaluwarsa dari eksperimen notebook. Nilai negatif masih mungkin. “Oracle simulator” di dashboard hanya batas pembanding pada data simulasi, bukan model yang bisa dijalankan di toko.

## Sebelum penggunaan operasional

Data toko nyata perlu mencatat stok harian, eksposur diskon, biaya/harga historis, dan ketersediaan barang. Setelah data tersedia, latih ulang, evaluasi secara temporal dan kausal, jalankan eksperimen lapangan, lalu rancang integrasi dengan backend Supabase yang sudah ada. Artefak simulator ini sengaja tidak disajikan sebagai API rekomendasi produksi.

## Paket demo satu VM

`GET /health` mengembalikan status setelah server dan artefak berhasil dimuat. `KAPANIN_WEB_HOST` dapat mengubah bind address. Compose mengaturnya ke jaringan internal container dan meneruskan permintaan lewat NGINX. Gunakan `docker compose up --build -d` untuk menjalankan simulator mandiri.

## ERP satu toko

Jalankan `./deploy/erp/start-local.sh` dari root repository, lalu buka
<http://localhost:8098>. Compose menjalankan Express, PostgreSQL, layanan
model Python, dan NGINX. Siapa pun yang membuka ERP dari localhost langsung
bertindak sebagai pemilik toko demo. Compose menerbitkan port ERP hanya di
alamat loopback.

Volume PostgreSQL menyimpan barang, stok, arsip, dan penjualan. Pada volume baru,
inisialisasi mengimpor CSV satu kali. Tanggal acuan demo adalah 1 Oktober 2026.
Daftar prioritas memakai algoritme Express yang sama dengan analitik stok,
menyaring barang aktif dengan ≥28 hari pengamatan, stok positif, tanggal
kedaluwarsa yang masih berlaku jika tercatat, serta cakupan stok >30 hari atau
nol penjualan. Barang baru mulai diamati pada tanggal acuan. Beberapa batch
dengan tanggal berbeda perlu dikoreksi melalui API stok per batch.
Saat model mendukung barang, detail membandingkan empat opsi dengan harga,
modal, kategori, tanggal, stok, dan kedaluwarsa skenario. Fitur historis dasar
tetap berasal dari eksperimen sintetis. Laboratorium sebelumnya ada di `/lab`.

### Menggunakan database Supabase milik toko

Backend Express utama memasang router inventori pada `/erp` saat
`DATABASE_URL` disediakan. Semua rutenya memerlukan JWT Supabase milik pemilik
yang diverifikasi oleh middleware yang sudah ada. Di database yang memakai
migrasi 0001–0009, terapkan `backend/supabase/migrations/0010_inventory.sql`
melalui proses migrasi tim. Untuk data demo yang diimpor sebelum migrasi, isi
kolom identitas barang dan histori melalui skrip backfill di bawah. Rute baru
menggunakan tabel products, stock, sales dan discounts milik pemilik tersebut.
Arahkan reverse proxy HTTPS `/erp-api/` ke `/erp/` pada backend tersebut.
Pada instalasi jarak jauh, teruskan JWT dari sesi platform melalui reverse proxy.
Mode Compose lokal menggunakan database contoh yang terisolasi. Snapshot demo
dan tanggal analisis aktual pada backend utama dapat menghasilkan peringkat berbeda.

Dari root, jalankan `node --env-file=.env backend/scripts/backfill-inventory.mjs`
untuk dry run. Setelah memeriksa target, tambahkan `--apply` untuk menyimpan.
Pemetaan memakai UUID deterministik importer lama dan hanya menambah metadata
pada ID yang cocok. Backfill tidak mengubah jumlah stok atau harga.

Uji alur ERP dapat diulang dengan `python scripts/test-erp-browser.py` dari
environment yang memiliki Playwright dan Chromium. Untuk Brave, set
`KAPANIN_BROWSER_PATH` ke executable browser. Skrip membuat project Compose
dan volume sementara bernama unik, menguji katalog, CRUD langsung sebagai pemilik,
perubahan peringkat, restart, dan simulasi, lalu membersihkan project uji.

### Tanggal rencana promo

Pemilih tanggal mencakup tanggal data sampai 28 hari sesudahnya. Top 3 memakai
penjualan 28 hari penuh sebelum tanggal data dan stok tersimpan. Produk dengan
kedaluwarsa sebelum tanggal rencana dikeluarkan. Mengganti tanggal rencana
tidak menulis perubahan inventori. Di detail produk yang didukung, simulasi
membandingkan hingga tujuh tanggal mulai dari tanggal pilihan, dibatasi tanggal
kedaluwarsa dan akhir horizon. Untuk tiap tanggal, model membandingkan laba dari
empat opsi diskon dengan harga normal pada tanggal yang sama. Hasil seri memilih
tanggal paling awal. Perbandingan mengasumsikan stok dan harga tetap.

### Kasir dan riwayat transaksi

Di **Kasir**, cari SKU atau nama barang, atur jumlah, lalu masukkan nominal
tunai. Checkout menyimpan struk, mencatat penjualan, dan mengurangi
stok dalam satu transaksi database. Kasir mengambil batch dengan tanggal
kedaluwarsa terdekat lebih dulu dan menyaring batch yang sudah kedaluwarsa.
**Riwayat transaksi** menampilkan struk kasir terbaru untuk tanggal yang dipilih.
Demo mencatat tanggal penjualan sesuai tanggal acuan toko (1 Oktober 2026).
Pada backend utama, terapkan juga migrasi `0011_pos.sql` sebelum mengaktifkan
router ERP. Untuk database lokal yang sudah dibuat, `start-local.sh` menerapkan
migrasi POS pada volume yang sama.

Menu ERP punya URL masing-masing. Di `/erp/promosi`, Top 3 dihitung ulang
untuk kategori yang dipilih dari seluruh stok yang memenuhi syarat.
Label keyakinan mengukur bukti historis. Label rendah berlaku saat stok layak
jual mulai tercatat dalam periode 28 hari. Label sedang berlaku saat stok
sudah tercatat sejak awal periode. Label tinggi juga mensyaratkan estimasi
cakupan stok di atas 90 hari dan penjualan tercatat pada minimal tujuh hari.

### Analisis berdasarkan periode di Ringkasan

Ringkasan memakai `GET /api/model-period?period=week&date=2026-08-10`.
Pilihan Hari memakai satu tanggal, Minggu memakai Senin–Minggu, dan Bulan
memakai bulan kalender. Rentang dipotong pada batas data uji 1 Juli hingga
30 September 2026. Filter kategori berlaku untuk grafik, estimasi laba, dan
daftar produk. Distribusi menghitung satu keputusan untuk setiap pasangan
produk dan tanggal. Daftar menampilkan satu baris per produk dari hari dengan
estimasi selisih laba terbesar. Dialog simulasi memuat fitur historis dari
hari itu. Perbandingan strategi memakai estimasi model atas data sintetis
yang dipilih. Skor evaluasi offline lengkap tetap tersedia di `/lab`.

### Cara kerja model

Tab `/erp/model` mengambil contoh dari periode dan kategori yang dipilih di
Ringkasan. Perubahan stok dan sisa hari dihitung ulang dengan model T-Learner.
Buka tiap opsi untuk melihat harga, margin penjualan, serta biaya stok tersisa.
Di bawah contoh terdapat formula, pembagian data latih/validasi/uji, dan hasil
evaluasi IPS. Sumber eksperimen dan kode pelatihan ada di
[`notebooks/main.ipynb`](../notebooks/main.ipynb).

### Alur rekomendasi seperti benchmark BizzIT

Rencana Promosi menunjukkan prioritas stok serta peluang diskon dari model.
Peluang diurutkan berdasarkan selisih laba terhadap harga normal. Setiap
produk dapat menampilkan satu tanggal, diskon, harga promo, estimasi dampak,
dan tingkat keyakinan historis. Tombol **Hitung ulang peluang** mengambil
persediaan dan harga terbaru. Produk yang didukung model dibandingkan pada
maksimal tujuh tanggal, dengan asumsi stok dan harga tetap untuk tiap
skenario satu hari. Ringkasan menyediakan rincian mingguan dan kategori
untuk periode yang dipilih.
