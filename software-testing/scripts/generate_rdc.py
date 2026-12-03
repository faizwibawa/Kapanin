"""Module 11 charts from the first formal run; zero failures remain zero."""
import csv
import json
import math
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
CHARTS = ROOT / "charts"
CHARTS.mkdir(exist_ok=True)
summary = json.loads((ROOT / "reports/run-001-summary.json").read_text())
with (ROOT / "data/failure-data.csv").open() as file:
    failures = list(csv.DictReader(file))
minutes = summary["exposure_minutes"]
normalized = summary["normalized_exposure"]
alpha = beta = 0.1
gamma = 2
A = math.log(beta/(1-alpha))
B = math.log((1-beta)/alpha)
accept = lambda n: A/(1-gamma) - math.log(gamma)/(1-gamma)*n
reject = lambda n: B/(1-gamma) - math.log(gamma)/(1-gamma)*n


def finish(fig, filename):
    fig.tight_layout()
    fig.savefig(CHARTS / filename, dpi=300, bbox_inches="tight")
    plt.close(fig)


for name, measure, column, label in [
    ("failure-vs-time.png",minutes,"Measure (Minute)","Paparan pengujian aktual (menit)"),
    ("failure-vs-normalized-time.png",normalized,"Normalized Measure","Paparan ternormalisasi (menit / 15)"),
]:
    fig, ax = plt.subplots(figsize=(8,4.4))
    if failures:
        ax.step([0]+[float(row[column]) for row in failures],[0]+[int(row["Cumulative Failure Count"]) for row in failures],where="post",label="Kegagalan terkonfirmasi")
    ax.scatter([measure],[len(failures)],s=75,color="#166534",zorder=5,label="Akhir observasi")
    ax.set_xlim(0,max(measure*1.25,0.1))
    ax.set_ylim(-0.1,max(1,len(failures)+1))
    ax.set_xlabel(label)
    ax.set_ylabel("Kegagalan kumulatif")
    ax.set_title("Kegagalan selama pengujian formal")
    ax.grid(alpha=.25)
    ax.legend()
    finish(fig,name)

fig, ax = plt.subplots(figsize=(8,5.3))
n = np.linspace(0,7,200)
ax.plot([accept(v) for v in n],n,color="#166534",label="Batas Accept / Continue")
ax.plot([reject(v) for v in n],n,color="#b91c1c",label="Batas Reject / Continue")
ax.text(6.0,1.2,"ACCEPT",color="#166534",weight="bold")
ax.text(2.8,3.7,"CONTINUE",color="#9a6700",weight="bold")
ax.text(.3,6.0,"REJECT",color="#b91c1c",weight="bold")
if failures:
    ax.step([0]+[float(row["Normalized Measure"]) for row in failures],[0]+[int(row["Cumulative Failure Count"]) for row in failures],where="post",color="#1d4ed8",label="Data kegagalan")
ax.scatter([normalized],[len(failures)],s=90,color="#1d4ed8",zorder=6,label="Akhir observasi")
ax.set_xlim(0,8)
ax.set_ylim(-.1,7)
ax.set_xlabel("Paparan ternormalisasi (menit / 15)")
ax.set_ylabel("Kegagalan kumulatif")
ax.set_title("Reliability Demonstration Chart · α=β=0,10; γ=2")
ax.grid(alpha=.25)
ax.legend(loc="lower right")
finish(fig,"reliability-demonstration-chart.png")
print(f"A={A:.6f}; B={B:.6f}; T_accept(0)={accept(0):.6f}; T_reject(0)={reject(0):.6f}; endpoint=({normalized:.6f},{len(failures)})")
