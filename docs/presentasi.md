# Materi presentasi akhir Kapanin

Penyaji: Muhammad Khoirunas · 24/533373/TK/59083 · NIU 533373  
Senior Project · Teknologi Informasi DTETI UGM · Kelas B, Jumat

## 1. Outline slide

| Slide | Isi dan bukti yang ditampilkan |
| --- | --- |
| 1 | Kapanin, tujuan demo, dan tim SeDuTi. |
| 2 | Dilema ritel: diskon terlalu dini mengurangi margin, menunggu terlalu lama menambah risiko sisa stok. |
| 3 | Solusi: membandingkan skenario diskon per produk menggunakan stok dan sisa hari kedaluwarsa. Keputusan harga tetap pada pemilik toko. |
| 4 | Alur nyata: cari produk, buka rincian, ubah skenario, bandingkan unit dan laba. Gunakan screenshot dashboard. |
| 5 | T-Learner simulasi: satu model untuk setiap opsi 0/5/10/15%. Kandidat dipilih menurut estimasi laba dengan batas margin 5% dan batas stok. |
| 6 | Teknologi: frontend yang ada memakai JavaScript dan API relatif. Python memuat model scikit-learn yang telah dilatih. API Express/Supabase adalah komponen data toko terpisah. |
| 7 | VM tunggal: browser → IP/NSG → NGINX → aplikasi Python. Compose dan health check memudahkan pemulihan layanan. Tempel URL VM dan bukti pengukuran setelah deploy. |
| 8 | Pengujian: 36/36 kasus lokal Modul 11 lulus, 80 keputusan cocok dengan ekspor, RDC Continue. Paparkan batas data sintetis dan status uji remote terkini. |
| 9 | Live demo, lalu tunjukkan GitHub Pages untuk ringkasan arsitektur, tim, dan tautan. |
| 10 | Kesimpulan: prototipe membandingkan besaran diskon pada skenario yang diberikan. Validasi data toko dan penentuan jadwal otomatis merupakan pekerjaan berikutnya. |

Durasi resmi sesi belum tersedia. Untuk sesi singkat, gabungkan slide 4 dengan demo dan slide 5–6. Detail penilaian menunggu Modul 1.

## 2. Skenario demo langsung

1. Buka endpoint VM dari jaringan luar dan jalankan smoke test sebelum sesi. Siapkan tab GitHub Pages.
2. Buka daftar produk dan klik produk pertama. Tunjukkan parameter, empat opsi diskon, dan label simulasi.
3. Ubah stok menjadi 0 lalu klik Hitung ulang. Perlihatkan perkiraan unit turun ke nol. Kembalikan stok awal untuk memperlihatkan lagi perbedaan opsi pada baseline. UI menampilkan opsi terbaik dari yang layak.
4. Jelaskan mengapa opsi dengan penjualan lebih tinggi belum tentu memberi laba lebih tinggi. Waktu di demo dibaca sebagai sisa hari menuju kedaluwarsa.
5. Jika VM atau internet gagal, pakai paket Compose lokal di http://127.0.0.1:8080 dan screenshot dari Modul 11. Sebut status fallback dengan jelas. Jika Docker gagal, jalankan server native dari [README repo](https://github.com/faizwibawa/Kapanin/).

## 3. Naskah video demo · sekitar 3 menit

| Waktu | Visual | Narasi |
| --- | --- | --- |
| 0:00–0:25 | Judul, tim, dashboard | “Kapanin membantu pemilik toko membandingkan strategi diskon. Keputusannya perlu mempertimbangkan stok tersisa dan margin.” |
| 0:25–1:20 | Cari produk, buka rincian, ubah stok | “Di laboratorium ini, pilih satu produk lalu ubah stok dan sisa hari menuju kedaluwarsa. Empat opsi memberi perkiraan unit terjual dan laba yang bisa dibandingkan.” |
| 1:20–2:00 | Keempat opsi dan aturan margin | “Model dilatih pada eksperimen sintetis. Sistem membatasi penjualan menurut stok dan menyaring pilihan yang melanggar batas margin. Hasil ini menggambarkan skenario simulasi.” |
| 2:00–2:40 | Diagram dan bukti akses remote | “Pada demo, NGINX meneruskan permintaan browser ke aplikasi Python pada satu VM. Dokumentasi dan anggota tim tersedia di GitHub Pages.” Rekam bagian remote setelah URL terverifikasi. |
| 2:40–3:00 | Ringkas layar hasil | “Prototipe menunjukkan cara membandingkan diskon secara terukur. Pengujian pada data toko nyata diperlukan sebelum model dipakai untuk keputusan operasional.” |

Rekam ulang bagian dengan notifikasi atau data akun pribadi. Setelah presentasi, unggah sesuai arahan kelas dan cantumkan URL video di GitHub Pages.
