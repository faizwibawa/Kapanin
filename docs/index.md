---
title: Kapanin
layout: default
---

## Latar belakang

Toko ritel perlu menyeimbangkan risiko stok tersisa dengan margin yang hilang saat harga diturunkan. Kapanin mengeksplorasi cara membandingkan pilihan diskon berdasarkan stok dan waktu menuju kedaluwarsa.

## Solusi dan fitur demo

Kapanin adalah aplikasi web React untuk satu toko simulasi dengan 80 produk (snapshot 30 Sep 2026). Alur demo: **Coba dengan data demo → Dasbor → Rekomendasi → Detail produk → Hitung ulang**.

- **Dasbor** menampilkan ringkasan stok dan produk prioritas: perlu diskon, dipantau, atau normal.
- **Rekomendasi** dapat difilter per hari, minggu, atau bulan dan per kategori untuk data 1 Juli–30 September 2026.
- **Detail produk** membandingkan diskon 0%, 5%, 10%, dan 15%, menampilkan perkiraan unit terjual dan laba setiap pilihan, serta menandai pilihan yang memenuhi batas margin.
- **Hitung ulang** menjalankan model lagi setelah stok atau sisa hari menuju kedaluwarsa diubah.

Waktu menuju kedaluwarsa adalah input skenario. Prototipe belum menentukan jadwal diskon otomatis. Data dan hasil model berasal dari simulasi sintetis dan belum divalidasi pada toko nyata.

![Dasbor Kapanin di Azure: ringkasan stok dan daftar prioritas 80 produk](assets/dasbor-azure.png)

*Tangkapan layar rilis Azure (main 4c258bb).*

## Arsitektur dan pilihan teknologi

```text
Notebook Python → artefak model + data snapshot
                           ↓
Browser → IP publik + NSG → NGINX ─┬→ build React (statis)
                                   └→ /api/* → API inferensi Python
```

- React, Vite, dan TypeScript membangun antarmuka. NGINX menyajikan hasil build dan meneruskan `/api` ke layanan Python, sehingga UI dan API berada pada satu origin.
- scikit-learn menjalankan model T-Learner yang telah dilatih. Notebook dan data transaksi penuh berada di luar image runtime.
- Docker Compose menjalankan layanan pada satu VM Azure (Standard_B2ls_v2). NGINX adalah satu-satunya layanan yang membuka port host; NSG hanya membuka HTTP 80 untuk publik.
- Repositori juga memiliki API Express/TypeScript dengan Supabase untuk alur data toko. Layanan tersebut terpisah dari demo inferensi.

## Pendekatan machine learning

Notebook melatih T-Learner dari eksperimen diskon sintetis dengan satu model per opsi diskon. Pada inferensi, perkiraan unit terjual dibatasi oleh stok. Sistem menghitung laba simulasi, menerapkan margin minimum 5% dari harga daftar, lalu memilih opsi layak dengan estimasi laba tertinggi. Hasil eksperimen mendukung demonstrasi metode dan belum menjadi bukti dampak diskon di toko nyata.

## Hasil pengujian

### Pengujian formal Modul 11 (lokal)

36 dari 36 kasus formal lulus. Pengujian mencakup alur browser, validasi input, aturan margin/stok, dan kesesuaian pilihan diskon untuk 80 produk terhadap ekspor model. Pengamatan keandalan berada di wilayah Continue pada Reliability Demonstration Chart.

### Verifikasi rilis main di Azure

Pada rilis `main` (4c258bb), pengujian browser memeriksa filter periode dan kategori, detail produk bertanggal, serta hitung ulang skenario. Pemeriksaan dari luar VM pada 3 Des 2026 menunjukkan halaman aplikasi dan `/health` merespons, dan `/api/overview` mengembalikan 80 produk dengan 34 disarankan diskon. Hasil ini adalah smoke test rilis, terpisah dari pengujian formal Modul 11.

## Tim SeDuTi

| Nama | NIM | Peran |
| --- | --- | --- |
| Faiz Gymnastiar Wibawa | 24/537851/TK/59634 | Cloud Engineer |
| Muhammad Khoirunas | 24/533373/TK/59083 | AI Engineer |
| Javier Yazid Janadi | 24/545752/TK/60737 | UI/UX Designer |

Senior Project · Teknologi Informasi · DTETI UGM

## Tautan proyek

- [Repositori Kapanin](https://github.com/faizwibawa/Kapanin/)
- [Demo Kapanin di Azure DTETI](http://20.235.107.143/) · HTTP, data simulasi.
- Video YouTube akan ditautkan setelah presentasi dan unggahan video.
