"""Thirty-six formal Modul 11 cases, mapped one-to-one to the case catalog."""
import json
import math
import os
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import Request, urlopen

import pytest

from case_catalog import ROWS
from server import ARTIFACT, DECISIONS, LATEST_DATE, MANIFEST, PRODUCT_LIST, SCORECARD, recommend

EVIDENCE = Path(__file__).resolve().parents[1] / "evidence"
EVIDENCE.mkdir(exist_ok=True)
FIRST = PRODUCT_LIST[0]
BROWSER_PATH = os.environ.get("KAPANIN_BROWSER_PATH", "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser")


def get(base, path):
    with urlopen(base + path, timeout=15) as response:
        return response.status, response.headers, response.read()


def post(base, data):
    payload = json.dumps(data).encode("utf-8")
    req = Request(base + "/api/recommend", payload, {"Content-Type": "application/json"})
    try:
        with urlopen(req, timeout=15) as response:
            return response.status, json.load(response)
    except HTTPError as error:
        return error.code, json.load(error)


def scenario(**changes):
    return {"product_id": FIRST["product_id"], "stock_open": FIRST["stock_open"], "days_to_expiry": FIRST["days_to_expiry"]} | changes


@pytest.mark.parametrize("case", ROWS, ids=[f"TC-{row[0]:03d}" for row in ROWS])
def test_formal_case(case, api_url):
    n = case[0]
    if n == 1:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(headless=True, executable_path=BROWSER_PATH)
            page = browser.new_page(viewport={"width": 1440, "height": 900})
            try:
                page.goto(api_url + "/", wait_until="networkidle")
                assert "Kapanin" in page.title()
                assert page.locator("#stats .stat").count() == 4
                page.screenshot(path=str(EVIDENCE / "TC-001-dashboard.png"), full_page=True)
            finally:
                browser.close()
    elif n == 2:
        root = get(api_url, "/")
        alias = get(api_url, "/index.html")
        assert root[0] == alias[0] == 200 and root[2] == alias[2]
    elif n == 3:
        status, headers, body = get(api_url, "/app.js")
        assert status == 200 and "javascript" in headers["Content-Type"] and b"/api/recommend" in body
    elif n == 4:
        status, headers, body = get(api_url, "/style.css")
        assert status == 200 and "css" in headers["Content-Type"] and b"@media" in body
    elif n in range(5, 10):
        overview = json.loads(get(api_url, "/api/overview")[2])
        if n == 5:
            assert overview["as_of"] == LATEST_DATE == "2026-09-30"
        elif n == 6:
            assert overview["product_count"] == len(DECISIONS) == 80
            assert overview["promotion_count"] == sum(int(row["recommended_discount_pct"]) > 0 for row in DECISIONS)
        elif n == 7:
            assert overview["categories"] == sorted({row["category"] for row in PRODUCT_LIST})
        elif n == 8:
            assert set(overview["discount_counts"]) == {"0", "5", "10", "15"}
            assert sum(overview["discount_counts"].values()) == 80
            assert all(overview["discount_counts"][str(rate)] == sum(row["recommended_discount_pct"] == rate for row in PRODUCT_LIST) for rate in (0,5,10,15))
        else:
            score = {row["policy"]: round(float(row["oracle_mean_profit"])) for row in SCORECARD if row["split"] == "test"}
            assert overview["test_policy_profit"] == score
            assert overview["ips_delta"] == round(MANIFEST["discount_experiment"]["test_ips_delta_tlearner_vs_none"])
    elif n in range(10, 17):
        if n == 10:
            data = json.loads(get(api_url, "/api/products")[2])
            gains = [row["expected_incremental_profit"] for row in data["items"]]
            assert data["total"] == len(data["items"]) == 80 and gains == sorted(gains, reverse=True)
        elif n in (11, 12, 13, 14):
            key = {11:"name",12:"sku",13:"product_id",14:"name"}[n]
            term = FIRST[key].upper() if n == 14 else FIRST[key]
            data = json.loads(get(api_url, "/api/products?q=" + quote(term))[2])
            assert FIRST["product_id"] in {row["product_id"] for row in data["items"]}
        elif n == 15:
            data = json.loads(get(api_url, "/api/products?category=" + quote(FIRST["category"]))[2])
            assert data["total"] > 0 and all(row["category"] == FIRST["category"] for row in data["items"])
        else:
            data = json.loads(get(api_url, "/api/products?q=ZZZ_NO_MATCH_123")[2])
            assert data == {"total":0,"items":[]}
    elif n == 17:
        by_id = {row["product_id"]: row for row in DECISIONS}
        assert all(recommend(row["product_id"], row["stock_open"], row["days_to_expiry"])["recommended_discount_pct"] == int(by_id[row["product_id"]]["recommended_discount_pct"]) for row in PRODUCT_LIST)
    elif n == 18:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(headless=True, executable_path=BROWSER_PATH)
            page = browser.new_page(viewport={"width": 1440, "height": 900})
            try:
                page.goto(api_url + "/", wait_until="networkidle")
                page.locator("#product-rows button[data-id]").first.click()
                page.locator("#scenario-output .option-row").first.wait_for()
                assert page.locator("#scenario-output .option-row").count() == 4
                assert page.locator("#scenario-output .scenario-result").count() == 1
                page.screenshot(path=str(EVIDENCE / "TC-018-skenario.png"), full_page=True)
            finally:
                browser.close()
    elif n in range(19, 24):
        status, result = post(api_url, scenario())
        assert status == 200
        options = result["options"]
        if n == 19:
            assert [option["discount_pct"] for option in options] == [0,5,10,15]
        elif n == 20:
            assert result["recommended_discount_pct"] == max((option for option in options if option["feasible"]), key=lambda option:option["expected_profit"])["discount_pct"]
        elif n == 21:
            winner = next(option for option in options if option["discount_pct"] == result["recommended_discount_pct"])
            assert result["expected_incremental_profit"] == winner["expected_profit"] - options[0]["expected_profit"]
        elif n == 22:
            assert all(isinstance(option["predicted_units"], (float,int)) and math.isfinite(option["predicted_units"]) and math.isfinite(option["expected_profit"]) for option in options)
        else:
            assert result == post(api_url, scenario())[1]
    elif n in range(24, 29):
        if n == 24:
            result = post(api_url, scenario(stock_open=0))[1]
            assert all(option["predicted_units"] == 0 for option in result["options"])
        elif n == 25:
            status, result = post(api_url, scenario(stock_open=10000))
            assert status == 200 and result["scenario"]["stock_open"] == 10000
        elif n == 26:
            status, result = post(api_url, scenario(days_to_expiry=0))
            assert status == 200 and result["scenario"]["days_to_expiry"] == 0
        elif n == 27:
            status, result = post(api_url, scenario(days_to_expiry=365))
            assert status == 200 and result["scenario"]["days_to_expiry"] == 365
        else:
            zero = post(api_url, scenario(stock_open=0))[1]
            original = post(api_url, scenario())[1]
            assert any(a["predicted_units"] != b["predicted_units"] for a,b in zip(zero["options"], original["options"]))
    elif n == 29:
        req = Request(api_url + "/api/recommend", b"{bad", {"Content-Type":"application/json"})
        with pytest.raises(HTTPError) as error:
            urlopen(req)
        assert error.value.code == 400 and "error" in json.load(error.value)
    elif n == 30:
        assert post(api_url, {"product_id":FIRST["product_id"],"stock_open":1})[0] == 400
    elif n == 31:
        assert post(api_url, scenario(product_id="UNKNOWN"))[0] == 400
    elif n == 32:
        assert post(api_url, scenario(stock_open=-1))[0] == 400
        assert post(api_url, scenario(stock_open=10001))[0] == 400
    elif n == 33:
        found = False
        for product in PRODUCT_LIST:
            result = recommend(product["product_id"],product["stock_open"],product["days_to_expiry"])
            if any(not option["feasible"] for option in result["options"]):
                found = True
                assert next(option for option in result["options"] if option["discount_pct"] == result["recommended_discount_pct"])["feasible"]
        assert found
    elif n == 34:
        result = recommend(FIRST["product_id"], FIRST["stock_open"], FIRST["days_to_expiry"])
        winner = next(option for option in result["options"] if option["discount_pct"] == result["recommended_discount_pct"])
        assert winner["unit_margin"] >= round(FIRST["list_price"] * ARTIFACT["minimum_margin_on_list_price"])
    elif n == 35:
        result = post(api_url, scenario(stock_open=3))[1]
        assert all(0 <= option["predicted_units"] <= 3 for option in result["options"])
    elif n == 36:
        overview = json.loads(get(api_url, "/api/overview")[2])
        result = post(api_url, scenario())[1]
        html = get(api_url, "/")[2]
        assert MANIFEST["discount_experiment"]["real_store_validated"] is False
        assert overview["real_store_validated"] is False and result["real_store_validated"] is False
        assert b"simulasi" in html.lower()
    else:
        raise AssertionError(f"Unmapped formal case {n}")
