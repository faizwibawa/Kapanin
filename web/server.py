"""Local Kapanin simulation website. Run with the kapanin-analysis Conda env."""

from __future__ import annotations

import csv
import gzip
from calendar import monthrange
from datetime import date, timedelta
from functools import lru_cache
import json
import os
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import joblib
import numpy as np
import pandas as pd


ROOT = Path(__file__).resolve().parents[1]
WEB = Path(__file__).resolve().parent
OUTPUT = ROOT / "outputs" / "main"
ARTIFACT = joblib.load(OUTPUT / "simulated_discount_tlearner.joblib")
MANIFEST = json.loads((OUTPUT / "run_manifest.json").read_text(encoding="utf-8"))
if MANIFEST["discount_experiment"]["real_store_validated"]:
    raise RuntimeError("This website is designed for the simulation experiment only")


def read_csv(path: Path) -> list[dict]:
    with path.open(newline="", encoding="utf-8") as handle:
        return list(csv.DictReader(handle))


PRODUCTS = {row["product_id"]: row for row in read_csv(ROOT / "data/store_1/products.csv")}
DECISIONS = read_csv(OUTPUT / "simulated_discount_decisions.csv")
SCORECARD = read_csv(OUTPUT / "simulated_discount_policy_scorecard.csv")
LATEST_DATE = DECISIONS[0]["date"]
TEST_START = date.fromisoformat(MANIFEST["discount_experiment"]["test_start"])
TEST_END = date.fromisoformat(LATEST_DATE)
with gzip.open(OUTPUT / "simulated_product_day.csv.gz", "rt", newline="", encoding="utf-8") as handle:
    period_rows = {}
    EXPERIMENT_START = LATEST_DATE
    for row in csv.DictReader(handle):
        EXPERIMENT_START = min(EXPERIMENT_START, row["date"])
        if TEST_START.isoformat() <= row["date"] <= LATEST_DATE:
            period_rows.setdefault(row["date"], {})[row["product_id"]] = row
latest_rows = period_rows[LATEST_DATE]
if len(latest_rows) != len(DECISIONS):
    raise RuntimeError("Model input rows and exported decisions do not match")


def public_product(row: dict) -> dict:
    source = PRODUCTS[row["product_id"]]
    return {
        "product_id": row["product_id"],
        "name": source["product_name"],
        "sku": source["sku"],
        "category": row["category"],
        "date": row["date"],
        "list_price": int(row["list_price"]),
        "unit_cost": int(row["unit_cost"]),
        "stock_open": int(row["stock_open"]),
        "days_to_expiry": int(row["days_to_expiry"]),
        "recommended_discount_pct": int(row["recommended_discount_pct"]),
        "expected_profit_no_discount": round(float(row["expected_profit_no_discount"])),
        "expected_profit_recommended": round(float(row["expected_profit_recommended"])),
        "expected_incremental_profit": round(float(row["expected_incremental_profit"])),
    }


PRODUCT_LIST = [public_product(row) for row in DECISIONS]
PRODUCT_BY_ID = {row["product_id"]: row for row in PRODUCT_LIST}


