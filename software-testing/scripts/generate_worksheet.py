"""Populate the original Modul 11 worksheet without overwriting the template."""
import csv
from pathlib import Path

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent.parent / "Worksheet Kelompok - Software Testing - Copy.docx"
TARGET = ROOT / "Worksheet Kelompok - Software Testing - Kapanin.docx"


def rows(name):
    with (ROOT / "data" / name).open(encoding="utf-8", newline="") as file:
        return list(csv.DictReader(file))


profile = rows("operational-profile.csv")
allocation = rows("test-case-allocation.csv")
cases = rows("test-cases.csv")
quality = rows("performance-summary.csv")
doc = Document(SOURCE)


def set_cell(cell, text, size=8):
    cell.text = str(text)
    for paragraph in cell.paragraphs:
        paragraph.paragraph_format.space_after = Pt(1)
        for run in paragraph.runs:
            run.font.size = Pt(size)


def repeat_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    marker = OxmlElement("w:tblHeader")
    marker.set(qn("w:val"), "true")
    tr_pr.append(marker)


def add_table(headers, data, size=8):
    table = doc.add_table(rows=1, cols=len(headers))
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    repeat_header(table.rows[0])
    for i, header in enumerate(headers):
        set_cell(table.rows[0].cells[i], header, size)
    for record in data:
        cells = table.add_row().cells
        for i, value in enumerate(record):
            set_cell(cells[i], value, size)
    return table


def append_heading(text):
    paragraph = doc.add_paragraph()
    run = paragraph.add_run(text)
    run.bold = True
    run.font.size = Pt(13)
    return paragraph


# First page and operational profile slots from the retained worksheet.
doc.paragraphs[3].text = "Kelompok SeDuTi | Faiz Gymnastiar Wibawa (24/537851/TK/59634) | Muhammad Khoirunas (24/533373/TK/59083) | Javier Yazid Janadi (24/545752/TK/60737)"
doc.paragraphs[7].text = ("Kapanin yang diuji ialah laboratorium simulasi satu toko. Pengguna menelusuri 80 produk sintetis dan mencoba stok serta masa kedaluwarsa untuk membandingkan diskon. Uji memastikan input, batas margin, dan hasil konsisten; model belum tervalidasi pada toko nyata.")
doc.paragraphs[9].text = "Rate pada tabel adalah bobot frekuensi relatif estimasi, bukan durasi atau telemetri. Modul 11 mendefinisikan rate sebagai waktu, tetapi contoh menormalkannya sebagai frekuensi. Di sini pᵢ=rᵢ/Σrᵢ dengan Σrᵢ=80. Mode: normal, batas valid, dan input tidak valid."

profile_table = doc.tables[0]
profile_table.style = "Table Grid"
repeat_header(profile_table.rows[0])
short_names = ["Buka halaman", "Lihat ringkasan", "Cari produk", "Hitung diskon", "Ubah skenario", "Validasi input", "Batas margin/stok", "Label simulasi"]
for i, record in enumerate(profile):
    cells = profile_table.rows[i+1].cells if i+1 < len(profile_table.rows) else profile_table.add_row().cells
    for j, key in enumerate(["Operation Mode","Initiator Mode","Operation List","Occurrence Rate","Occurrence Probabilities","Occurrence Rate / Occurrence Probabilities"]):
        set_cell(cells[j], short_names[i] if key == "Operation List" else record[key], 7.5)

# Allocation section.
doc.paragraphs[15].text = "Rencana: 3 penguji × 120 menit ÷ 10 menit/test case = 36 test case. Ini parameter alokasi akademik, bukan durasi eksekusi terukur."
doc.paragraphs[16].text = "Threshold = 0,5 / 36 = 0,0138889. Operasi di bawah threshold memperoleh satu kasus. Sisa slot dibagi proporsional dengan largest remainder; jumlah tepat 36."
for cell, text in zip(doc.tables[1].rows[1].cells, ["3","120","10"]):
    set_cell(cell,text,9)

allocation_table = doc.tables[2]
allocation_table.style = "Table Grid"
repeat_header(allocation_table.rows[0])
for row in list(allocation_table.rows)[1:]:
    allocation_table._tbl.remove(row._tr)
for record in allocation:
    cells = allocation_table.add_row().cells
    for j, key in enumerate(["No.","Operations","Occurrence Rate","Occurrence Probabilities","Number of Test Cases"]):
        set_cell(cells[j],record[key],8)

# Required six-column test case table, one row for every allocated condition.
doc.paragraphs[26].text = "Semua ekspektasi ditetapkan sebelum RUN-001. PASS untuk input negatif berarti server menolak dengan HTTP 400 sesuai spesifikasi. Detail waktu dan bukti per ID ada pada lampiran CSV."
case_table = doc.tables[3]
case_table.style = "Table Grid"
repeat_header(case_table.rows[0])
for i, record in enumerate(cases):
    cells = case_table.rows[i+1].cells if i+1 < len(case_table.rows) else case_table.add_row().cells
    values = [record["Operation name"],record["Test condition"],record["Action"],record["Input specification"],record["Expected result"],f'{record["Test Case ID"]} {record["Execution status"]}; aktual: sesuai; bukti: CSV']
    for j, value in enumerate(values):
        set_cell(cells[j],value,7.1)

