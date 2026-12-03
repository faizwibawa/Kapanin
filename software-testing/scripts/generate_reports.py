"""Build academic Markdown sections from the measured CSV and run metadata."""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
read = lambda name: list(csv.DictReader((ROOT / "data" / name).open(encoding="utf-8")))
profile = read("operational-profile.csv")
allocation = read("test-case-allocation.csv")
cases = read("test-cases.csv")
quality = read("performance-summary.csv")
summary = json.loads((ROOT / "reports/run-001-summary.json").read_text())
meta = json.loads((ROOT / "reports/run-001-metadata.json").read_text())


def table(headers, rows):
    return "| " + " | ".join(headers) + " |\n| " + " | ".join("---" for _ in headers) + " |\n" + "\n".join("| " + " | ".join(str(cell).replace("|","/").replace("\n"," ") for cell in row) + " |" for row in rows) + "\n"


def write(name, content):
    (ROOT / name).write_text(content.strip()+"\n",encoding="utf-8")


profile_table = table(["Mode operasi","Inisiator","Operasi","Rate estimasi","Probabilitas","Rate / Probabilitas"],[[r[k] for k in ["Operation Mode","Initiator Mode","Operation List","Occurrence Rate","Occurrence Probabilities","Occurrence Rate / Occurrence Probabilities"]] for r in profile])
allocation_table = table(["No.","Operasi","Rate","Probabilitas","Kasus"],[[r[k] for k in ["No.","Operations","Occurrence Rate","Occurrence Probabilities","Number of Test Cases"]] for r in allocation])
case_table = table(["ID","Operasi","Kondisi","Jenis","Aksi","Input","Hasil diharapkan","Status"],[[r[k] for k in ["Test Case ID","Operation ID","Test condition","Testing type","Action","Input specification","Expected result","Execution status"]] for r in cases])
perf_table = table(["Operasi","n","Min ms","Maks ms","Rata-rata ms","Median ms","P95 ms","SD ms","Galat"],[[r[k] for k in ["Metric","Sample size","Minimum","Maximum","Mean","Median","P95","Standard deviation","Error rate"]] for r in quality])

write("01-repository-assessment.md",f"""
# 01 Asesmen repositori

Baseline: branch `main`, commit `{meta['git_commit']}`. Working tree saat pengujian **tidak bersih**; perubahan pengguna yang telah ada (`README.md`, `docs/model-training-plan.md`, `notebooks/main.ipynb`, `environment.yml`, `outputs/`, `web/`) dipertahankan. Identitas SeDuTi dan ketiga NIM cocok antara `README.md` dan `docs/index.md`.

## Arsitektur yang terverifikasi

`web/index.html`, `web/app.js`, dan `web/style.css` adalah frontend statis. `web/server.py` memakai `ThreadingHTTPServer`, membaca CSV sintetis serta artefak scikit-learn/joblib dari notebook, lalu menyajikan halaman dan tiga API lokal. `POST /api/recommend` menghitung estimasi permintaan untuk diskon 0/5/10/15%, menghitung laba simulasi, dan memilih arm yang memenuhi batas margin 5% serta laba tertinggi. Tidak ada autentikasi atau penyimpanan perubahan pada website lokal.

`backend/` adalah layanan Express/TypeScript terpisah dengan Supabase Auth dan basis data Supabase. Route terproteksi meliputi produk, stok, penjualan, diskon, dan prioritas stok; `/demo` tersedia hanya jika `DEMO_OWNER_ID` dikonfigurasi. Backend ini belum memuat model `.joblib`. Notebook `notebooks/main.ipynb` menghasilkan artefak simulasi; manifest menetapkan `real_store_validated=false` dan `backend_eligible=false`.

## Inventaris fungsional

"""+table(["ID","Fitur","Inisiator","Sumber/API","Input dan perilaku","Status/kelayakan"],[
    ["F-01","Dashboard statis","Pengguna","web/index.html; GET /","Muat HTML, JS, CSS","Ada; diuji"],
    ["F-02","Ringkasan eksperimen","Pengguna","web/server.py; GET /api/overview","KPI dan evaluasi snapshot","Ada; diuji"],
    ["F-03","Pencarian/filter produk","Pengguna","web/server.py; GET /api/products","q, category; daftar 80 produk","Ada; diuji"],
    ["F-04","Skenario rekomendasi","Pengguna","web/server.py; POST /api/recommend","ID, stok 0–10000, hari 0–365; empat arm","Ada; diuji"],
    ["F-05","Batas margin dan stok","Sistem","web/server.py:recommend","Margin >=5% harga; prediksi <=stok","Ada; diuji"],
    ["F-06","CRUD produk/stok/penjualan/diskon","Pemilik akun","backend/src/routes/*","JWT, data owner Supabase","Ada; unit/mock diuji; integrasi live belum"],
    ["F-07","Prioritas stok","Pemilik akun/demo","backend/src/routes/analytics.ts","Data Supabase","Ada; unit/mock diuji"],
    ["F-08","Diskon operasional toko nyata","—","Tidak ada","Tidak ada inferensi live atau perubahan harga","Belum diimplementasi; di luar uji"],
]) + "\nPotensi kegagalan utama: artefak hilang, input invalid, ketidaksesuaian snapshot, prediksi non-finite, arm yang melanggar margin, kegagalan Supabase, atau deployment. Cakupan formal hanya F-01 sampai F-05 dan label provenans. Tidak ada fitur upload atau ekspor hasil pada website saat ini.\n")

