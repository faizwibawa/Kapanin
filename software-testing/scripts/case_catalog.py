"""Predeclared formal cases for the implemented local simulation website."""
from __future__ import annotations

import csv
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OPERATIONS = {
    "OP-01": ("Membuka halaman dan aset website", "web/server.py:Handler.do_GET; web/index.html"),
    "OP-02": ("Melihat ringkasan eksperimen", "web/server.py:Handler.do_GET /api/overview"),
    "OP-03": ("Menelusuri dan memfilter produk", "web/server.py:Handler.do_GET /api/products"),
    "OP-04": ("Menghasilkan rekomendasi model", "web/server.py:recommend; POST /api/recommend"),
    "OP-05": ("Mengubah parameter skenario", "web/server.py:recommend; POST /api/recommend"),
    "OP-06": ("Menangani permintaan tidak valid", "web/server.py:Handler.do_POST"),
    "OP-07": ("Menerapkan batas margin dan stok", "web/server.py:recommend"),
    "OP-08": ("Menampilkan asal dan batas validasi model", "web/server.py:MANIFEST; web/index.html"),
}

# ID, operation, condition, type, action, input, expected. Expected outcomes were
# recorded before formal execution; an invalid input passing means correct rejection.
ROWS = [
    (1,"OP-01","Dashboard terbuka di browser","E2E positif","Buka URL lokal pada Brave","GET /","Judul Kapanin dan 4 kartu ringkasan tampil"),
    (2,"OP-01","Alias index HTML","API positif","GET /index.html","Tanpa parameter","HTTP 200 dan halaman sama dengan root"),
    (3,"OP-01","Aset JavaScript","API positif","GET /app.js","Tanpa parameter","HTTP 200, tipe JavaScript, kode aplikasi tersedia"),
    (4,"OP-01","Aset CSS","API positif","GET /style.css","Tanpa parameter","HTTP 200, tipe CSS, aturan responsif tersedia"),
    (5,"OP-02","Tanggal snapshot","API positif","GET /api/overview","Tanpa parameter","Tanggal sama dengan keputusan ekspor 2026-09-30"),
    (6,"OP-02","Jumlah produk dan promosi","Integrasi positif","Bandingkan overview dengan CSV keputusan","CSV keputusan","Kedua jumlah konsisten dengan CSV"),
    (7,"OP-02","Kategori","Integrasi positif","Bandingkan kategori overview dengan produk","Data produk","Kategori unik dan terurut sesuai produk"),
    (8,"OP-02","Distribusi diskon","Integrasi positif","Jumlahkan tiap arm diskon","Data keputusan","Arm 0/5/10/15 dan totalnya 80"),
    (9,"OP-02","Metrik evaluasi","Integrasi positif","Bandingkan angka API dengan manifest/scorecard","Manifest dan scorecard","Metrik API sama dengan hasil eksperimen tersimpan"),
    (10,"OP-03","Daftar semua produk","API positif","GET /api/products","Tanpa filter","80 produk diurutkan dari estimasi kenaikan laba terbesar"),
    (11,"OP-03","Cari nama produk","API positif","GET /api/products?q=nama","Nama produk pertama","Produk yang dimaksud ditemukan"),
    (12,"OP-03","Cari SKU","API positif","GET /api/products?q=SKU","SKU produk pertama","Produk yang dimaksud ditemukan"),
    (13,"OP-03","Cari ID","API positif","GET /api/products?q=ID","ID produk pertama","Produk yang dimaksud ditemukan"),
    (14,"OP-03","Pencarian tanpa beda huruf besar","API batas","GET /api/products?q=nama huruf besar","Nama produk uppercase","Produk yang dimaksud ditemukan"),
    (15,"OP-03","Filter kategori","API positif","GET /api/products?category=...","Kategori produk pertama","Semua hasil berada pada kategori yang diminta"),
    (16,"OP-03","Pencarian tanpa hasil","API negatif","GET /api/products?q=...","Kata yang tidak ada","HTTP 200 dan daftar kosong"),
    (17,"OP-04","Konsistensi ekspor model","ML integrasi","Hitung ulang 80 keputusan snapshot","80 baris CSV","Pilihan diskon model identik untuk seluruh 80 produk"),
    (18,"OP-04","Skenario melalui antarmuka","E2E positif","Buka detail produk, hitung ulang","Produk pertama","Dialog, empat opsi, dan hasil diskon tampil"),
    (19,"OP-04","Keempat arm tersedia","API positif","POST /api/recommend","Input produk pertama","Arm terurut 0, 5, 10, 15 persen"),
    (20,"OP-04","Pemenang laba maksimum","Unit positif","Bandingkan opsi feasible","Input produk pertama","Diskon terpilih adalah laba terbesar dari opsi feasible"),
    (21,"OP-04","Selisih laba","Unit positif","Hitung beda laba terhadap 0%","Input produk pertama","Expected incremental profit sama dengan beda laba"),
    (22,"OP-04","Prediksi numerik valid","ML positif","Periksa output model","Input produk pertama","Prediksi dan laba finite serta bertipe numerik"),
    (23,"OP-04","Inferensi berulang","ML deterministik","POST input yang sama dua kali","Input produk pertama","Kedua respons identik"),
    (24,"OP-05","Stok nol","Batas bawah","POST stok 0","stock_open=0","Semua prediksi unit terjual nol"),
    (25,"OP-05","Stok maksimum valid","Batas atas","POST stok 10000","stock_open=10000","HTTP 200 dan stok skenario 10000"),
    (26,"OP-05","Kedaluwarsa hari ini","Batas bawah","POST hari 0","days_to_expiry=0","HTTP 200 dan hari skenario 0"),
    (27,"OP-05","Kedaluwarsa hari 365","Batas atas","POST hari 365","days_to_expiry=365","HTTP 200 dan hari skenario 365"),
    (28,"OP-05","Perubahan stok memengaruhi output","Integrasi positif","Bandingkan stok 0 dan stok snapshot","Dua stok valid","Setidaknya satu prediksi unit berbeda"),
    (29,"OP-06","JSON rusak","API negatif","POST body tidak valid","{bad","HTTP 400 dengan error"),
    (30,"OP-06","Field wajib hilang","API negatif","POST tanpa days_to_expiry","JSON parsial","HTTP 400 dengan error"),
    (31,"OP-06","Produk tidak dikenal","API negatif","POST ID tak dikenal","product_id=UNKNOWN","HTTP 400 dengan error"),
    (32,"OP-06","Stok di luar rentang","Batas negatif","POST stok -1 dan 10001","Dua nilai tidak valid","Kedua request HTTP 400"),
    (33,"OP-07","Arm melanggar margin","Aturan bisnis","Periksa opsi feasible","Produk dengan arm tak feasible","Arm tak feasible tidak terpilih"),
    (34,"OP-07","Margin arm terpilih","Aturan bisnis","Bandingkan margin dengan batas 5%","Input produk pertama","Margin pemenang >= 5% harga daftar"),
    (35,"OP-07","Penjualan dibatasi stok","Aturan bisnis","Periksa semua arm","Stok valid 3","Prediksi unit tidak melebihi stok"),
    (36,"OP-08","Label simulasi tetap muncul","Provenans","Periksa manifest, API, dan halaman","Artefak sintetis","Semua sumber menegaskan simulasi dan real_store_validated=false"),
]


def records():
    for number, op, condition, kind, action, inputs, expected in ROWS:
        yield {
            "Test Case ID": f"TC-{number:03d}",
            "Operation ID": op,
            "Operation name": OPERATIONS[op][0],
            "Requirement reference": OPERATIONS[op][1],
            "Test condition": condition,
            "Testing type": kind,
            "Preconditions": "Server lokal dan artefak model tersedia; data sintetis snapshot 2026-09-30",
            "Action": action,
            "Input specification": inputs,
            "Expected result": expected,
            "Actual result": "",
            "Execution status": "NOT EXECUTED",
            "Duration": "",
            "Evidence reference": "",
            "Notes": "Ekspektasi ditetapkan sebelum eksekusi formal",
        }


def main():
    path = ROOT / "data/test-cases.csv"
    path.parent.mkdir(exist_ok=True)
    rows = list(records())
    with path.open("w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    assert len(rows) == 36
    print(path, len(rows))


if __name__ == "__main__":
    main()
