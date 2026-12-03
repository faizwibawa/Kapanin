# Audit kesiapan presentasi akhir Kapanin

## 1. Baseline

Audit 2 Desember 2026 dilakukan pada macOS ARM64. HEAD lokal `main` adalah `ee6cb9b`, sedangkan GitHub `origin/main` berada di `6c1efc1`. Branch remote yang terlihat adalah `main`, `533373`, `537851`, dan `545752`. Dua commit setelah baseline lokal menambahkan adapter dan konfigurasi Vercel di `backend/`. Dashboard Python, notebook yang diperbarui, artefak model, dan bukti Modul 11 berasal dari perubahan lokal yang sudah ada. Belum ditemukan frontend terpisah di branch remote atau bukti repositori frontend lain.

| Komponen | Kondisi | Bukti | Risiko | Tindakan | Prioritas |
| --- | --- | --- | --- | --- | --- |
| Dashboard simulasi | HTML/CSS/JS dan server Python | `web/`, uji browser | Perubahan lokal perlu masuk paket rilis | Rilis paket Compose dari snapshot yang diuji | P0 |
| Inferensi | T-Learner pada data sintetis, satu model per opsi diskon | `notebooks/main.ipynb`, manifest, joblib 1,3 MiB | Artefak hilang atau versi berbeda dapat menggagalkan startup | Sertakan artefak tepercaya dan versi paket di image | P0 |
| API data toko | Express / TypeScript, JWT dan Supabase; route `/health`, `/me`, `/products`, `/stock`, `/sales`, `/discounts`, `/analytics/stock-priorities` | `backend/src`, `backend/.env.example`, migrasi SQL | Integrasi live bergantung pada kredensial; demo publik berbagi data bila `DEMO_OWNER_ID` diaktifkan | Pertahankan sebagai komponen terpisah; jangan aktifkan write API bersama untuk sesi ini | P1 |
| Vercel | Public HTTP 500 `FUNCTION_INVOCATION_FAILED` pada pemeriksaan GET; akar masalah belum diketahui | `origin/main:backend/vercel.json`, pemeriksaan 2 Desember | URL tidak layak dijadikan demo langsung | Pakai target IaaS; cek log Vercel terpisah jika diperlukan | P0 |
| GitHub Pages | HTTP 200, publish dari `main:/docs`; build publik menunjuk `6c1efc1` | GitHub API dan GET publik | Konten publik versi lama, tautan demo belum ada | Rilis pembaruan `docs/` sesudah review dan cek URL hasil rilis | P0 |
| CI | Workflow push ke main menjalankan checkout dan echo | `.github/workflows/main.yml` | Workflow lama belum menguji aplikasi | Gunakan uji lokal sebagai gate rilis ini | P1 |
| VM | Nama `reguler-kelompok-8`; Jumat, 4 Desember 2026 pukul 08.00 WIB; RG dan region terkonfirmasi | Instruksi tugas | Salah resource, biaya atau pelanggaran jadwal | Gunakan jendela H−2 yang disetujui | P0 |
| Presentasi | Outline, alur demo, dan naskah video siap | `docs/presentasi.md` | Rubrik Modul 1, durasi dan URL publik belum tersedia | Cocokkan rubrik, pindahkan outline ke slide, rekam setelah rehearsal | P0 |

## 2. Arsitektur rilis demo

```text
Browser → Standard Public IP → NSG → NGINX :80 → Python :8000
                                                       ↓
                                        CSV snapshot + model joblib
```

Kedua layanan berjalan pada satu VM melalui Compose. NGINX adalah satu-satunya port aplikasi yang dipublikasikan. Browser memakai URL API relatif. Server memuat model saat startup, dengan batas CPU 1,5 core dan memori 768 MiB pada aplikasi. Data sintetis tersimpan dalam image dan input skenario tidak disimpan. Integrasi Supabase, training pada VM, penjadwalan otomatis dan perubahan harga tidak masuk cakupan demo.

## 3. Syarat pengumpulan

