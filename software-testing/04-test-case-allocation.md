# 04 Estimasi dan alokasi test case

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
