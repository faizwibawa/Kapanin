"""Sequential local HTTP measurements with five warm-ups per operation."""
import csv
import json
import statistics
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT.parent / "web"))
from server import PRODUCT_LIST
BASE = "http://127.0.0.1:8000"
first = PRODUCT_LIST[0]
payload = json.dumps({"product_id":first["product_id"],"stock_open":first["stock_open"],"days_to_expiry":first["days_to_expiry"]}).encode()
OPERATIONS = [
    ("Halaman utama", "/", None),
    ("Ringkasan API", "/api/overview", None),
    ("Daftar produk API", "/api/products", None),
    ("Inferensi rekomendasi API", "/api/recommend", payload),
]


def measure(name, path, body, iteration, phase):
    request = Request(BASE + path, data=body, headers={"Content-Type":"application/json"} if body else {})
    started = datetime.now(timezone.utc).isoformat()
    before = time.perf_counter_ns()
    with urlopen(request, timeout=30) as response:
        status = response.status
        response.read()
    duration = (time.perf_counter_ns() - before) / 1_000_000
    return [name, phase, iteration, started, status, f"{duration:.6f}"]


def main():
    rows = []
    for name, path, body in OPERATIONS:
        for iteration in range(1, 36):
            rows.append(measure(name,path,body,iteration,"warmup" if iteration <= 5 else "measured"))
    target = ROOT / "data/performance-results.csv"
    with target.open("w",newline="") as file:
        writer = csv.writer(file)
        writer.writerow(["operation","phase","iteration","start_utc","status","latency_ms"])
        writer.writerows(rows)
    for name, *_ in OPERATIONS:
        sample = [float(row[-1]) for row in rows if row[0] == name and row[1] == "measured"]
        ordered = sorted(sample)
        p95 = ordered[28] + 0.55 * (ordered[29]-ordered[28])  # linear interpolation for n=30
        print(name, "n=30", "min",min(sample),"max",max(sample),"mean",statistics.mean(sample),"median",statistics.median(sample),"p95",p95,"stdev",statistics.stdev(sample),"throughput",1000/statistics.mean(sample))


if __name__ == "__main__":
    main()
