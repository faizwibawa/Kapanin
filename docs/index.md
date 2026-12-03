---
title: Kapanin
layout: default
---

## Latar belakang

Toko ritel perlu menyeimbangkan risiko stok tersisa dengan margin yang hilang saat harga diturunkan. Kapanin mengeksplorasi cara membandingkan pilihan diskon berdasarkan stok dan waktu menuju kedaluwarsa.

## Solusi dan fitur demo

Di dashboard simulasi satu toko, pengguna dapat menelusuri 80 produk, membuka rincian produk, lalu mengubah jumlah stok dan sisa hari menuju kedaluwarsa. Kapanin membandingkan diskon 0%, 5%, 10%, dan 15%, menampilkan perkiraan penjualan dan laba untuk setiap pilihan, serta menandai pilihan yang memenuhi batas margin.

Waktu menuju kedaluwarsa adalah input skenario. Prototipe belum menentukan jadwal diskon otomatis. Data dan hasil model berasal dari simulasi sintetis dan belum divalidasi pada toko nyata.

![Dialog Kapanin menampilkan stok, hari menuju kedaluwarsa, dan empat pilihan diskon](assets/demo-skenario.jpg)

*Gambar dari pengujian browser lokal Modul 11.*

## Arsitektur dan pilihan teknologi

```text
Notebook Python → artefak model + data snapshot
                           ↓
Browser → NGINX → dashboard dan API inferensi Python
```

- HTML, CSS, dan JavaScript menangani dashboard yang sudah ada. Permintaan API memakai URL relatif sehingga browser mengikuti origin aplikasi.
- scikit-learn menjalankan model yang telah dilatih. Notebook dan data transaksi penuh berada di luar image runtime.
- Docker Compose menjalankan aplikasi dan NGINX pada satu VM. NGINX adalah satu-satunya layanan yang membuka port host.
- Repositori juga memiliki API Express/TypeScript dengan Supabase untuk alur data toko. Layanan tersebut terpisah dari demo inferensi.

## Pendekatan machine learning

Notebook melatih T-Learner dari eksperimen diskon sintetis dengan satu model per opsi diskon. Pada inferensi, perkiraan unit terjual dibatasi oleh stok. Sistem menghitung laba simulasi, menerapkan margin minimum 5% dari harga daftar, lalu memilih opsi layak dengan estimasi laba tertinggi. Hasil eksperimen mendukung demonstrasi metode dan belum menjadi bukti dampak diskon di toko nyata.

## Hasil pengujian

Pada pengujian lokal Modul 11, 36 dari 36 kasus formal lulus. Pengujian mencakup alur browser, validasi input, aturan margin/stok, dan kesesuaian pilihan diskon untuk 80 produk terhadap ekspor model. Pengamatan keandalan berada di wilayah Continue pada Reliability Demonstration Chart.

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