write("02-test-environment.md","""
# 02 Lingkungan pengujian

- Sistem: macOS 26.2, 8 logical CPU, RAM 8 GiB.
- Python 3.13.5 (Conda base saat eksekusi), pytest 8.3.4, NumPy 2.1.3, pandas 2.3.2, scikit-learn 1.6.1, matplotlib 3.10.0, joblib 1.4.2.
- Node.js 23.10.0, npm 10.9.2; backend memakai Vitest 2.1.8 dari lockfile.
- Browser Brave 157.1.99.57 melalui Playwright 1.58.0, mode headless, viewport 1440×900.
- `KAPANIN_BROWSER_PATH` dapat menunjuk executable browser Chromium lain; default adalah Brave pada macOS ini.
- Website lokal: `http://127.0.0.1:8000`; API lokal: `/api/overview`, `/api/products`, `/api/recommend`.
- Artefak model dari `outputs/main/` dan produk sintetis `data/store_1/products.csv`. Tidak ada kredensial yang diperlukan untuk website lokal.
- Backend memerlukan `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, dan opsi lain pada `backend/.env.example`; nilainya tidak dicatat. Pengujian integrasi Supabase live tidak berjalan karena konfigurasi tidak tersedia.

## Reproduksi

```bash
conda env create -f environment.yml
conda activate kapanin-analysis
python web/server.py
# terminal lain
export KAPANIN_BROWSER_PATH='/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
python -m pytest software-testing/tests/test_modul11.py -v
python software-testing/scripts/measure_performance.py
cd backend && npm ci && npm test
```

Untuk menghasilkan catatan formal per kasus, set `KAPANIN_FORMAL_LOG=software-testing/reports/formal-run-XXX.jsonl` saat menjalankan pytest. Fixture `api_url` memulai server HTTP lokal terisolasi pada port acak dan menutupnya setelah sesi; browser mengakses server ini. Pengukuran performa memakai server terpisah pada port 8000, lima warm-up dan 30 request sekuensial per operasi. Perintah tidak menyentuh deployment publik atau database produksi.
""")

