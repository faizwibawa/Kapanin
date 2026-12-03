"""Model and HTTP handler checks without binding a network port."""

import io
import json
import unittest
from email.message import Message
from unittest.mock import Mock

from server import DECISIONS, Handler, recommend


def request(method, path, body=None):
    handler = Handler.__new__(Handler)
    handler.path = path
    handler.wfile = io.BytesIO()
    handler.rfile = io.BytesIO(json.dumps(body).encode() if body is not None else b"")
    handler.headers = Message()
    if body is not None:
        handler.headers["Content-Length"] = str(len(handler.rfile.getvalue()))
    handler.send_response = Mock()
    handler.send_header = Mock()
    handler.end_headers = Mock()
    handler.send_error = Mock()
    getattr(handler, "do_" + method)()
    return handler


class WebsiteTest(unittest.TestCase):
    def test_page_and_data(self):
        self.assertIn(b"Laboratorium Diskon", request("GET", "/").wfile.getvalue())
        overview = json.loads(request("GET", "/api/overview").wfile.getvalue())
        listing = json.loads(request("GET", "/api/products").wfile.getvalue())
        self.assertEqual(overview["product_count"], 80)
        self.assertFalse(overview["real_store_validated"])
        self.assertEqual(listing["total"], 80)
        self.assertEqual(json.loads(request("GET", "/api/products?q=nonexistent").wfile.getvalue())["total"], 0)

    def test_export_roundtrip_and_scenario(self):
        for row in DECISIONS:
            result = recommend(row["product_id"], int(row["stock_open"]), int(row["days_to_expiry"]))
            self.assertEqual(result["recommended_discount_pct"], int(row["recommended_discount_pct"]))
        row = DECISIONS[0]
        body = {"product_id": row["product_id"], "stock_open": int(row["stock_open"]), "days_to_expiry": int(row["days_to_expiry"])}
        original = json.loads(request("POST", "/api/recommend", body).wfile.getvalue())
        body["stock_open"] = 0
        changed = json.loads(request("POST", "/api/recommend", body).wfile.getvalue())
        self.assertEqual(len(original["options"]), 4)
        self.assertEqual(changed["scenario"]["stock_open"], 0)
        self.assertTrue(all(option["predicted_units"] == 0 for option in changed["options"]))

    def test_invalid_input(self):
        body = {"product_id": DECISIONS[0]["product_id"], "stock_open": -1, "days_to_expiry": 1}
        handler = request("POST", "/api/recommend", body)
        handler.send_response.assert_called_once_with(400)
        self.assertIn("error", json.loads(handler.wfile.getvalue()))


if __name__ == "__main__":
    unittest.main()
