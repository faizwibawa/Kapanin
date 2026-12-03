# **Kapanin**
Sebuah aplikasi berbasis kecerdasan buatan yang membantu pemilik toko dalam 
menentukan waktu dan besaran diskon yang lebih tepat. Sistem akan memanfaatkan 
data historis penjualan, kondisi stok, pola permintaan, serta informasi terkait harga dan 
diskon untuk memprediksi kondisi penjualan produk.

## Website prototipe

Dashboard dan API inferensi model simulasi berada di [`web/`](web/README.md). Jalankan dengan Conda:

```bash
conda env create -f environment.yml
conda activate kapanin-analysis
python web/server.py
```

Buka `http://127.0.0.1:8000`. Website memakai artefak dari [`notebooks/main.ipynb`](notebooks/main.ipynb) yang tersimpan di `outputs/main/`. Hasil diskon saat ini hanya divalidasi pada simulasi sintetis; website tidak menerapkan diskon ke toko atau Supabase.

## **Kelompok SeDuTi**
#### Ketua Kelompok: Faiz Gymnastiar Wibawa - 24/537851/TK/59634
#### Anggota 1:  Muhammad Khoirunas - 24/533373/TK/59083
#### Anggota 2:  Javier Yazid Janadi - 24/545752/TK/60737
  
###### @Senior Project TIF UGM 2026

## Persiapan presentasi akhir

- [Audit dan status kesiapan](docs/final-project.md)
- [Runbook deployment satu VM](deploy/README.md)
- [Outline slide, demo langsung, dan naskah video](docs/presentasi.md)
- [GitHub Pages](https://faizwibawa.github.io/Kapanin/)

Untuk menjalankan paket demo yang sama dengan target VM secara lokal:

```bash
docker compose up -d --build --wait
python3 scripts/smoke-demo.py http://127.0.0.1:8080
```

Dashboard tersedia di http://127.0.0.1:8080. Build memerlukan artefak simulasi yang tercantum di Dockerfile.

### ERP persediaan dan Top 3 promosi

Jalankan `./deploy/erp/start-local.sh` dan buka <http://localhost:8098>.
Petunjuk akses pemilik, database Supabase, dan uji browser tersedia di
[panduan ERP](web/README.md#erp-satu-toko).