write("03-operational-profile.md",f"""
# 03 Software Operational Profile

Kapanin versi yang diuji adalah laboratorium satu toko untuk menelusuri 80 produk sintetis dan membandingkan skenario diskon dari model hasil notebook. Pengguna membuka dashboard, mencari produk, mengubah stok atau sisa hari menuju kedaluwarsa, lalu membaca empat estimasi opsi diskon. Pengujian diperlukan karena kesalahan input, data, atau batas margin dapat membuat tampilan keputusan keliru. Hasil belum boleh digunakan sebagai kebijakan harga toko nyata.

Mode operasi: normal, batas parameter valid, dan input tidak valid. Inisiator yang terimplementasi adalah pengguna browser dan sistem saat menghitung aturan margin/provenans. Tidak ada peran administrator pada website lokal.

**Interpretasi rate:** Modul 11 halaman 7 menyebut durasi fungsi, sedangkan contoh halaman yang sama menormalkan angka rate menjadi probabilitas. Karena tidak ada telemetri produksi dan durasi bukan frekuensi pemakaian, kolom rate di sini merupakan **bobot frekuensi relatif estimasi**. Nilai ini bukan waktu atau data observasi. Rumus `p_i = r_i / Σr_i`; Σr=80 dan Σp=1. Estimasi disusun untuk perencanaan uji, bukan inferensi perilaku pengguna.

{profile_table}
""")

write("04-test-case-allocation.md",f"""
# 04 Estimasi dan alokasi test case

Parameter rencana akademik: 3 penguji × 120 menit / 10 menit per kasus = **36 kasus**. Ini anggaran rencana, bukan klaim tiga orang telah menguji. Threshold = 0,5/36 = **0,0138889**. OP-08 memiliki probabilitas 0,0125 sehingga mendapat satu kasus. Operasi lain mendapat minimum satu kasus, kemudian 28 slot tersisa dibagi proporsional di antara operasi di atas threshold memakai metode largest remainder; pecahan sama dipecahkan menurut urutan ID. Jumlah akhir 36.

{allocation_table}

Validasi otomatis pada `scripts/calculate_allocation.py` memastikan jumlah probabilitas 1, setiap alokasi >=1, operasi di bawah threshold tepat satu, dan total 36. Kondisi yang dirancang berbeda: API, browser, batas nilai, konsistensi artefak, dan aturan bisnis.
""")

write("05-test-case-design.md",f"""
# 05 Desain test case

Ekspektasi dikatalogkan dalam `scripts/case_catalog.py` sebelum eksekusi formal. Prasyarat umum: model dan CSV sintetis tersedia, server lokal dapat berjalan. Hasil aktual, waktu, dan bukti tiap kasus ada di `data/test-cases.csv` dan `data/test-results.csv`. Penolakan input invalid dengan HTTP 400 merupakan PASS bila sesuai ekspektasi.

{case_table}

Bundle: OP-01 memuat aset/E2E, OP-02 ringkasan, OP-03 penelusuran, OP-04 inferensi, OP-05 batas skenario, OP-06 input invalid, OP-07 aturan margin/stok, OP-08 provenans. Fixture `api_url` menjalankan server sebelum sesi dan menutupnya setelah sesi. Parametrisasi pytest memetakan satu ID ke satu test case; assertion memeriksa hasil yang konkret.
""")

write("06-test-execution-report.md",f"""
# 06 Laporan eksekusi formal

RUN-001 pada commit `{meta['git_commit']}` dengan working tree tidak bersih (lihat `reports/run-001-metadata.json`). Waktu UTC: {summary['start_utc']} sampai {summary['end_utc']}. Paparan sekuensial terukur **{summary['exposure_minutes']:.6f} menit** ({summary['exposure_minutes']*60:.3f} detik). Durasi ini bukan 360 person-menit rencana.

| Planned | Executed | PASS | FAIL | BLOCKED | SKIPPED | NOT EXECUTED | Execution coverage | Pass rate | Failure rate |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 36 | 36 | 36 | 0 | 0 | 0 | 0 | 100% | 100% | 0% |

`reports/formal-run-001.jsonl` merekam waktu mulai/akhir tiap kasus. `reports/formal-run-001.xml` dan `evidence/formal-run-001.log` adalah keluaran pytest. Screenshot browser asli: `evidence/TC-001-dashboard.png` dan `evidence/TC-018-skenario.png`.

Suite tambahan backend setelah `npm ci`: **117/117 tes dilaporkan pass** oleh Vitest (`evidence/backend-vitest.log`). Beberapa tes integrasi live memakai early return bila Supabase tidak dikonfigurasi, sehingga angka Vitest tidak membuktikan integrasi database live. Percobaan awal sebelum `npm ci` gagal pada setup (`vitest: command not found`), lalu dependensi dipasang; ini bukan defect aplikasi.

Pemeriksaan baca saja terhadap `https://kapanin.vercel.app/` pada 28 November 2026 menghasilkan HTTP 500 `FUNCTION_INVOCATION_FAILED` (`evidence/deployment-readonly-check.log`). Ini temuan deployment terpisah, bukan kasus formal lokal; penyebab dan kesamaan artefak deployment dengan repo belum diverifikasi.
""")

