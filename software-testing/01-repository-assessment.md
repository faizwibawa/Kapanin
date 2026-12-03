# 01 Asesmen repositori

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
