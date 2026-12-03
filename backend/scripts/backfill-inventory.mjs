import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import pg from "pg";
import { z } from "zod";

const owner = z.string().uuid().parse(process.env.DEMO_OWNER_ID);
const source = new URL("../../data/store_1/products.csv", import.meta.url);
const lines = readFileSync(source, "utf8").trimEnd().split(/\r?\n/);
const header = lines.shift().split(",");
function legacyId(kind, id) {
  const bytes = createHash("sha1")
    .update(`kapanin:store1:${owner}:${kind}:${id}`)
    .digest();
  bytes[6] = (bytes[6] & 15) | 80;
  bytes[8] = (bytes[8] & 63) | 128;
  const h = bytes.toString("hex");
  return [
    h.slice(0, 8),
    h.slice(8, 12),
    h.slice(12, 16),
    h.slice(16, 20),
    h.slice(20, 32),
  ].join("-");
}
const rows = lines.map((line) => {
  if (line.includes('"'))
    throw Error("CSV dengan kutip memerlukan parser lengkap.");
  const values = line.split(",");
  if (values.length !== header.length) throw Error("Kolom CSV tidak cocok.");
  const p = Object.fromEntries(header.map((k, i) => [k, values[i]]));
  return {
    id: legacyId("product", p.product_id),
    stock_id: legacyId("stock", p.product_id),
    sku: p.sku,
    source: p.product_id,
    expiry: p.expiry_date || null,
    received: p.stock_received_date,
  };
});
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query("begin");
  await client.query(
    "create temporary table mapping(id uuid,stock_id uuid,sku text,source text,expiry date,received date) on commit drop",
  );
  await client.query(
    "insert into mapping select * from json_populate_recordset(null::mapping,$1::json)",
    [JSON.stringify(rows)],
  );
  const products = await client.query(
    `update products p set sku=coalesce(p.sku,m.sku),model_product_id=m.source,
 observed_since=least(p.observed_since,m.received,(select min(sold_on) from sales where owner_id=p.owner_id and product_id=p.id))
 from mapping m where p.owner_id=$1 and p.id=m.id and p.model_product_id is null`,
    [owner],
  );
  const stock = await client.query(
    "update stock s set expiry_date=m.expiry from mapping m where s.id=m.stock_id and s.owner_id=$1 and s.expiry_date is null and m.expiry is not null",
    [owner],
  );
  const apply = process.argv.includes("--apply");
  await client.query(apply ? "commit" : "rollback");
  console.log(
    apply ? "Tersimpan" : "Dry run",
    products.rowCount,
    "barang,",
    stock.rowCount,
    "stok.",
  );
} finally {
  await client.end();
}
