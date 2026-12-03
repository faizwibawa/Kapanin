# 03 Software Operational Profile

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