def recommend(product_id: str, stock: int, expiry: int, overrides: dict | None = None, snapshot: str = LATEST_DATE) -> dict:
    source = period_rows[snapshot][product_id].copy()
    if overrides:
        source.update(overrides)
    source["stock_open"] = stock
    source["days_to_expiry"] = expiry
    source["margin_rate"] = (float(source["list_price"]) - float(source["unit_cost"])) / float(source["list_price"])
    category = pd.get_dummies(pd.Series([source["category"]]), prefix="category", dtype=float)
    category = category.reindex(columns=ARTIFACT["category_dummy_columns"], fill_value=0)
    numeric = [float(source[column] == "True") if column == "is_seasonal" else float(source[column])
               for column in ARTIFACT["numeric_features"]]
    features = np.asarray([numeric + category.iloc[0].tolist()], dtype=float)
    price = float(source["list_price"])
    cost = float(source["unit_cost"])
    disposal_weight = 1.0 if expiry <= 1 else 0.6 if expiry <= 3 else 0.2 if expiry <= 7 else 0.0
    options = []
    for rate in ARTIFACT["discount_options"]:
        rate = int(rate)
        margin = price * (1 - rate / 100) - cost
        feasible = margin >= price * ARTIFACT["minimum_margin_on_list_price"]
        units = float(np.clip(ARTIFACT["models_by_discount_pct"][rate].predict(features)[0], 0, stock))
        sales_margin = units * margin
        leftover_cost = (stock - units) * cost * disposal_weight
        profit = sales_margin - leftover_cost
        options.append({
            "discount_pct": rate,
            "predicted_units": round(units, 2),
            "expected_profit": round(profit),
            "unit_margin": round(margin, 2),
            "discount_price": round(price * (1 - rate / 100), 2),
            "sales_margin": round(sales_margin, 2),
            "leftover_units": round(stock - units, 2),
            "leftover_cost": round(leftover_cost, 2),
            "feasible": bool(feasible),
        })
    if not options[0]["feasible"]:
        raise ValueError("Harga produk tidak memenuhi batas margin minimum")
    winner = max((option for option in options if option["feasible"]), key=lambda option: option["expected_profit"])
    return {
        "product": {**PRODUCT_BY_ID[product_id], "date": snapshot},
        "scenario": {"stock_open": stock, "days_to_expiry": expiry},
        "recommended_discount_pct": winner["discount_pct"],
        "expected_incremental_profit": winner["expected_profit"] - options[0]["expected_profit"],
        "options": options,
        "minimum_margin_pct": 100 * ARTIFACT["minimum_margin_on_list_price"],
        "minimum_unit_margin": round(price * ARTIFACT["minimum_margin_on_list_price"], 2),
        "disposal_weight_pct": 100 * disposal_weight,
        "source": "simulated_randomized_experiment_only",
        "real_store_validated": False,
    }


def period_bounds(anchor: date, granularity: str) -> tuple[date, date]:
    if not TEST_START <= anchor <= TEST_END:
        raise ValueError("Pilih tanggal dalam periode data uji.")
    if granularity == "day":
        return anchor, anchor
    if granularity == "week":
        monday = anchor - timedelta(days=anchor.weekday())
        return max(TEST_START, monday), min(TEST_END, monday + timedelta(days=6))
    if granularity == "month":
        first = anchor.replace(day=1)
        last = anchor.replace(day=monthrange(anchor.year, anchor.month)[1])
        return max(TEST_START, first), min(TEST_END, last)
    raise ValueError("Periode harus hari, minggu, atau bulan.")


def predict_options(frame: pd.DataFrame, rates: np.ndarray) -> tuple:
    numeric = frame[ARTIFACT["numeric_features"]].copy()
    numeric["is_seasonal"] = numeric["is_seasonal"].eq("True")
    dummy = pd.get_dummies(frame["category"], prefix="category", dtype=float)
    dummy = dummy.reindex(columns=ARTIFACT["category_dummy_columns"], fill_value=0)
    features = np.column_stack([numeric.to_numpy(dtype=float), dummy.to_numpy(dtype=float)])
    stock, price, cost, expiry = (
        frame[column].to_numpy(dtype=float)
        for column in ("stock_open", "list_price", "unit_cost", "days_to_expiry")
    )
    margins = price[:, None] * (1 - rates[None, :] / 100) - cost[:, None]
    feasible = margins >= price[:, None] * ARTIFACT["minimum_margin_on_list_price"]
    weights = np.select([expiry <= 1, expiry <= 3, expiry <= 7], [1., .6, .2])
    units = np.column_stack([
        np.clip(ARTIFACT["models_by_discount_pct"][int(rate)].predict(features), 0, stock)
        for rate in rates
    ])
    profit = units * margins - (stock[:, None] - units) * cost[:, None] * weights[:, None]
    return stock, expiry, feasible, units, profit


def calendar_features(day: date) -> dict:
    angle = 2 * np.pi * day.isocalendar().week / 52.18
    return dict(month=day.month, day_of_week=day.weekday(), weekend=int(day.weekday() >= 5),
                week_sin=np.sin(angle), week_cos=np.cos(angle))


