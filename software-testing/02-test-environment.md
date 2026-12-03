# 02 Lingkungan pengujian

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