plan = doc.tables[4]
set_cell(plan.rows[1].cells[0],"Otomatis (36 kasus); browser headless untuk TC-001 dan TC-018. Tidak ada uji manual formal.",8)
set_cell(plan.rows[1].cells[1],"pytest 8.3.4; Playwright 1.58.0; Brave 157.1.99.57; urllib; scikit-learn 1.6.1; Vitest 2.1.8 (tambahan backend).",8)
set_cell(plan.rows[1].cells[2],"macOS 26.2; Python 3.13.5; 8 logical CPU; RAM 8 GiB; server HTTP lokal pada port acak; model joblib dan CSV sintetis tersedia. Fixture api_url memulai/menutup server; tanpa kredensial Supabase.",8)

snippet = ("Prerequisite: model joblib, CSV sintetis, Python 3.13.5, Brave headless.\n"
           "Hook (pytest fixture):\n"
           "@pytest.fixture(scope='session')\n"
           "def api_url():\n"
           "    server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)\n"
           "    thread = Thread(target=server.serve_forever, daemon=True)\n"
           "    thread.start()\n"
           "    yield f'http://127.0.0.1:{server.server_port}'\n"
           "    server.shutdown()\n"
           "Bundle OP-04: POST /api/recommend, lalu assert empat arm 0/5/10/15 dan argmax laba feasible.\n"
           "Sumber lengkap: software-testing/tests/test_modul11.py dan conftest.py. Bukti: evidence/formal-run-001.log, reports/formal-run-001.xml, evidence/TC-018-dialog.png.")
set_cell(doc.tables[5].cell(0,0),snippet,8)
doc.paragraphs[41].text = "Model yang dipilih: ISO/IEC 25010:2011 Software Product Quality. Tiga karakteristik: Functional Suitability, Performance Efficiency, dan Reliability."
doc.paragraphs[42].text = "RUN-001: 36 kasus direncanakan, 36 dieksekusi, 36 PASS, 0 FAIL/BLOCKED/SKIPPED. Durasi paparan formal 0,196814 menit. Integrasi Supabase live tidak teruji."
doc.paragraphs[43].text = "Functional Suitability: cakupan delapan operasi lokal 8/8 (100%); tingkat lulus fungsi 36/36 (100%). Hasil ini hanya berlaku untuk prototipe simulasi."
doc.paragraphs[44].text = "Performance Efficiency: 30 pengukuran setelah lima warm-up per operasi. P95 inferensi lokal 29,451 ms; P95 daftar produk 0,693 ms. Tidak ada pengukuran kapasitas paralel atau CPU/RAM per request."
doc.paragraphs[45].text = "Reliability: nol kegagalan software pada sesi formal singkat. RDC masih Continue; target FIO 1 kegagalan/15 menit belum terbukti. Deployment publik teramati HTTP 500 pada pemeriksaan terpisah."

doc.add_page_break()
append_heading("Lampiran hasil dan bukti pengujian")
doc.add_paragraph("Ringkasan eksekusi RUN-001 dan pengukuran lokal. Data mentah, kode uji, dan penjelasan metodologi ada pada folder software-testing.")
add_table(["Parameter","Hasil"],[
    ["Test case formal","36 direncanakan; 36 PASS; 0 FAIL; 0 BLOCKED"],
    ["Execution coverage / pass rate","100% / 100%"],
    ["Paparan formal aktual","0,196814 menit (11,809 detik)"],
    ["Backend tambahan","117 tes Vitest dilaporkan pass; Supabase live belum diverifikasi"],
    ["Deployment publik","HTTP 500 pada satu pemeriksaan baca saja; akar masalah belum diketahui"],
])
doc.add_paragraph("Gambar 1. Dialog skenario pada browser lokal saat TC-018 (screenshot asli).").paragraph_format.keep_with_next = True
doc.add_picture(str(ROOT / "evidence/TC-018-dialog.png"),width=Inches(4.2))
append_heading("Analisis Reliability Demonstration Chart")
doc.add_paragraph("FIO = 1 kegagalan/15 menit; α=β=0,10; γ=2. A=−2,197225; B=2,197225. Paparan ternormalisasi = 0,196814/15 = 0,013121. Tidak ada failure point; titik akhir (0,013121; 0) berada di wilayah Continue. Batas Accept saat n=0 memerlukan 2,197225 unit atau 32,958 menit tanpa kegagalan.")
doc.add_paragraph("Gambar 2. Reliability Demonstration Chart dari RUN-001.").paragraph_format.keep_with_next = True
doc.add_picture(str(ROOT / "charts/reliability-demonstration-chart.png"),width=Inches(5.9))
doc.add_paragraph("Gambar 3. Latensi HTTP lokal setelah warm-up (30 sampel per operasi).").paragraph_format.keep_with_next = True
doc.add_picture(str(ROOT / "charts/performance-latency.png"),width=Inches(5.9))
add_table(["Operasi","Mean ms","P95 ms","Error"],[[row["Metric"],row["Mean"],row["P95"],row["Error rate"]] for row in quality],8)
doc.add_paragraph("Batas: model simulasi, paparan uji singkat, dan Supabase live belum tervalidasi. Rincian ada pada laporan pendamping.")

for table in doc.tables:
    for row in table.rows:
        for cell in row.cells:
            cell.vertical_alignment = 1
doc.save(TARGET)
print(TARGET, TARGET.stat().st_size)