def promotion_opportunities(body: dict) -> list:
    if not isinstance(body, dict) or set(body) != {"date", "days", "products"}:
        raise ValueError("Kirim tanggal, jumlah hari, dan produk.")
    if not isinstance(body["date"], str):
        raise ValueError("Tanggal rencana tidak valid.")
    start = date.fromisoformat(body["date"])
    days, products = body["days"], body["products"]
    if type(days) is not int or not 1 <= days <= 7 or not isinstance(products, list) or len(products) > 20:
        raise ValueError("Batas simulasi tujuh hari dan 20 produk per permintaan.")
    rows = []
    for product in products:
        fields = {"product_id", "stock", "expiry", "price", "cost", "category"}
        if not isinstance(product, dict) or set(product) != fields:
            raise ValueError("Data produk belum lengkap.")
        source_id = product["product_id"]
        if not isinstance(source_id, str) or source_id not in latest_rows:
            raise ValueError("Produk belum didukung model.")
        stock, expiry, price, cost, category = (product[key] for key in ("stock", "expiry", "price", "cost", "category"))
        if type(stock) is not int or not 1 <= stock <= 10000 or type(expiry) is not int or not 0 <= expiry <= 365:
            raise ValueError("Stok atau sisa umur simpan di luar batas model.")
        if any(type(value) not in (int, float) or not 0 <= value <= 10**10 for value in (price, cost)) or price == 0:
            raise ValueError("Harga atau modal di luar batas model.")
        if not isinstance(category, str) or "category_" + category not in ARTIFACT["category_dummy_columns"]:
            continue
        for offset in range(min(days, expiry + 1)):
            day = start + timedelta(days=offset)
            rows.append(dict(latest_rows[source_id], date=day.isoformat(), category=category,
                             stock_open=stock, days_to_expiry=expiry - offset, list_price=price,
                             unit_cost=cost, margin_rate=(price - cost) / price, **calendar_features(day)))
    if not rows:
        return []
    rates = np.asarray(ARTIFACT["discount_options"], dtype=int)
    _, _, feasible, units, profit = predict_options(pd.DataFrame(rows), rates)
    actions = np.where(feasible, profit, -np.inf).argmax(axis=1)
    opportunities = {}
    for i, (row, action) in enumerate(zip(rows, actions)):
        if not feasible[i, 0] or action == 0:
            continue
        change = round(float(profit[i, action] - profit[i, 0]))
        product = row["product_id"]
        if change <= 0 or (product in opportunities and opportunities[product]["profit_gain"] >= change):
            continue
        rate = int(rates[action])
        opportunities[product] = dict(product_id=product, date=row["date"], discount_pct=rate,
            promo_price=round(row["list_price"] * (1 - rate / 100), 2),
            profit_gain=change, profit=round(float(profit[i, action])),
            units_gain=round(float(units[i, action] - units[i, 0]), 2))
    return sorted(opportunities.values(), key=lambda row: (-row["profit_gain"], row["date"], row["product_id"]))


@lru_cache(maxsize=48)
def analyze_period(start: date, end: date, category: str) -> dict:
    rows = [
        row for day, products in period_rows.items() if start.isoformat() <= day <= end.isoformat()
        for row in products.values() if not category or row["category"] == category
    ]
    rates = np.asarray(ARTIFACT["discount_options"], dtype=int)
    categories = sorted({row["category"] for row in latest_rows.values()})
    summary = dict(start=start.isoformat(), end=end.isoformat(), min_date=TEST_START.isoformat(),
                   max_date=LATEST_DATE, categories=categories, items=[], row_count=len(rows),
                   promotion_count=0, discount_counts={str(rate): 0 for rate in rates},
                   policy_profit={}, profit_delta=None, trend=[], category_breakdown=[])
    if not rows:
        return summary

    frame = pd.DataFrame(rows)
    stock, expiry, feasible, _, profit = predict_options(frame, rates)
    chosen = np.where(feasible, profit, -np.inf).argmax(axis=1)
    row_index = np.arange(len(rows))
    best_profit = profit[row_index, chosen]
    rule_rate = int(np.flatnonzero(rates == 10)[0])
    rule_applies = (expiry <= 3) & (stock > 2 * frame["base_units"].to_numpy(dtype=float)) & feasible[:, rule_rate]
    baseline = profit[:, 0]
    summary.update(
        discount_counts={str(rate): int(np.count_nonzero(chosen == i)) for i, rate in enumerate(rates)},
        promotion_count=int(np.count_nonzero(rates[chosen] > 0)),
        policy_profit={"no_discount": round(float(baseline.mean())),
                       "simple_expiry_rule": round(float(np.where(rule_applies, profit[:, rule_rate], baseline).mean())),
                       "t_learner": round(float(best_profit.mean()))},
        profit_delta=round(float((best_profit - baseline).mean())),
    )

    grouped = frame.assign(promo=rates[chosen] > 0, gain=best_profit - baseline)
    calendar = pd.to_datetime(grouped["date"])
    grouped["week"] = (calendar - pd.to_timedelta(calendar.dt.dayofweek, unit="D")).dt.strftime("%Y-%m-%d")
    for key, field in (("week", "trend"), ("category", "category_breakdown")):
        summary[field] = [
            dict(label=label, evaluated=len(group), promotions=int(group["promo"].sum()),
                 gain=round(float(group["gain"].mean())))
            for label, group in grouped.groupby(key)
        ]

    best_days = {}
    promo_days = {}
    for row, action, normal, selected in zip(rows, chosen, baseline, best_profit):
        product = row["product_id"]
        gain = float(selected - normal)
        promo_days[product] = promo_days.get(product, 0) + int(rates[action] > 0)
        if product not in best_days or gain > best_days[product]["expected_incremental_profit"]:
            best_days[product] = dict(row, recommended_discount_pct=int(rates[action]),
                                     expected_profit_no_discount=normal, expected_profit_recommended=selected,
                                     expected_incremental_profit=gain)
    ranked = sorted(best_days.values(), key=lambda row: (-row["expected_incremental_profit"], row["product_id"]))
    summary["items"] = [{**public_product(row), "promo_days": promo_days[row["product_id"]]} for row in ranked]
    return summary


