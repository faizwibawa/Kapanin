# Laporan Software Testing Kapanin Modul 11

SeDuTi — Faiz Gymnastiar Wibawa (24/537851/TK/59634), Muhammad Khoirunas (24/533373/TK/59083), Javier Yazid Janadi (24/545752/TK/60737).

## Ringkasan eksekutif

Pengujian formal website simulasi lokal mencakup 36 kasus dan seluruhnya lulus. Backend memiliki 117 tes Vitest yang dilaporkan lulus, tetapi integrasi Supabase live belum terbukti. Paparan formal 0,197 menit menempatkan RDC di wilayah Continue. Deployment publik teramati HTTP 500 pada satu pemeriksaan baca saja.

## 01 Asesmen repositori

Baseline: branch `main`, commit `ee6cb9b4208abd6ac7f494cd65acf931d6e8eaef`. Working tree saat pengujian **tidak bersih**; perubahan pengguna yang telah ada (`README.md`, `docs/model-training-plan.md`, `notebooks/main.ipynb`, `environment.yml`, `outputs/`, `web/`) dipertahankan. Identitas SeDuTi dan ketiga NIM cocok antara `README.md` dan `docs/index.md`.

## Arsitektur yang terverifikasi

`web/index.html`, `web/app.js`, dan `web/style.css` adalah frontend statis. `web/server.py` memakai `ThreadingHTTPServer`, membaca CSV sintetis serta artefak scikit-learn/joblib dari notebook, lalu menyajikan halaman dan tiga API lokal. `POST /api/recommend` menghitung estimasi permintaan untuk diskon 0/5/10/15%, menghitung laba simulasi, dan memilih arm yang memenuhi batas margin 5% serta laba tertinggi. Tidak ada autentikasi atau penyimpanan perubahan pada website lokal.

`backend/` adalah layanan Express/TypeScript terpisah dengan Supabase Auth dan basis data Supabase. Route terproteksi meliputi produk, stok, penjualan, diskon, dan prioritas stok; `/demo` tersedia hanya jika `DEMO_OWNER_ID` dikonfigurasi. Backend ini belum memuat model `.joblib`. Notebook `notebooks/main.ipynb` menghasilkan artefak simulasi; manifest menetapkan `real_store_validated=false` dan `backend_eligible=false`.

## Inventaris fungsional

