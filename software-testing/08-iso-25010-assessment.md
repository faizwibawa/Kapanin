# 08 Penilaian ISO/IEC 25010:2011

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