write("07-reliability-analysis.md",f"""
# 07 Analisis Reliability Demonstration Chart

RUN-001 menemukan **0 kegagalan software terkonfirmasi** dalam **{summary['exposure_minutes']:.6f} menit** paparan pengujian sekuensial. `data/failure-data.csv` sengaja hanya berisi header; tidak ada failure point yang boleh dibuat. Titik akhir observasi: ({summary['normalized_exposure']:.6f}, 0). FIO = 1 kegagalan/15 menit; ukuran normal = menit/15 sesuai contoh Modul 11 halaman 10–13.

Parameter α=β=0,10; γ=2. `A=ln(β/(1−α))=−2,197225`, `B=ln((1−β)/α)=2,197225`. `T_accept(n)=A/(1−γ)−ln(γ)n/(1−γ)=2,197225+0,693147n`; `T_reject(n)=−2,197225+0,693147n`. Pada n tetap, x>=T_accept berarti Accept, x<=T_reject berarti Reject, sisanya Continue. Untuk n=0, batas Accept memerlukan paparan normal 2,197225 atau sekitar 32,958 menit tanpa kegagalan. Titik aktual 0,013121 berada di **Continue**.

Grafik: `charts/failure-vs-time.png`, `charts/failure-vs-normalized-time.png`, dan `charts/reliability-demonstration-chart.png`. Sumbu X RDC adalah paparan ternormalisasi, Y kegagalan kumulatif. Hasil nol kegagalan pada pengujian singkat ini **tidak** membuktikan FIO terpenuhi atau keandalan produksi.
""")

write("08-iso-25010-assessment.md",f"""
# 08 Penilaian ISO/IEC 25010:2011

Model yang dipilih adalah **Software Product Quality** pada Modul 11 halaman 5–6, dengan tepat tiga karakteristik berikut.

## Functional Suitability

Definisi modul: tingkat pemenuhan ketentuan yang ditetapkan pada kondisi tertentu. Subkarakteristik relevan: Functional Completeness, Correctness, Appropriateness. Delapan operasi implementasi lokal tercakup oleh 36 kasus; **requirement coverage operasional 8/8 = 100%** dan **functional pass rate 36/36 = 100%** pada ruang lingkup ini. Angka tersebut tidak mencakup fitur operasional toko nyata, backend live, atau akurasi kausal model di dunia nyata. Bukti: `data/test-results.csv`, screenshot browser, dan hasil ronde 80 keputusan model.

## Performance Efficiency

Definisi modul: performa pada batas sumber daya/kondisi yang ditentukan. Subkarakteristik: Time Behaviour, Resource Utilization, Capacity. Metode: satu server lokal, request sekuensial, lima warm-up, 30 sampel per operasi; sumber `data/performance-results.csv`. Hasil:

{perf_table}

Untuk evaluasi akademik lokal diusulkan P95 <100 ms untuk API dan <1.000 ms untuk halaman utama; semua sampel memenuhi. Ambang ini **bukan requirement resmi atau kriteria yang dipraregistrasi**. Throughput pada CSV adalah kebalikan mean latensi sekuensial, bukan kapasitas concurrency. CPU/RAM per request tidak diukur; kapasitas beban tinggi belum disimpulkan. Grafik `charts/performance-latency.png`.

## Reliability

Definisi modul: kemampuan menjalankan fungsi dalam kondisi dan periode yang ditentukan. Subkarakteristik: Maturity, Availability, Fault Tolerance, Recoverability. Dari 36 kasus formal tidak ada FAIL; input invalid yang ditolak benar dihitung PASS. Server tetap merespons setelah request invalid dalam run ini (request berikutnya lulus). Namun pengujian hanya {summary['exposure_minutes']:.3f} menit dan RDC berada di Continue. Availability produksi dan pemulihan dari kegagalan dependensi Supabase tidak diukur. HTTP 500 deployment publik dicatat sebagai temuan terpisah dan perlu diagnosis.

Ketepatan prediksi permintaan/efek diskon pada toko nyata tidak dapat disimpulkan dari uji fungsional ini. Artefak model dan test split berasal dari simulasi sintetis, bukan ground truth operasional.
""")