class Handler(BaseHTTPRequestHandler):
    def send_json(self, payload: object, status: HTTPStatus = HTTPStatus.OK) -> None:
        data = json.dumps(payload, ensure_ascii=False, allow_nan=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path == "/health":
            self.send_json({"status": "ok"})
            return
        if parsed.path == "/api/model-period":
            query = parse_qs(parsed.query, keep_blank_values=True)
            try:
                anchor = date.fromisoformat(query.get("date", [LATEST_DATE])[0])
                category = query.get("category", [""])[0][:100]
                start, end = period_bounds(anchor, query.get("period", ["day"])[0])
                self.send_json(analyze_period(start, end, category))
            except ValueError as error:
                self.send_json({"error": str(error)}, HTTPStatus.BAD_REQUEST)
            return
        if parsed.path == "/api/overview":
            test = {row["policy"]: row for row in SCORECARD if row["split"] == "test"}
            self.send_json({
                "as_of": LATEST_DATE,
                "product_count": len(PRODUCT_LIST),
                "promotion_count": sum(row["recommended_discount_pct"] > 0 for row in PRODUCT_LIST),
                "categories": sorted({row["category"] for row in PRODUCT_LIST}),
                "discount_counts": {str(rate): sum(row["recommended_discount_pct"] == rate for row in PRODUCT_LIST) for rate in (0, 5, 10, 15)},
                "test_policy_profit": {name: round(float(row["oracle_mean_profit"])) for name, row in test.items()},
                "experiment": {
                    key: MANIFEST["discount_experiment"][key]
                    for key in ("selected_products", "product_days", "train_end_exclusive",
                                "validation_end_inclusive", "test_start")
                },
                "feature_start": EXPERIMENT_START,
                "ips_delta": round(MANIFEST["discount_experiment"]["test_ips_delta_tlearner_vs_none"]),
                "ips_ci": [round(value) for value in MANIFEST["discount_experiment"]["test_ips_delta_ci_95"]],
                "source": "simulated_randomized_experiment_only",
                "real_store_validated": False,
            })
            return
        if parsed.path == "/api/products":
            query = parse_qs(parsed.query)
            search = query.get("q", [""])[0].strip().casefold()[:100]
            category = query.get("category", [""])[0]
            rows = [row for row in PRODUCT_LIST if (not search or search in (row["name"] + " " + row["product_id"] + " " + row["sku"]).casefold()) and (not category or row["category"] == category)]
            rows.sort(key=lambda row: row["expected_incremental_profit"], reverse=True)
            self.send_json({"total": len(rows), "items": rows})
            return
        erp_pages = {"/erp", "/erp/kasir", "/erp/transaksi", "/erp/barang", "/erp/promosi", "/erp/model"}
        if parsed.path in erp_pages or parsed.path in ("/erp.js", "/erp.css", "/lab", "/", "/index.html", "/app.js", "/style.css"):
            filename = "erp.html" if parsed.path in erp_pages else {"/": "erp.html" if os.getenv("KAPANIN_ERP") == "1" else "index.html", "/lab": "index.html"}.get(parsed.path, parsed.path.lstrip("/"))
            path = WEB / filename
            data = path.read_bytes()
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8"}[path.suffix])
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        self.send_error(HTTPStatus.NOT_FOUND)

    def do_POST(self) -> None:
        path = urlparse(self.path).path
        erp = path == "/api/erp-scenario"
        if path not in ("/api/erp-scenario", "/api/recommend", "/api/promotion-opportunities"):
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length < 1 or length > 4096:
                raise ValueError("Ukuran request tidak valid")
            body = json.loads(self.rfile.read(length))
            if path == "/api/promotion-opportunities":
                self.send_json({"items": promotion_opportunities(body)})
                return
            fields = {"product_id", "stock_open", "days_to_expiry"}
            if erp:
                fields.update(("list_price", "unit_cost", "category", "date"))
                if isinstance(body, dict) and "compare_days" in body:
                    fields.add("compare_days")
            elif isinstance(body, dict) and "date" in body:
                fields.add("date")
            if not isinstance(body, dict) or set(body) != fields:
                raise ValueError("Kirim product_id, stock_open, dan days_to_expiry")
            product_id = body["product_id"]
            snapshot = LATEST_DATE if erp else body.get("date", LATEST_DATE)
            if not isinstance(snapshot, str) or snapshot not in period_rows:
                raise ValueError("Tidak ada snapshot simulasi untuk tanggal ini.")
            if not isinstance(product_id, str) or product_id not in period_rows[snapshot]:
                raise ValueError("Produk tidak tersedia dalam eksperimen simulasi")
            stock, expiry = body["stock_open"], body["days_to_expiry"]
            if any(type(value) is not int for value in (stock, expiry)) or not 0 <= stock <= 10000 or not 0 <= expiry <= 365:
                raise ValueError("Stok harus 0–10000 dan hari menuju kedaluwarsa 0–365")
            overrides = None
            if erp:
                price, cost = body["list_price"], body["unit_cost"]
                if any(type(v) not in (int, float) or not 0 <= v <= 10**10 for v in (price, cost)) or price == 0:
                    raise ValueError("Harga atau modal tidak valid")
                if not isinstance(body["category"], str) or "category_" + body["category"] not in ARTIFACT["category_dummy_columns"]:
                    raise ValueError("Kategori belum didukung oleh model.")
                if not isinstance(body["date"], str):
                    raise ValueError("Tanggal tidak valid")
                day = date.fromisoformat(body["date"])
                count = body.get("compare_days", 1)
                if type(count) is not int or not 1 <= count <= min(7, expiry + 1):
                    raise ValueError("Perbandingan tanggal maksimal tujuh hari dan berakhir saat kedaluwarsa.")
                comparisons = []
                for offset in range(count):
                    candidate = day + timedelta(days=offset)
                    overrides = dict(list_price=price, unit_cost=cost, category=body["category"], **calendar_features(candidate))
                    scenario = recommend(product_id, stock, expiry-offset, overrides)
                    if offset == 0:
                        result = scenario
                    comparisons.append(dict(date=candidate.isoformat(), gain=scenario["expected_incremental_profit"],
                                            discount_pct=scenario["recommended_discount_pct"]))
                result["timing"] = {**max(comparisons, key=lambda row: row["gain"]), "days_compared": count}
            else:
                result = recommend(product_id, stock, expiry, snapshot=snapshot)
            if erp:
                result.pop("product")
                result["scenario"].update({key: body[key] for key in ("product_id", "list_price", "unit_cost", "category", "date")})
            self.send_json(result)
        except (ValueError, OverflowError) as error:
            self.send_json({"error": str(error)}, HTTPStatus.BAD_REQUEST)


if __name__ == "__main__":
    port = int(os.environ.get("KAPANIN_WEB_PORT", "8000"))
    host = os.environ.get("KAPANIN_WEB_HOST", "127.0.0.1")
    print(f"Kapanin simulation website: http://{host}:{port}")
    ThreadingHTTPServer((host, port), Handler).serve_forever()
