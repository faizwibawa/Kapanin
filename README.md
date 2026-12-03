# **Kapanin**
Sebuah aplikasi berbasis kecerdasan buatan yang membantu pemilik toko dalam 
menentukan waktu dan besaran diskon yang lebih tepat. Sistem akan memanfaatkan 
data historis penjualan, kondisi stok, pola permintaan, serta informasi terkait harga dan 
diskon untuk memprediksi kondisi penjualan produk.

## Tautan proyek

| | |
| --- | --- |
| Demo aplikasi (Azure) | http://20.235.107.143/ |
| Link Slides Presentasi | https://docs.google.com/presentation/d/1MC9RZhL8bP89I5oVIYI1lrizqzwS2pqh |
| Link Video Demo | https://www.youtube.com/watch?v=dhZRagbTUaY |
| GitHub Pages | https://faizwibawa.github.io/Kapanin/ |

Demo memakai data simulasi sintetis (80 produk, snapshot 30 Sep 2026). Pada halaman masuk, pilih **Coba dengan data demo**, lalu buka Dasbor → Detail produk → Hitung ulang.

## **Kelompok SeDuTi**
#### Ketua Kelompok: Faiz Gymnastiar Wibawa - 24/537851/TK/59634
#### Anggota 1:  Muhammad Khoirunas - 24/533373/TK/59083
#### Anggota 2:  Javier Yazid Janadi - 24/545752/TK/60737
  
###### @Senior Project TIF UGM 2026

## Arsitektur singkat

```text
Browser → IP publik + NSG → NGINX ─┬→ build React (frontend/)
                                   └→ /api/* → API inferensi Python (web/server.py)
```

- **Frontend:** React, Vite, dan TypeScript di [`frontend/`](frontend/README.md). Halaman Dasbor, Rekomendasi (filter hari/minggu/bulan dan kategori), serta Detail Produk dengan simulasi skenario.
- **Model:** T-Learner scikit-learn, satu model untuk setiap opsi diskon 0/5/10/15%. Opsi terpilih adalah estimasi laba tertinggi yang menjaga margin ≥ 5% dari harga normal. Model dilatih di [`notebooks/main.ipynb`](notebooks/main.ipynb); artefaknya ada di `outputs/main/`.
- **Deployment:** satu VM Azure (IaaS) dengan Docker Compose; hanya NGINX yang membuka port host.
- **Data toko:** API Express/TypeScript dengan Supabase di `backend/`, terpisah dari demo inferensi.

Hasil diskon saat ini hanya divalidasi pada simulasi sintetis; aplikasi tidak menerapkan diskon ke toko atau Supabase.

## Menjalankan secara lokal

API model (port 8000):

```bash
conda env create -f environment.yml
conda activate kapanin-analysis
python web/server.py
```

Frontend React (port 5173), di terminal lain:

```bash
cd frontend
npm ci
npm run dev
```

Paket demo yang sama dengan target VM:

```bash
docker compose up -d --build --wait
python3 scripts/smoke-demo.py http://127.0.0.1:8080
```

## Pengujian

- Pengujian formal Modul 11: 36 dari 36 test case lulus; laporan, data, dan grafik ada di [`software-testing/`](software-testing/README.md).
- Verifikasi rilis main di Azure dirangkum di [GitHub Pages](https://faizwibawa.github.io/Kapanin/).

## Dokumentasi

- [Audit dan status kesiapan](docs/final-project.md)
- [Runbook deployment satu VM](deploy/README.md)
- [Outline slide, demo langsung, dan naskah video](docs/presentasi.md)

### ERP persediaan dan Top 3 promosi

Jalankan `./deploy/erp/start-local.sh` dan buka <http://localhost:8098>.
Petunjuk akses pemilik, database Supabase, dan uji browser tersedia di
[panduan ERP](web/README.md#erp-satu-toko).
