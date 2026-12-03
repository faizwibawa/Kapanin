import os, uuid, json, subprocess
from urllib.request import urlopen, Request
from urllib.error import HTTPError
from urllib.parse import quote
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import secrets
import socket

root = Path(__file__).resolve().parents[1]
os.chdir(root)
project = "kapanin-erp-test-" + uuid.uuid4().hex[:10]
with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
base = f"http://127.0.0.1:{port}"
env = {
    **os.environ,
    "ERP_DB_PASSWORD": secrets.token_hex(24),
    "KAPANIN_HTTP_PORT": str(port),
    "KAPANIN_HTTP_BIND": "0.0.0.0",
    "KAPANIN_IMAGE_TAG": "erp-qa",
}
compose = [
    "docker",
    "compose",
    "-p",
    project,
    "-f",
    "compose.yaml",
    "-f",
    "compose.erp.yaml",
]


def api(path, method="GET", body=None, extra_headers=None):
    headers = {"Content-Type": "application/json", **(extra_headers or {})}
    try:
        with urlopen(
            Request(
                base + "/erp-api" + path,
                data=json.dumps(body).encode() if body is not None else None,
                method=method,
                headers=headers,
            )
        ) as r:
            return r.status, json.load(r)
    except HTTPError as e:
        return e.code, {}


def catalog():
    return api("/catalog")[1]


def edit_body(p):
    return {
        k: p[k]
        for k in (
            "name",
            "sku",
            "category",
            "cost",
            "price",
            "quantity",
            "expiry",
            "version",
        )
    }


def getitem(id):
    return next(p for p in catalog()["items"] if p["id"] == id)