write("09-defect-register.md","""
# 09 Register defect dan temuan

Tidak ada defect software lokal terkonfirmasi pada RUN-001 (0/36 FAIL). `data/defects.csv` berisi header saja agar tidak mengarang defect.

Temuan nonformal: URL publik `https://kapanin.vercel.app/` mengembalikan HTTP 500 `FUNCTION_INVOCATION_FAILED` pada pemeriksaan baca saja 28 November 2026 (`evidence/deployment-readonly-check.log`). Ini **observasi deployment**, belum dipastikan berasal dari kode yang sama atau akar masalahnya. Prioritas pemeriksaan: periksa log function Vercel, variabel lingkungan, artefak deploy, dan health check. Tidak ada perubahan produksi yang dilakukan.

Keterbatasan lain: tes Supabase live dalam suite backend melewati isi tes ketika kredensial tidak tersedia; tambahkan lingkungan staging dan identifikasi skip secara eksplisit. Model simulator belum layak untuk keputusan harga toko nyata.
""")

write("10-final-validation.md",f"""
# 10 Validasi akhir

- Modul 11 dibaca 16/16 halaman; keenam tabel dan empat section DOCX asli diperiksa.
- Identitas kelompok diverifikasi dari `README.md` dan `docs/index.md`.
- Bobot rate total 80; probabilitas total 1; total alokasi 36; semua operasi mendapat >=1 kasus; OP-08 di bawah threshold mendapat satu.
- ID test case unik 36/36 dan setiap kasus memiliki status. Jumlah PASS+FAIL+BLOCKED+SKIPPED+NOT EXECUTED = 36.
- Formal run: 36 PASS, 0 FAIL; bukti log, XML, JSONL, dan dua screenshot asli tersedia.
- Failure data kosong konsisten dengan 0 FAIL; tiga grafik RDC memakai endpoint terukur.
- Performa mentah: 4 operasi × 30 sampel setelah warm-up; metrik diturunkan dari CSV.
- ISO/IEC 25010:2011 menggunakan tepat tiga karakteristik dari Software Product Quality.
- Tidak ada perubahan logika bisnis, commit, push, deployment, atau penulisan ke produksi.
- DOCX worksheet asli diisi pada salinan editable; ekspor Word 8 halaman diperiksa secara visual, tanpa teks terpotong atau halaman kosong tersisa.
""")

report_sections = ["01-repository-assessment.md","02-test-environment.md","03-operational-profile.md","04-test-case-allocation.md","05-test-case-design.md","06-test-execution-report.md","07-reliability-analysis.md","08-iso-25010-assessment.md","09-defect-register.md","10-final-validation.md"]
report = "# Laporan Software Testing Kapanin Modul 11\n\nSeDuTi — Faiz Gymnastiar Wibawa (24/537851/TK/59634), Muhammad Khoirunas (24/533373/TK/59083), Javier Yazid Janadi (24/545752/TK/60737).\n\n## Ringkasan eksekutif\n\nPengujian formal website simulasi lokal mencakup 36 kasus dan seluruhnya lulus. Backend memiliki 117 tes Vitest yang dilaporkan lulus, tetapi integrasi Supabase live belum terbukti. Paparan formal 0,197 menit menempatkan RDC di wilayah Continue. Deployment publik teramati HTTP 500 pada satu pemeriksaan baca saja.\n\n"
for name in report_sections:
    report += (ROOT / name).read_text(encoding="utf-8").replace("# ","## ",1) + "\n"
write("Software-Testing-Report-Kapanin.md",report)
print("Generated",len(report_sections),"sections and consolidated report")
