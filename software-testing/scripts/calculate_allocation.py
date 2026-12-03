"""Deterministic Modul 11 operational-profile allocation."""
from __future__ import annotations

import csv
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OPERATIONS = [
    ("OP-01", "Membuka halaman dan aset website", "Normal", "Pengguna", 8),
    ("OP-02", "Melihat ringkasan eksperimen", "Normal", "Pengguna", 12),
    ("OP-03", "Menelusuri dan memfilter produk", "Normal", "Pengguna", 18),
    ("OP-04", "Menghasilkan rekomendasi model", "Normal", "Pengguna", 17),
    ("OP-05", "Mengubah parameter skenario", "Normal/batas", "Pengguna", 10),
    ("OP-06", "Menangani permintaan tidak valid", "Input tidak valid", "Pengguna", 8),
    ("OP-07", "Menerapkan batas margin dan stok", "Normal/batas", "Sistem", 6),
    ("OP-08", "Menampilkan asal dan batas validasi model", "Normal", "Sistem", 1),
]


def allocate():
    total_cases = 120 * 3 // 10
    threshold = 0.5 / total_cases
    total_weight = sum(op[4] for op in OPERATIONS)
    probabilities = [op[4] / total_weight for op in OPERATIONS]
    below = [p < threshold for p in probabilities]
    allocations = [1] * len(OPERATIONS)
    eligible = [i for i, is_below in enumerate(below) if not is_below]
    remaining = total_cases - len(OPERATIONS)
    eligible_weight = sum(OPERATIONS[i][4] for i in eligible)
    quotas = {i: remaining * OPERATIONS[i][4] / eligible_weight for i in eligible}
    for i in eligible:
        allocations[i] += int(quotas[i])
    left = total_cases - sum(allocations)
    for i in sorted(eligible, key=lambda i: (-(quotas[i] - int(quotas[i])), i))[:left]:
        allocations[i] += 1
    assert sum(allocations) == total_cases
    assert abs(sum(probabilities) - 1) < 1e-12
    assert all(a >= 1 for a in allocations)
    assert all(allocations[i] == 1 for i, low in enumerate(below) if low)
    return total_cases, threshold, probabilities, allocations


def main():
    total, threshold, probabilities, allocations = allocate()
    (ROOT / "data").mkdir(exist_ok=True)
    with (ROOT / "data/operational-profile.csv").open("w", newline="") as file:
        writer = csv.writer(file)
        writer.writerow(["Operation ID", "Operation Mode", "Initiator Mode", "Operation List", "Occurrence Rate", "Occurrence Probabilities", "Occurrence Rate / Occurrence Probabilities"])
        for op, probability in zip(OPERATIONS, probabilities):
            writer.writerow([op[0], op[2], op[3], op[1], op[4], f"{probability:.10f}", f"{op[4]} / {probability:.5f}"])
    with (ROOT / "data/test-case-allocation.csv").open("w", newline="") as file:
        writer = csv.writer(file)
        writer.writerow(["No.", "Operation ID", "Operations", "Occurrence Rate", "Occurrence Probabilities", "Number of Test Cases"])
        for i, (op, probability, allocation) in enumerate(zip(OPERATIONS, probabilities, allocations), 1):
            writer.writerow([i, op[0], op[1], op[4], f"{probability:.10f}", allocation])
        writer.writerow(["", "", "Total", sum(op[4] for op in OPERATIONS), "1.0000000000", total])
    print(f"Total={total}; threshold={threshold:.7f}; allocation={allocations}")


if __name__ == "__main__":
    main()