def exercise():
    c = catalog()
    first = c["priorities"][0]
    orig = getitem(first["product_id"])
    assert len(c["items"]) == 6843 and len(c["priorities"]) == 3
    sku = "ERP-QA-" + uuid.uuid4().hex[:8]
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.environ.get("KAPANIN_BROWSER_PATH") or None,
            headless=True,
        )
        page = browser.new_page(viewport={"width": 1400, "height": 900})
        page.goto(base + "/erp/promosi")
        expect(page.locator(".priority")).to_have_count(3)
        expect(page.locator(".opportunity-row")).to_have_count(3)
        opportunity = page.locator(".opportunity-row").first
        expect(opportunity).to_contain_text("Keyakinan")
        expect(opportunity).to_contain_text("Diskon")
        offer_date = opportunity.get_by_role("button").get_attribute("data-offer-date")
        opportunity.get_by_role("button").click()
        with page.expect_response(
            lambda response: response.url.endswith("/api/erp-scenario")
        ) as compared:
            page.locator("#simulation button").click()
        assert (
            compared.value.ok
            and compared.value.json()["scenario"]["date"] == offer_date
        )
        page.locator("#detail .close").click()
        expect(page.locator("#promo-heading")).to_have_text("Rekomendasi hari ini")
        expect(page.locator(".priority").first).to_contain_text("Keyakinan")
        assert not page.locator('[data-page="kasir"]').is_visible()
        category = first["category"]
        with page.expect_response(lambda response: "category=" in response.url):
            page.locator("#promo-category").select_option(category)
        expect(page.locator("#promo-category")).to_be_enabled()
        expect(page.locator(".priority").first).to_contain_text(category)
        assert all(
            category in card for card in page.locator(".priority").all_text_contents()
        )
        assert all(
            p["category"] == category
            for p in api("/catalog?category=" + quote(category))[1]["priorities"]
        )
        with page.expect_response(lambda response: "/erp-api/catalog?" in response.url):
            page.locator("#promo-category").select_option("")
        expect(page.locator(".priority").first).to_contain_text(first["name"])
        page.get_by_role("link", name="Barang & stok").click()
        assert page.url.endswith("/erp/barang")
        page.get_by_role("button", name="Tambah barang").click()
        for field, value in dict(
            name="Barang uji ERP",
            sku=sku,
            category="Uji",
            cost="1000",
            price="1500",
            quantity="4",
        ).items():
            page.locator(f'#fields [name="{field}"]').fill(value)
        page.get_by_text("Simpan barang", exact=True).click()
        expect(page.locator("#editor")).not_to_be_visible()
        page.locator("#search").fill(sku)
        expect(page.locator("tbody tr")).to_have_count(1)
        page.get_by_role("button", name="Detail", exact=True).click()
        expect(page.locator("#detailBody")).to_contain_text("Data belum cukup")
        page.locator("#detail .close").click()
        p = next(p for p in catalog()["items"] if p["sku"] == sku)
        body = edit_body(p)
        body.pop("version")
        assert (
            api("/items", "POST", body)[0] == 409
            and api("/items", "POST", dict(body, quantity=-1))[0] == 400
            and api("/items", "POST", body, {"Origin": "https://example.test"})[0]
            == 403
        )
        page.get_by_role("link", name="Rencana promosi").click()
        page.locator(".priority button").first.click()
        page.locator("#edit").click()
        page.locator("#fields [name=quantity]").fill("0")
        page.locator("#fields button").click()
        expect(page.locator("#editor")).not_to_be_visible()
        expect(page.locator("#priorities")).not_to_contain_text(first["name"])
        assert len(catalog()["priorities"]) == 3
        subprocess.run(
            compose + ["restart", "inventory", "erp"],
            env=env,
            check=True,
            stdout=subprocess.DEVNULL,
        )
        import time

        for i in range(30):
            try:
                if api("/catalog")[0] == 200:
                    break
            except OSError:
                pass
            time.sleep(0.5)
        assert getitem(orig["id"])["quantity"] == 0
        page.reload()
        expect(page.locator(".priority")).to_have_count(3)
        assert (
            api(
                "/items/" + orig["id"],
                "DELETE",
                {"version": getitem(orig["id"])["version"]},
            )[0]
            == 409
        )
        restore = edit_body(orig)
        restore["version"] = getitem(orig["id"])["version"]
        assert api("/items/" + orig["id"], "PATCH", restore)[0] == 200
        assert (
            api("/items/" + p["id"], "PATCH", dict(edit_body(p), quantity=0))[0] == 200
        )
        assert (
            api(
                "/items/" + p["id"],
                "PATCH",
                {"archive": True, "version": getitem(p["id"])["version"]},
            )[0]
            == 200
        )
        assert getitem(p["id"])["archived"]
        assert (
            api(
                "/items/" + p["id"], "DELETE", {"version": getitem(p["id"])["version"]}
            )[0]
            == 200
        )
        supported = {
            row["product_id"]
            for row in json.load(urlopen(base + "/api/products"))["items"]
        }
        p = next(
            p
            for p in catalog()["items"]
            if p["model_product_id"] in supported
            and p["quantity"] > 0
            and p["price"] > p["cost"] / 0.95
            and "2026-10-01" <= p["expiry"] <= "2027-10-01"
        )
        page.get_by_role("link", name="Barang & stok").click()
        page.locator("#search").fill(p["sku"])
        page.get_by_role("button", name="Detail", exact=True).click()
        page.locator("#simulation button").click()
        expect(page.locator("#simulation")).to_contain_text("Estimasi simulasi")
        expect(page.locator("#simulation p")).to_have_count(4)
        page.locator("#detail .close").click()
        sellable = next(
            item
            for item in catalog()["items"]
            if item["sellable"] >= 2 and item["price"] > 0
        )
        page.get_by_role("link", name="Kasir", exact=True).click()
        page.locator("#pos-search").fill(sellable["sku"])
        page.locator("#pos-results button").click()
        page.locator("#pos-cash").fill(str(int(sellable["price"]) + 2000))
        page.locator("#pos-payment button").click()
        expect(page.locator("#pos-status")).to_contain_text("Kembalian")
        assert getitem(sellable["id"])["quantity"] == sellable["quantity"] - 1
        page.get_by_role("link", name="Riwayat transaksi").click()
        expect(page.locator("#receipt-results summary")).to_have_count(1)
        page.locator("#receipt-results summary").click()
        expect(page.locator("#receipt-results li")).to_contain_text(sellable["name"])
        assert api("/receipts")[0] == 200
        assert api("/receipts", extra_headers={"Host": "example.test"})[0] == 403
        current = getitem(sellable["id"])
        payment = {
            "id": str(uuid.uuid4()),
            "cash": 0,
            "items": [
                {"id": current["id"], "version": current["version"], "quantity": 1},
            ],
        }
        assert api("/checkout", "POST", payment)[0] == 400
        assert getitem(sellable["id"])["quantity"] == current["quantity"]
        payment["cash"] = int(current["price"]) + 2000
        assert api("/checkout", "POST", payment)[0] == 201
        assert api("/checkout", "POST", payment)[0] == 200
        assert getitem(sellable["id"])["quantity"] == current["quantity"] - 1
        assert len(api("/receipts")[1]["items"]) == 2
        page.get_by_role("link", name="Ringkasan toko", exact=True).click()
        expect(page.locator("#model-anchor")).to_have_value("2026-09-30")
        page.locator("#model-period").select_option("month")
        expect(page.locator("#model-date")).to_have_text("1 Sep 2026 – 30 Sep 2026")
        page.locator("#analysis-breakdown summary").click()
        expect(page.locator("#weekly-breakdown .breakdown-row")).to_have_count(5)
        expect(page.locator("#category-breakdown .breakdown-row").first).to_be_visible()
        page.get_by_role("navigation").get_by_role(
            "link", name="Cara kerja model", exact=True
        ).click()
        expect(page.locator("#model-training-data")).to_contain_text("80.320")
        expect(page.locator(".example-option")).to_have_count(4)
        page.locator(".example-option summary").first.click()
        expect(
            page.locator(".example-option").first.get_by_text(
                "Margin penjualan", exact=True
            )
        ).to_be_visible()
        page.locator("#example-stock").fill("0")
        expect(page.locator(".example-decision")).to_contain_text("Stok kosong")
        expect(page.locator(".chosen-option")).to_contain_text("0%")
        page.set_viewport_size({"width": 390, "height": 844})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        browser.close()
    print(
        "PASS: browser CRUD without an owner prompt, duplicate SKU, negative stock, cold start, top-three replacement, restart persistence, history protection, archive/delete, model simulation and walkthrough, benchmark promotion cards and analytics, category confidence and page routing, POS checkout and receipts, underpayment rollback, retry safety, mobile width"
    )


if __name__ == "__main__":
    try:
        subprocess.run(compose + ["up", "--build", "-d", "--wait"], check=True, env=env)
        exercise()
    finally:
        subprocess.run(compose + ["down", "-v"], check=True, env=env)
