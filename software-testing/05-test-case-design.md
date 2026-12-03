# 05 Desain test case

Ekspektasi dikatalogkan dalam `scripts/case_catalog.py` sebelum eksekusi formal. Prasyarat umum: model dan CSV sintetis tersedia, server lokal dapat berjalan. Hasil aktual, waktu, dan bukti tiap kasus ada di `data/test-cases.csv` dan `data/test-results.csv`. Penolakan input invalid dengan HTTP 400 merupakan PASS bila sesuai ekspektasi.

| ID | Operasi | Kondisi | Jenis | Aksi | Input | Hasil diharapkan | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TC-001 | OP-01 | Dashboard terbuka di browser | E2E positif | Buka URL lokal pada Brave | GET / | Judul Kapanin dan 4 kartu ringkasan tampil | PASS |
| TC-002 | OP-01 | Alias index HTML | API positif | GET /index.html | Tanpa parameter | HTTP 200 dan halaman sama dengan root | PASS |
| TC-003 | OP-01 | Aset JavaScript | API positif | GET /app.js | Tanpa parameter | HTTP 200, tipe JavaScript, kode aplikasi tersedia | PASS |
| TC-004 | OP-01 | Aset CSS | API positif | GET /style.css | Tanpa parameter | HTTP 200, tipe CSS, aturan responsif tersedia | PASS |
| TC-005 | OP-02 | Tanggal snapshot | API positif | GET /api/overview | Tanpa parameter | Tanggal sama dengan keputusan ekspor 2026-09-30 | PASS |
| TC-006 | OP-02 | Jumlah produk dan promosi | Integrasi positif | Bandingkan overview dengan CSV keputusan | CSV keputusan | Kedua jumlah konsisten dengan CSV | PASS |
| TC-007 | OP-02 | Kategori | Integrasi positif | Bandingkan kategori overview dengan produk | Data produk | Kategori unik dan terurut sesuai produk | PASS |
| TC-008 | OP-02 | Distribusi diskon | Integrasi positif | Jumlahkan tiap arm diskon | Data keputusan | Arm 0/5/10/15 dan totalnya 80 | PASS |
| TC-009 | OP-02 | Metrik evaluasi | Integrasi positif | Bandingkan angka API dengan manifest/scorecard | Manifest dan scorecard | Metrik API sama dengan hasil eksperimen tersimpan | PASS |
| TC-010 | OP-03 | Daftar semua produk | API positif | GET /api/products | Tanpa filter | 80 produk diurutkan dari estimasi kenaikan laba terbesar | PASS |
| TC-011 | OP-03 | Cari nama produk | API positif | GET /api/products?q=nama | Nama produk pertama | Produk yang dimaksud ditemukan | PASS |
| TC-012 | OP-03 | Cari SKU | API positif | GET /api/products?q=SKU | SKU produk pertama | Produk yang dimaksud ditemukan | PASS |
| TC-013 | OP-03 | Cari ID | API positif | GET /api/products?q=ID | ID produk pertama | Produk yang dimaksud ditemukan | PASS |
| TC-014 | OP-03 | Pencarian tanpa beda huruf besar | API batas | GET /api/products?q=nama huruf besar | Nama produk uppercase | Produk yang dimaksud ditemukan | PASS |
| TC-015 | OP-03 | Filter kategori | API positif | GET /api/products?category=... | Kategori produk pertama | Semua hasil berada pada kategori yang diminta | PASS |
| TC-016 | OP-03 | Pencarian tanpa hasil | API negatif | GET /api/products?q=... | Kata yang tidak ada | HTTP 200 dan daftar kosong | PASS |
| TC-017 | OP-04 | Konsistensi ekspor model | ML integrasi | Hitung ulang 80 keputusan snapshot | 80 baris CSV | Pilihan diskon model identik untuk seluruh 80 produk | PASS |
| TC-018 | OP-04 | Skenario melalui antarmuka | E2E positif | Buka detail produk, hitung ulang | Produk pertama | Dialog, empat opsi, dan hasil diskon tampil | PASS |
| TC-019 | OP-04 | Keempat arm tersedia | API positif | POST /api/recommend | Input produk pertama | Arm terurut 0, 5, 10, 15 persen | PASS |
| TC-020 | OP-04 | Pemenang laba maksimum | Unit positif | Bandingkan opsi feasible | Input produk pertama | Diskon terpilih adalah laba terbesar dari opsi feasible | PASS |
| TC-021 | OP-04 | Selisih laba | Unit positif | Hitung beda laba terhadap 0% | Input produk pertama | Expected incremental profit sama dengan beda laba | PASS |
| TC-022 | OP-04 | Prediksi numerik valid | ML positif | Periksa output model | Input produk pertama | Prediksi dan laba finite serta bertipe numerik | PASS |
| TC-023 | OP-04 | Inferensi berulang | ML deterministik | POST input yang sama dua kali | Input produk pertama | Kedua respons identik | PASS |
| TC-024 | OP-05 | Stok nol | Batas bawah | POST stok 0 | stock_open=0 | Semua prediksi unit terjual nol | PASS |
| TC-025 | OP-05 | Stok maksimum valid | Batas atas | POST stok 10000 | stock_open=10000 | HTTP 200 dan stok skenario 10000 | PASS |
| TC-026 | OP-05 | Kedaluwarsa hari ini | Batas bawah | POST hari 0 | days_to_expiry=0 | HTTP 200 dan hari skenario 0 | PASS |
| TC-027 | OP-05 | Kedaluwarsa hari 365 | Batas atas | POST hari 365 | days_to_expiry=365 | HTTP 200 dan hari skenario 365 | PASS |
| TC-028 | OP-05 | Perubahan stok memengaruhi output | Integrasi positif | Bandingkan stok 0 dan stok snapshot | Dua stok valid | Setidaknya satu prediksi unit berbeda | PASS |
| TC-029 | OP-06 | JSON rusak | API negatif | POST body tidak valid | {bad | HTTP 400 dengan error | PASS |
| TC-030 | OP-06 | Field wajib hilang | API negatif | POST tanpa days_to_expiry | JSON parsial | HTTP 400 dengan error | PASS |
| TC-031 | OP-06 | Produk tidak dikenal | API negatif | POST ID tak dikenal | product_id=UNKNOWN | HTTP 400 dengan error | PASS |
| TC-032 | OP-06 | Stok di luar rentang | Batas negatif | POST stok -1 dan 10001 | Dua nilai tidak valid | Kedua request HTTP 400 | PASS |
| TC-033 | OP-07 | Arm melanggar margin | Aturan bisnis | Periksa opsi feasible | Produk dengan arm tak feasible | Arm tak feasible tidak terpilih | PASS |
| TC-034 | OP-07 | Margin arm terpilih | Aturan bisnis | Bandingkan margin dengan batas 5% | Input produk pertama | Margin pemenang >= 5% harga daftar | PASS |
| TC-035 | OP-07 | Penjualan dibatasi stok | Aturan bisnis | Periksa semua arm | Stok valid 3 | Prediksi unit tidak melebihi stok | PASS |
| TC-036 | OP-08 | Label simulasi tetap muncul | Provenans | Periksa manifest, API, dan halaman | Artefak sintetis | Semua sumber menegaskan simulasi dan real_store_validated=false | PASS |


Bundle: OP-01 memuat aset/E2E, OP-02 ringkasan, OP-03 penelusuran, OP-04 inferensi, OP-05 batas skenario, OP-06 input invalid, OP-07 aturan margin/stok, OP-08 provenans. Fixture `api_url` menjalankan server sebelum sesi dan menutupnya setelah sesi. Parametrisasi pytest memetakan satu ID ke satu test case; assertion memeriksa hasil yang konkret.
