"""Cross-check numerical, evidence, and worksheet structure before submission."""
import csv
import json
from collections import Counter
from pathlib import Path

from docx import Document

ROOT = Path(__file__).resolve().parents[1]


def rows(name):
    with (ROOT / "data" / name).open(encoding="utf-8",newline="") as file:
        return list(csv.DictReader(file))


profile = rows("operational-profile.csv")
allocation = rows("test-case-allocation.csv")
cases = rows("test-cases.csv")
results = rows("test-results.csv")
performance = rows("performance-results.csv")
failures = rows("failure-data.csv")
summary = json.loads((ROOT / "reports/run-001-summary.json").read_text())

assert len(profile) == 8
assert sum(int(row["Occurrence Rate"]) for row in profile) == 80
assert abs(sum(float(row["Occurrence Probabilities"]) for row in profile)-1) < 1e-9
assert sum(int(row["Number of Test Cases"]) for row in allocation[:-1]) == 36
assert all(int(row["Number of Test Cases"]) >= 1 for row in allocation[:-1])
assert len(cases) == len(results) == 36
ids = [row["Test Case ID"] for row in cases]
assert len(set(ids)) == 36 and ids == [f"TC-{i:03d}" for i in range(1,37)]
assert Counter(row["Operation ID"] for row in cases) == {row["Operation ID"]:int(row["Number of Test Cases"]) for row in allocation[:-1]}
statuses = Counter(row["Status"] for row in results)
assert statuses == {"PASS":36}
assert len(failures) == statuses["FAIL"]
assert summary["executed"] == 36 and summary["passed"] == 36 and summary["failed"] == 0
assert len([row for row in performance if row["phase"] == "measured"]) == 120
assert all(Path(ROOT / part).exists() for row in results for part in row["Evidence"].split("; "))
for name in ["failure-vs-time.png","failure-vs-normalized-time.png","reliability-demonstration-chart.png","performance-latency.png"]:
    assert (ROOT / "charts" / name).stat().st_size > 1000

worksheet = Document(ROOT / "Worksheet Kelompok - Software Testing - Kapanin.docx")
assert len(worksheet.tables) >= 8
assert len(worksheet.tables[0].rows)-1 == 8
assert len(worksheet.tables[2].rows)-2 == 8
assert len(worksheet.tables[3].rows)-1 == 36
text = "\n".join(p.text for p in worksheet.paragraphs)
for phrase in ["SeDuTi","Functional Suitability","Performance Efficiency","Reliability","0,0138889","RDC"]:
    assert phrase in text or phrase in "\n".join(c.text for t in worksheet.tables for row in t.rows for c in row.cells), phrase
assert (ROOT / "reports/worksheet-render-final-v2.pdf").exists()
print("VALID: 8 operations, 36 cases, 36 PASS, 120 measured latency samples, worksheet tables and evidence")
