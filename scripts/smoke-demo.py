"""Check the published demo contract over HTTP, locally or from another network."""
import argparse
import json
from urllib.error import HTTPError
from urllib.request import Request, urlopen


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base_url")
    args = parser.parse_args()
    base = args.base_url.rstrip("/")

    def request(path, payload=None):
        req = Request(base + path, data=None if payload is None else json.dumps(payload).encode(),
                      headers={"Content-Type": "application/json"} if payload is not None else {})
        try:
            with urlopen(req, timeout=10) as response:
                return response.status, response.read()
        except HTTPError as error:
            return error.code, error.read()

    status, page = request("/")
    assert status == 200 and b"Kapanin" in page
    print("DEMO-01 PASS dashboard HTML")
    status, body = request("/health")
    assert status == 200 and json.loads(body) == {"status": "ok"}
    status, body = request("/api/overview")
    overview = json.loads(body)
    assert status == 200 and overview["product_count"] == 80 and overview["real_store_validated"] is False
    print("DEMO-02 PASS health and simulation overview")
    status, body = request("/api/products")
    products = json.loads(body)["items"]
    assert status == 200 and len(products) == overview["product_count"]
    item = products[0]
    payload = {key: item[key] for key in ("product_id", "stock_open", "days_to_expiry")}
    status, body = request("/api/recommend", payload)
    result = json.loads(body)
    options = result["options"]
    assert status == 200 and result["real_store_validated"] is False
    assert [option["discount_pct"] for option in options] == [0, 5, 10, 15]
    assert all(0 <= option["predicted_units"] <= payload["stock_open"] for option in options)
    assert result["recommended_discount_pct"] == item["recommended_discount_pct"]
    assert any(option["feasible"] and option["discount_pct"] == result["recommended_discount_pct"] for option in options)
    print("DEMO-03 PASS inference and snapshot parity")
    status, body = request("/api/recommend", dict(payload, stock_open=-1))
    assert status == 400 and "error" in json.loads(body)
    status, body = request("/api/recommend", dict(payload, stock_open=0))
    assert status == 200 and all(option["predicted_units"] == 0 for option in json.loads(body)["options"])
    print("DEMO-04 PASS invalid input followed by valid zero-stock scenario")
    status, body = request("/app/")
    assert status == 200 and b'id="root"' in body
    print("DEMO-05 PASS react app served at /app/ with SPA root")
    status, body = request("/app")
    assert status in (200, 301, 302, 307, 308)
    print("DEMO-06 PASS /app without slash responds with redirect or content")


if __name__ == "__main__":
    main()
