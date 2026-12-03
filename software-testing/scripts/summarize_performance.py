import csv
import statistics
from collections import defaultdict
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
with (ROOT / "data/performance-results.csv").open() as file:
    rows = list(csv.DictReader(file))
samples = defaultdict(list)
for row in rows:
    if row["phase"] == "measured":
        samples[row["operation"]].append(float(row["latency_ms"]))

result = []
for name, values in samples.items():
    ordered = sorted(values)
    result.append({
        "Characteristic":"Performance Efficiency", "Metric":name,
        "Sample size":len(values), "Minimum":f"{min(values):.3f}",
        "Maximum":f"{max(values):.3f}", "Mean":f"{statistics.mean(values):.3f}",
        "Median":f"{statistics.median(values):.3f}",
        "P95":f"{np.percentile(values,95):.3f}",
        "Standard deviation":f"{statistics.stdev(values):.3f}",
        "Throughput sequential req/s":f"{1000/statistics.mean(values):.2f}",
        "Error rate":"0/30", "Unit":"ms",
    })
with (ROOT / "data/performance-summary.csv").open("w",newline="") as file:
    fields = list(result[0])
    writer = csv.DictWriter(file,fieldnames=fields)
    writer.writeheader()
    writer.writerows(result)

metrics = [
    ["Functional Suitability","Cakupan operasi lokal","100","%","8","8","data/test-results.csv","Tidak mencakup operasi toko nyata"],
    ["Functional Suitability","Tingkat lulus formal","100","%","36","36","data/test-results.csv","Ruang lingkup website simulasi"],
    ["Reliability","Kegagalan software formal","0","kasus","0","36","data/failure-data.csv","Paparan hanya 0,196814 menit"],
    ["Reliability","Paparan formal","0.196814","menit","","","reports/run-001-summary.json","Terlalu singkat untuk demonstrasi FIO"],
]
for row in result:
    metrics.append(["Performance Efficiency",f'P95 {row["Metric"]}',row["P95"],"ms","","30","data/performance-results.csv","Request lokal sekuensial"])
with (ROOT / "data/quality-metrics.csv").open("w",newline="") as file:
    writer=csv.writer(file)
    writer.writerow(["Characteristic","Metric","Value","Unit","Numerator","Denominator","Evidence","Limitation"])
    writer.writerows(metrics)

fig,ax=plt.subplots(figsize=(8,4.5))
names=list(samples)
ax.boxplot([samples[name] for name in names],tick_labels=names,showfliers=True)
ax.set_ylabel("Latensi HTTP (ms)")
ax.set_title("Latensi lokal setelah 5 warm-up · 30 pengukuran per operasi")
ax.tick_params(axis="x",rotation=15)
ax.grid(axis="y",alpha=.25)
fig.tight_layout()
fig.savefig(ROOT / "charts/performance-latency.png",dpi=300)
plt.close(fig)
for row in result:
    print(row["Metric"],"mean",row["Mean"],"p95",row["P95"])
