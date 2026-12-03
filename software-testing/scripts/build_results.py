"""Reconcile predeclared cases with the immutable first formal run."""
import csv
import json
import subprocess
from collections import Counter
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RUN = ROOT / "reports/formal-run-001.jsonl"


def write_csv(path, rows, fields):
    with (ROOT / path).open("w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, fieldnames=fields)
        writer.writeheader()
        writer.writerows(rows)


def main():
    records = [json.loads(line) for line in RUN.read_text().splitlines()]
    cases_path = ROOT / "data/test-cases.csv"
    with cases_path.open(newline="", encoding="utf-8") as file:
        cases = list(csv.DictReader(file))
    by_id = {record["test_case_id"]: record for record in records}
    assert len(by_id) == len(records) == len(cases) == 36
    git_hash = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT.parent, text=True).strip()
    git_status = subprocess.check_output(["git", "status", "--short"], cwd=ROOT.parent, text=True).strip()
    (ROOT / "reports/run-001-metadata.json").write_text(json.dumps({"run_id":"RUN-001","git_commit":git_hash,"working_tree_clean":not bool(git_status),"working_tree_status":git_status,"environment":"macOS 26.2; Python 3.13.5; Brave headless; local ThreadingHTTPServer"},indent=2)+"\n")
    results = []
    for case in cases:
        record = by_id[case["Test Case ID"]]
        evidence = "reports/formal-run-001.xml; evidence/formal-run-001.log"
        if case["Test Case ID"] == "TC-001":
            evidence += "; evidence/TC-001-dashboard.png"
        elif case["Test Case ID"] == "TC-018":
            evidence += "; evidence/TC-018-skenario.png"
        case["Actual result"] = record["actual"]
        case["Execution status"] = record["status"]
        case["Duration"] = f'{record["duration_seconds"]:.6f} s'
        case["Evidence reference"] = evidence
        results.append({
            "Run ID":"RUN-001", "Git commit":git_hash, "Test Case ID":case["Test Case ID"],
            "Start UTC":record["start_utc"], "End UTC":record["end_utc"],
            "Duration seconds":f'{record["duration_seconds"]:.6f}',
            "Expected result":case["Expected result"], "Actual result":record["actual"],
            "Status":record["status"], "Error message":"" if record["status"] == "PASS" else record["actual"],
            "Evidence":evidence,
        })
    write_csv("data/test-cases.csv",cases,list(cases[0]))
    write_csv("data/test-results.csv",results,list(results[0]))
    first = datetime.fromisoformat(records[0]["start_utc"])
    last = datetime.fromisoformat(records[-1]["end_utc"])
    exposure = (last-first).total_seconds()/60
    failures = []
    for record in records:
        if record["status"] == "FAIL":
            minutes = (datetime.fromisoformat(record["end_utc"])-first).total_seconds()/60
            failures.append({"Failure Number":len(failures)+1,"Cumulative Failure Count":len(failures)+1,"Measure (Minute)":f"{minutes:.6f}","Normalized Measure":f"{minutes/15:.8f}","Test Case ID":record["test_case_id"]})
    write_csv("data/failure-data.csv",failures,["Failure Number","Cumulative Failure Count","Measure (Minute)","Normalized Measure","Test Case ID"])
    write_csv("data/defects.csv",[],["Defect ID","Test Case ID","Description","Expected Result","Actual Result","Severity","Reproduction Steps","Evidence","Recommendation"])
    counts = Counter(record["status"] for record in records)
    (ROOT / "reports/run-001-summary.json").write_text(json.dumps({"run_id":"RUN-001","planned":36,"executed":counts["PASS"]+counts["FAIL"],"passed":counts["PASS"],"failed":counts["FAIL"],"blocked":counts["BLOCKED"],"skipped":counts["SKIPPED"],"not_executed":36-len(records),"start_utc":records[0]["start_utc"],"end_utc":records[-1]["end_utc"],"exposure_minutes":exposure,"normalized_exposure":exposure/15},indent=2)+"\n")
    print(f"Run 001: {counts}; exposure {exposure:.6f} minutes")


if __name__ == "__main__":
    main()
