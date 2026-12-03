import json
import os
import sys
import threading
from datetime import datetime, timezone
from http.server import ThreadingHTTPServer
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "web"))
sys.path.insert(0, str(ROOT / "software-testing/scripts"))
from server import Handler  # noqa: E402


@pytest.fixture(scope="session")
def api_url():
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield f"http://127.0.0.1:{server.server_port}"
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=2)


def pytest_runtest_setup(item):
    if item.nodeid.split("[")[-1].startswith("TC-"):
        item._formal_started = datetime.now(timezone.utc)


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item, call):
    outcome = yield
    report = outcome.get_result()
    if report.when != "call" or not hasattr(item, "_formal_started"):
        return
    path = os.environ.get("KAPANIN_FORMAL_LOG")
    if not path:
        return
    ended = datetime.now(timezone.utc)
    status = "PASS" if report.passed else "SKIPPED" if report.skipped else "FAIL"
    case_id = item.callspec.id
    record = {
        "test_case_id": case_id,
        "start_utc": item._formal_started.isoformat(),
        "end_utc": ended.isoformat(),
        "duration_seconds": (ended - item._formal_started).total_seconds(),
        "status": status,
        "actual": "Sesuai ekspektasi" if report.passed else str(report.longrepr)[:1000],
    }
    with open(path, "a", encoding="utf-8") as file:
        file.write(json.dumps(record, ensure_ascii=False) + "\n")