| Syarat tugas | Status | Bukti / tindakan |
| --- | --- | --- |
| Slide berisi masalah, solusi, teknologi dan alasan, serta demonstrasi | Outline dan naskah siap | `docs/presentasi.md`; susun deck dari outline dan cocokkan durasi |
| Aplikasi berjalan pada IaaS dan dapat diakses jarak jauh | Aktif pada Azure DTETI-LabIT | [Demo IaaS](http://20.235.107.143/); smoke test dan browser lulus dari luar VM |
| GitHub Pages publik dari repo kelompok | Situs lama aktif; pembaruan siap lokal | `docs/index.md`; konfirmasi rilis branch sebelum push |
| Video YouTube setelah presentasi | Naskah siap; rekaman dan tautan pending | Gunakan alur demo terverifikasi |
| Detail penilaian Modul 1 | Belum ditemukan di workspace/repo | Cocokkan saat modul diberikan; daftar ini memakai instruksi tugas yang tersedia |

## 4. Urutan rilis

1. Jadikan hasil Compose lokal dan browser sebagai baseline. Sertakan artefak di paket rilis atau kirim arsip yang dibangun dari sumber teruji.
2. Setujui branch dan publikasi Pages setelah review. Cocokkan baseline lokal dan remote pada branch rilis agar perubahan anggota tim tetap terbawa.
3. Konfirmasi resource group, region, kuota, dan izin publikasi. Inventaris resource praktikum milik sendiri melalui langkah baca saja pada runbook.
4. Saat jendela diizinkan, jalankan paket di VM, ukur disk/memori host, uji endpoint dari jaringan luar, dan tambahkan URL publik.
5. Latih demo dengan cadangan lokal. Selesaikan deck dan unggah video setelah presentasi.

## 5. Hasil verifikasi 2 Desember 2026

| ID | Skenario | Ekspektasi | Hasil | Status |
| --- | --- | --- | --- | --- |
| DEMO-01 | GET melalui NGINX | Dashboard HTTP 200 | Lulus pada ARM64 dan AMD64 | PASS |
| DEMO-02 | Health dan ringkasan | Health OK, 80 produk, flag simulasi | Cocok pada kedua arsitektur | PASS |
| DEMO-03 | Skenario snapshot melalui API | Empat opsi, batas stok, pilihan sesuai ekspor | Cocok pada kedua arsitektur | PASS |
| DEMO-04 | Stok negatif, lalu stok nol | 400 untuk input invalid, 200 dan prediksi nol setelahnya | Cocok pada kedua arsitektur | PASS |
| DEMO-05 | Brave melalui NGINX | Dashboard, dialog empat opsi, hitung ulang, API satu origin | Respons POST 200 dengan stok dan unit nol; request API menuju origin demo | PASS |
| DEMO-06 | Restart container aplikasi AMD64 | Model dimuat kembali dan smoke test lulus | HTTP 502 selama startup; setelah health kembali, empat smoke check lulus | PASS pemulihan |
| WEB-01 | Uji Python yang sudah ada | Round-trip seluruh 80 produk dan validasi input | 3/3 tes lulus | PASS |
| API-01 | Build TypeScript dan suite Vitest | Build berhasil dan suite tanpa kegagalan lokal | Build berhasil, Vitest melaporkan 117 lulus; Supabase live melewati pemeriksaan berbasis kredensial | PASS lokal |
| PAGES-01 | Build Jekyll dan buka subpath /Kapanin/ | Halaman, tema Cayman, screenshot dan tautan repo tersedia | Build lokal sukses; Brave memuat CSS dan screenshot dengan HTTP 200 | PASS lokal |
| VM-01 | Smoke test dari jaringan luar | Endpoint VM publik merespons dan prediksi berhasil | HTTP 200, 4/4 smoke test dan alur rekomendasi di Brave lulus | PASS |

Snapshot memori setelah smoke test lokal: ARM64 aplikasi 104,3 MiB dan NGINX 7,8 MiB; AMD64 melalui emulasi aplikasi 151,7 MiB dan NGINX 21,7 MiB. Image aplikasi AMD64 melaporkan ukuran 156 MB melalui Docker inspect. Angka ini menunjukkan ruang yang cukup pada uji ringan, tetapi pemakaian disk build dan stabilitas di VM 2 vCPU/4 GiB tetap harus diukur setelah deployment. Data dan log Modul 11 tetap berada di `software-testing/`.

## 6. Verifikasi skrip deployment

- Skrip deployment menolak konfigurasi binding publik dalam mode default sebelum menjalankan Compose.
- Arsip VM diekstrak ke direktori kosong dan dibangun dengan target Linux AMD64. Startup dan keempat smoke test lulus melalui NGINX pada Docker Desktop.
- Azure CLI 2.93.0 terpasang. Query awal menunggu login kampus. Setelah login, pemeriksaan Azure dicatat di bagian 7.


## 7. Hasil inventaris Azure

- Subscription `DTETI-LabIT` berstatus Enabled. Satu resource group terlihat oleh akun, yaitu `Resource_Group_7-9` dengan lokasi metadata `centralindia`. Grup dan region ini disetujui untuk deployment Kelompok 8.
- VM dengan nama `reguler-kelompok-8` tidak ditemukan di resource group tersebut.
- Daftar ukuran regional memuat `Standard_B2ls_v2` dengan 2 vCPU. Kuota regional dan kuota keluarga Standard Bsv2 masing-masing menunjukkan 0 dari 50 vCPU terpakai. Ketersediaan kapasitas saat pembuatan VM masih perlu diperiksa.
- AKS `aks-senpro-533373` dan ACR `acrsenpro533373` menghasilkan `ResourceNotFound` pada grup historis. Pencarian nama atau tag pemilik 533373 tidak mengembalikan hasil pada grup tersebut. Cakupan ini belum membuktikan status resource tanpa penanda atau di luar grup yang terlihat.
- Jadwal tercatat Jumat, 4 Desember 2026 pukul 08.00 WIB. Untuk Kelompok 8, operator mengonfirmasi toleransi H−2 dan memberi izin provisioning pada Rabu, 2 Desember 2026.


## 8. Validasi template VM

Template `deploy/azure-vm.bicep` berhasil dikompilasi. Azure ARM mengembalikan `Succeeded` pada validasi provider di `Resource_Group_7-9` dengan alamat dokumentasi sebagai input SSH. Uji mode apply sebelum Kamis pukul 08.00 WIB berhenti pada pemeriksaan waktu. Tidak ada VM atau resource jaringan yang dibuat saat validasi. Kapasitas di waktu provisioning dan akses remote masih perlu diuji pada VM.


## 9. Rilis Azure DTETI-LabIT

Pada Rabu, 2 Desember 2026 WIB, VM `reguler-kelompok-8` dibuat di `Resource_Group_7-9`, region `centralindia`, setelah operator mengonfirmasi toleransi H−2. Azure melaporkan daya VM aktif, ukuran Standard_B2ls_v2, Ubuntu Linux, satu OS disk Standard SSD LRS 32 GiB, nol data disk, dan satu IP publik Standard statis. NSG mengizinkan HTTP TCP 80 dan membatasi SSH TCP 22 ke alamat operator.

Dashboard dan API simulasi berjalan melalui Docker Compose dan NGINX pada [endpoint Azure](http://20.235.107.143/). Image aplikasi memakai tag `dteti-20261202`. Dari luar VM, halaman mengembalikan HTTP 200, empat smoke test lulus, dan Brave berhasil menampilkan dialog empat opsi serta menghitung ulang saat stok diubah menjadi nol. Aplikasi menggunakan data sintetis dan melayani HTTP untuk demo.

Snapshot sesudah pengujian: aplikasi 103,5 MiB, NGINX 3,5 MiB, memori host tersedia 3.107 MiB, dan root filesystem memakai 3,7 GiB (13%). Hasil ini mengukur beban demo singkat pada VM aktual.