| ID | Fitur | Inisiator | Sumber/API | Input dan perilaku | Status/kelayakan |
| --- | --- | --- | --- | --- | --- |
| F-01 | Dashboard statis | Pengguna | web/index.html; GET / | Muat HTML, JS, CSS | Ada; diuji |
| F-02 | Ringkasan eksperimen | Pengguna | web/server.py; GET /api/overview | KPI dan evaluasi snapshot | Ada; diuji |
| F-03 | Pencarian/filter produk | Pengguna | web/server.py; GET /api/products | q, category; daftar 80 produk | Ada; diuji |
| F-04 | Skenario rekomendasi | Pengguna | web/server.py; POST /api/recommend | ID, stok 0–10000, hari 0–365; empat arm | Ada; diuji |
| F-05 | Batas margin dan stok | Sistem | web/server.py:recommend | Margin >=5% harga; prediksi <=stok | Ada; diuji |
| F-06 | CRUD produk/stok/penjualan/diskon | Pemilik akun | backend/src/routes/* | JWT, data owner Supabase | Ada; unit/mock diuji; integrasi live belum |
| F-07 | Prioritas stok | Pemilik akun/demo | backend/src/routes/analytics.ts | Data Supabase | Ada; unit/mock diuji |
| F-08 | Diskon operasional toko nyata | — | Tidak ada | Tidak ada inferensi live atau perubahan harga | Belum diimplementasi; di luar uji |

Potensi kegagalan utama: artefak hilang, input invalid, ketidaksesuaian snapshot, prediksi non-finite, arm yang melanggar margin, kegagalan Supabase, atau deployment. Cakupan formal hanya F-01 sampai F-05 dan label provenans. Tidak ada fitur upload atau ekspor hasil pada website saat ini.

## 02 Lingkungan pengujian

- Sistem: macOS 26.2, 8 logical CPU, RAM 8 GiB.
- Python 3.13.5 (Conda base saat eksekusi), pytest 8.3.4, NumPy 2.1.3, pandas 2.3.2, scikit-learn 1.6.1, matplotlib 3.10.0, joblib 1.4.2.
- Node.js 23.10.0, npm 10.9.2; backend memakai Vitest 2.1.8 dari lockfile.
- Browser Brave 157.1.99.57 melalui Playwright 1.58.0, mode headless, viewport 1440×900.
- `KAPANIN_BROWSER_PATH` dapat menunjuk executable browser Chromium lain; default adalah Brave pada macOS ini.
- Website lokal: `http://127.0.0.1:8000`; API lokal: `/api/overview`, `/api/products`, `/api/recommend`.
- Artefak model dari `outputs/main/` dan produk sintetis `data/store_1/products.csv`. Tidak ada kredensial yang diperlukan untuk website lokal.
- Backend memerlukan `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, dan opsi lain pada `backend/.env.example`; nilainya tidak dicatat. Pengujian integrasi Supabase live tidak berjalan karena konfigurasi tidak tersedia.

## Reproduksi

```bash
conda env create -f environment.yml
conda activate kapanin-analysis
python web/server.py
# terminal lain
export KAPANIN_BROWSER_PATH='/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
python -m pytest software-testing/tests/test_modul11.py -v
python software-testing/scripts/measure_performance.py
cd backend && npm ci && npm test
```

Untuk menghasilkan catatan formal per kasus, set `KAPANIN_FORMAL_LOG=software-testing/reports/formal-run-XXX.jsonl` saat menjalankan pytest. Fixture `api_url` memulai server HTTP lokal terisolasi pada port acak dan menutupnya setelah sesi; browser mengakses server ini. Pengukuran performa memakai server terpisah pada port 8000, lima warm-up dan 30 request sekuensial per operasi. Perintah tidak menyentuh deployment publik atau database produksi.

## 03 Software Operational Profile

Kapanin versi yang diuji adalah laboratorium satu toko untuk menelusuri 80 produk sintetis dan membandingkan skenario diskon dari model hasil notebook. Pengguna membuka dashboard, mencari produk, mengubah stok atau sisa hari menuju kedaluwarsa, lalu membaca empat estimasi opsi diskon. Pengujian diperlukan karena kesalahan input, data, atau batas margin dapat membuat tampilan keputusan keliru. Hasil belum boleh digunakan sebagai kebijakan harga toko nyata.

Mode operasi: normal, batas parameter valid, dan input tidak valid. Inisiator yang terimplementasi adalah pengguna browser dan sistem saat menghitung aturan margin/provenans. Tidak ada peran administrator pada website lokal.

**Interpretasi rate:** Modul 11 halaman 7 menyebut durasi fungsi, sedangkan contoh halaman yang sama menormalkan angka rate menjadi probabilitas. Karena tidak ada telemetri produksi dan durasi bukan frekuensi pemakaian, kolom rate di sini merupakan **bobot frekuensi relatif estimasi**. Nilai ini bukan waktu atau data observasi. Rumus `p_i = r_i / Σr_i`; Σr=80 dan Σp=1. Estimasi disusun untuk perencanaan uji, bukan inferensi perilaku pengguna.

| Mode operasi | Inisiator | Operasi | Rate estimasi | Probabilitas | Rate / Probabilitas |
| --- | --- | --- | --- | --- | --- |
| Normal | Pengguna | Membuka halaman dan aset website | 8 | 0.1000000000 | 8 / 0.10000 |
| Normal | Pengguna | Melihat ringkasan eksperimen | 12 | 0.1500000000 | 12 / 0.15000 |
| Normal | Pengguna | Menelusuri dan memfilter produk | 18 | 0.2250000000 | 18 / 0.22500 |
| Normal | Pengguna | Menghasilkan rekomendasi model | 17 | 0.2125000000 | 17 / 0.21250 |
| Normal/batas | Pengguna | Mengubah parameter skenario | 10 | 0.1250000000 | 10 / 0.12500 |
| Input tidak valid | Pengguna | Menangani permintaan tidak valid | 8 | 0.1000000000 | 8 / 0.10000 |
| Normal/batas | Sistem | Menerapkan batas margin dan stok | 6 | 0.0750000000 | 6 / 0.07500 |
| Normal | Sistem | Menampilkan asal dan batas validasi model | 1 | 0.0125000000 | 1 / 0.01250 |

## 04 Estimasi dan alokasi test case

Parameter rencana akademik: 3 penguji × 120 menit / 10 menit per kasus = **36 kasus**. Ini anggaran rencana, bukan klaim tiga orang telah menguji. Threshold = 0,5/36 = **0,0138889**. OP-08 memiliki probabilitas 0,0125 sehingga mendapat satu kasus. Operasi lain mendapat minimum satu kasus, kemudian 28 slot tersisa dibagi proporsional di antara operasi di atas threshold memakai metode largest remainder; pecahan sama dipecahkan menurut urutan ID. Jumlah akhir 36.

| No. | Operasi | Rate | Probabilitas | Kasus |
| --- | --- | --- | --- | --- |
| 1 | Membuka halaman dan aset website | 8 | 0.1000000000 | 4 |
| 2 | Melihat ringkasan eksperimen | 12 | 0.1500000000 | 5 |
| 3 | Menelusuri dan memfilter produk | 18 | 0.2250000000 | 7 |
| 4 | Menghasilkan rekomendasi model | 17 | 0.2125000000 | 7 |
| 5 | Mengubah parameter skenario | 10 | 0.1250000000 | 5 |
| 6 | Menangani permintaan tidak valid | 8 | 0.1000000000 | 4 |
| 7 | Menerapkan batas margin dan stok | 6 | 0.0750000000 | 3 |
| 8 | Menampilkan asal dan batas validasi model | 1 | 0.0125000000 | 1 |
|  | Total | 80 | 1.0000000000 | 36 |


Validasi otomatis pada `scripts/calculate_allocation.py` memastikan jumlah probabilitas 1, setiap alokasi >=1, operasi di bawah threshold tepat satu, dan total 36. Kondisi yang dirancang berbeda: API, browser, batas nilai, konsistensi artefak, dan aturan bisnis.

## 05 Desain test case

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

## 06 Laporan eksekusi formal

RUN-001 pada commit `ee6cb9b4208abd6ac7f494cd65acf931d6e8eaef` dengan working tree tidak bersih (lihat `reports/run-001-metadata.json`). Waktu UTC: 2026-11-28T01:35:28.083870+00:00 sampai 2026-11-28T01:35:39.892738+00:00. Paparan sekuensial terukur **0.196814 menit** (11.809 detik). Durasi ini bukan 360 person-menit rencana.

| Planned | Executed | PASS | FAIL | BLOCKED | SKIPPED | NOT EXECUTED | Execution coverage | Pass rate | Failure rate |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 36 | 36 | 36 | 0 | 0 | 0 | 0 | 100% | 100% | 0% |

`reports/formal-run-001.jsonl` merekam waktu mulai/akhir tiap kasus. `reports/formal-run-001.xml` dan `evidence/formal-run-001.log` adalah keluaran pytest. Screenshot browser asli: `evidence/TC-001-dashboard.png` dan `evidence/TC-018-skenario.png`.

Suite tambahan backend setelah `npm ci`: **117/117 tes dilaporkan pass** oleh Vitest (`evidence/backend-vitest.log`). Beberapa tes integrasi live memakai early return bila Supabase tidak dikonfigurasi, sehingga angka Vitest tidak membuktikan integrasi database live. Percobaan awal sebelum `npm ci` gagal pada setup (`vitest: command not found`), lalu dependensi dipasang; ini bukan defect aplikasi.

Pemeriksaan baca saja terhadap `https://kapanin.vercel.app/` pada 28 November 2026 menghasilkan HTTP 500 `FUNCTION_INVOCATION_FAILED` (`evidence/deployment-readonly-check.log`). Ini temuan deployment terpisah, bukan kasus formal lokal; penyebab dan kesamaan artefak deployment dengan repo belum diverifikasi.

## 07 Analisis Reliability Demonstration Chart

RUN-001 menemukan **0 kegagalan software terkonfirmasi** dalam **0.196814 menit** paparan pengujian sekuensial. `data/failure-data.csv` sengaja hanya berisi header; tidak ada failure point yang boleh dibuat. Titik akhir observasi: (0.013121, 0). FIO = 1 kegagalan/15 menit; ukuran normal = menit/15 sesuai contoh Modul 11 halaman 10–13.

Parameter α=β=0,10; γ=2. `A=ln(β/(1−α))=−2,197225`, `B=ln((1−β)/α)=2,197225`. `T_accept(n)=A/(1−γ)−ln(γ)n/(1−γ)=2,197225+0,693147n`; `T_reject(n)=−2,197225+0,693147n`. Pada n tetap, x>=T_accept berarti Accept, x<=T_reject berarti Reject, sisanya Continue. Untuk n=0, batas Accept memerlukan paparan normal 2,197225 atau sekitar 32,958 menit tanpa kegagalan. Titik aktual 0,013121 berada di **Continue**.

Grafik: `charts/failure-vs-time.png`, `charts/failure-vs-normalized-time.png`, dan `charts/reliability-demonstration-chart.png`. Sumbu X RDC adalah paparan ternormalisasi, Y kegagalan kumulatif. Hasil nol kegagalan pada pengujian singkat ini **tidak** membuktikan FIO terpenuhi atau keandalan produksi.

## 08 Penilaian ISO/IEC 25010:2011

Model yang dipilih adalah **Software Product Quality** pada Modul 11 halaman 5–6, dengan tepat tiga karakteristik berikut.

## Functional Suitability

Definisi modul: tingkat pemenuhan ketentuan yang ditetapkan pada kondisi tertentu. Subkarakteristik relevan: Functional Completeness, Correctness, Appropriateness. Delapan operasi implementasi lokal tercakup oleh 36 kasus; **requirement coverage operasional 8/8 = 100%** dan **functional pass rate 36/36 = 100%** pada ruang lingkup ini. Angka tersebut tidak mencakup fitur operasional toko nyata, backend live, atau akurasi kausal model di dunia nyata. Bukti: `data/test-results.csv`, screenshot browser, dan hasil ronde 80 keputusan model.

## Performance Efficiency

Definisi modul: performa pada batas sumber daya/kondisi yang ditentukan. Subkarakteristik: Time Behaviour, Resource Utilization, Capacity. Metode: satu server lokal, request sekuensial, lima warm-up, 30 sampel per operasi; sumber `data/performance-results.csv`. Hasil:

| Operasi | n | Min ms | Maks ms | Rata-rata ms | Median ms | P95 ms | SD ms | Galat |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Halaman utama | 30 | 0.221 | 0.392 | 0.281 | 0.272 | 0.367 | 0.047 | 0/30 |
| Ringkasan API | 30 | 0.251 | 0.356 | 0.304 | 0.305 | 0.352 | 0.030 | 0/30 |
| Daftar produk API | 30 | 0.351 | 0.906 | 0.438 | 0.387 | 0.693 | 0.126 | 0/30 |
| Inferensi rekomendasi API | 30 | 10.630 | 31.573 | 22.095 | 23.022 | 29.451 | 5.923 | 0/30 |


Untuk evaluasi akademik lokal diusulkan P95 <100 ms untuk API dan <1.000 ms untuk halaman utama; semua sampel memenuhi. Ambang ini **bukan requirement resmi atau kriteria yang dipraregistrasi**. Throughput pada CSV adalah kebalikan mean latensi sekuensial, bukan kapasitas concurrency. CPU/RAM per request tidak diukur; kapasitas beban tinggi belum disimpulkan. Grafik `charts/performance-latency.png`.

## Reliability

Definisi modul: kemampuan menjalankan fungsi dalam kondisi dan periode yang ditentukan. Subkarakteristik: Maturity, Availability, Fault Tolerance, Recoverability. Dari 36 kasus formal tidak ada FAIL; input invalid yang ditolak benar dihitung PASS. Server tetap merespons setelah request invalid dalam run ini (request berikutnya lulus). Namun pengujian hanya 0.197 menit dan RDC berada di Continue. Availability produksi dan pemulihan dari kegagalan dependensi Supabase tidak diukur. HTTP 500 deployment publik dicatat sebagai temuan terpisah dan perlu diagnosis.

Ketepatan prediksi permintaan/efek diskon pada toko nyata tidak dapat disimpulkan dari uji fungsional ini. Artefak model dan test split berasal dari simulasi sintetis, bukan ground truth operasional.

## 09 Register defect dan temuan

Tidak ada defect software lokal terkonfirmasi pada RUN-001 (0/36 FAIL). `data/defects.csv` berisi header saja agar tidak mengarang defect.

Temuan nonformal: URL publik `https://kapanin.vercel.app/` mengembalikan HTTP 500 `FUNCTION_INVOCATION_FAILED` pada pemeriksaan baca saja 28 November 2026 (`evidence/deployment-readonly-check.log`). Ini **observasi deployment**, belum dipastikan berasal dari kode yang sama atau akar masalahnya. Prioritas pemeriksaan: periksa log function Vercel, variabel lingkungan, artefak deploy, dan health check. Tidak ada perubahan produksi yang dilakukan.

Keterbatasan lain: tes Supabase live dalam suite backend melewati isi tes ketika kredensial tidak tersedia; tambahkan lingkungan staging dan identifikasi skip secara eksplisit. Model simulator belum layak untuk keputusan harga toko nyata.

## 10 Validasi akhir

- Modul 11 dibaca 16/16 halaman; keenam tabel dan empat section DOCX asli diperiksa.
- Identitas kelompok diverifikasi dari `README.md` dan `docs/index.md`.
- Bobot rate total 80; probabilitas total 1; total alokasi 36; semua operasi mendapat >=1 kasus; OP-08 di bawah threshold mendapat satu.
- ID test case unik 36/36 dan setiap kasus memiliki status. Jumlah PASS+FAIL+BLOCKED+SKIPPED+NOT EXECUTED = 36.
- Formal run: 36 PASS, 0 FAIL; bukti log, XML, JSONL, dan dua screenshot asli tersedia.
- Failure data kosong konsisten dengan 0 FAIL; tiga grafik RDC memakai endpoint terukur.
- Performa mentah: 4 operasi × 30 sampel setelah warm-up; metrik diturunkan dari CSV.
- ISO/IEC 25010:2011 menggunakan tepat tiga karakteristik dari Software Product Quality.
- Tidak ada perubahan logika bisnis, commit, push, deployment, atau penulisan ke produksi.
- DOCX worksheet asli diisi pada salinan editable; ekspor Word 8 halaman diperiksa secara visual, tanpa teks terpotong atau halaman kosong tersisa.
