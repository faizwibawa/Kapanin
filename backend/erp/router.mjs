import express from "express";
import pg from "pg";
import { z } from "zod";
import { mountPos } from "./pos.mjs";

const rowsSQL = `with inventory as (
  select product_id,sum(quantity)::int quantity,
  coalesce(sum(quantity) filter(where expiry_date is null or expiry_date >= $3::date),0)::int plan_stock,
  min(expiry_date) filter(where quantity>0 and expiry_date >= $3::date) plan_expiry,
  coalesce(bool_and(stock_since <= $2::date-28) filter(where quantity>0 and
  (expiry_date is null or expiry_date >= $3::date)),false) established_stock,
  coalesce(sum(quantity) filter(where expiry_date is null or expiry_date >= $2::date),0)::int sellable,coalesce(min(expiry_date) filter(where quantity>0), min(expiry_date)) expiry
  from stock where owner_id=$1 group by product_id
), recent as (
  select product_id,sum(quantity)::int units,count(distinct sold_on) filter(where quantity>0)::int sales_days from sales where owner_id=$1
  and sold_on >= $2::date-28 and sold_on < $2::date group by product_id
)
select p.id,p.name,p.category,p.sku,p.price::float,p.cost::float,p.archived,p.model_product_id,
coalesce(i.quantity,0) quantity,coalesce(i.sellable,0) sellable,i.expiry::text expiry,coalesce(r.units,0) units,coalesce(r.sales_days,0) sales_days, i.established_stock,coalesce(i.plan_stock,0) plan_stock,i.plan_expiry::text plan_expiry,
p.observed_since <= $2::date-28 mature,p.updated_at::text version
from products p left join inventory i on i.product_id=p.id left join recent r on r.product_id=p.id where p.owner_id=$1`;
const item = z
  .object({
    name: z.string().trim().min(1).max(180),
    sku: z.string().trim().min(1).max(100),
    category: z.string().trim().max(100),
    cost: z.number().nonnegative().max(9999999999),
    price: z.number().positive().max(9999999999),
    quantity: z.number().int().min(0).max(2147483647),
    expiry: z.string().date().nullable(),
    version: z.string().optional(),
  })
  .strict();
function problem(status, message) {
  return Object.assign(new Error(message), { status });
}
export function createErpRouter(
  connectionString,
  calculateStockPriorities,
  asOf,
) {
  const pool = new pg.Pool({ connectionString, max: 4 });
  pool.on("error", () =>
    console.error("Inventory database connection interrupted"),
  );
  const referenceDate = () =>
    asOf ||
    new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" }).format(
      new Date(),
    );
  const app = express.Router();
  app.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  app.get("/session", (_req, res) => res.json({ owner: true }));
  app.get("/catalog", async (req, res, next) => {
    try {
      const owner = req.user.id,
        day = referenceDate();
      const planDate = z
        .string()
        .date()
        .parse(req.query.plan_date ?? day);
      const horizon = new Date(Date.parse(day) + 28 * 86400000)
        .toISOString()
        .slice(0, 10);
      if (planDate < day || planDate > horizon)
        throw problem(400, "Pilih tanggal dalam 28 hari sejak tanggal data.");
      const category = z
        .string()
        .max(100)
        .parse(req.query.category ?? "");
      const { rows } = await pool.query(rowsSQL, [owner, day, planDate]);
      const candidates = rows.filter(
        (p) =>
          p.mature &&
          !p.archived &&
          p.plan_stock > 0 &&
          (!category || p.category === category),
      );
      const sources = new Map(candidates.map((p) => [p.id, p]));
      const priorities = calculateStockPriorities(
        candidates,
        candidates.map((p) => ({ product_id: p.id, quantity: p.plan_stock })),
        candidates.map((p) => ({ product_id: p.id, quantity: p.units })),
      ).map((p) => {
        const source = sources.get(p.product_id);
        let confidence = "Rendah";
        let confidence_reason =
          "Stok yang layak jual baru tercatat dalam 28 hari terakhir.";
        if (source.established_stock) {
          confidence = "Sedang";
          confidence_reason = source.sales_days
            ? "Stok tercatat sejak awal periode. Penjualan tercatat pada " +
              source.sales_days +
              " hari."
            : "Stok tercatat sejak awal periode, tetapi belum ada transaksi untuk mengukur laju penjualan.";
          if (p.priority_group === "cover_gt_90d" && source.sales_days >= 7) {
            confidence = "Tinggi";
            confidence_reason =
              "Cakupan stok melebihi 90 hari dan penjualan tercatat pada " +
              source.sales_days +
              " hari.";
          }
        }
        if (source.model_product_id) source.promo_confidence = confidence;
        return { ...p, confidence, confidence_reason };
      });
      res.json({
        day,
        plan_date: planDate,
        horizon,
        demo: Boolean(asOf),
        items: rows.sort((a, b) => a.name.localeCompare(b.name)),
        priorities: priorities
          .filter((p) => p.priority_group !== "cover_le_30d")
          .slice(0, 3),
      });
    } catch (e) {
      next(e);
    }
  });
  app.get("/items/:id/history", async (req, res, next) => {
    try {
      const owner = req.user.id,
        day = referenceDate();
      const id = z.string().uuid().parse(req.params.id);
      const { rows } = await pool.query(
        "select sold_on::text day,sum(quantity)::int units from sales where owner_id=$1 and product_id=$2 and sold_on<$3 group by sold_on order by sold_on desc limit 28",
        [owner, id, day],
      );
      res.json(rows);
    } catch (e) {
      next(e);
    }
  });
  async function mutate(req, res, next) {
    const owner = req.user.id,
      day = referenceDate();
    let db;
    try {
      const creating = req.method === "POST";
      const removing = req.method === "DELETE";
      const archive = req.body?.archive === true && req.method === "PATCH";
      const value = removing || archive ? null : item.parse(req.body);
      db = await pool.connect();
      await db.query("begin");
      let id = req.params.id;
      if (creating) {
        const result = await db.query(
          "insert into products(owner_id,name,sku,category,cost,price,observed_since) values($1,$2,$3,$4,$5,$6,$7) returning id",
          [
            owner,
            value.name,
            value.sku,
            value.category,
            value.cost,
            value.price,
            day,
          ],
        );
        id = result.rows[0].id;
      } else {
        z.string().uuid().parse(id);
        const current = await db.query(
          "select updated_at::text version from products where owner_id=$1 and id=$2 for update",
          [owner, id],
        );
        if (!current.rowCount) throw problem(404, "Barang tidak ditemukan.");
        if (current.rows[0].version !== req.body.version)
          throw problem(409, "Barang sudah berubah. Muat ulang daftar.");
      }
      const stocks = await db.query(
        "select id,quantity,expiry_date::text expiry from stock where owner_id=$1 and product_id=$2 order by id for update",
        [owner, id],
      );
      if (removing || archive) {
        if (stocks.rows.some((s) => s.quantity > 0))
          throw problem(
            409,
            "Kosongkan stok sebelum menghapus atau mengarsipkan.",
          );
        if (removing) {
          const history = await db.query(
            "select exists(select from sales where owner_id=$1 and product_id=$2) or exists(select from discounts where owner_id=$1 and product_id=$2) used",
            [owner, id],
          );
          if (history.rows[0].used)
            throw problem(409, "Barang memiliki riwayat. Gunakan Arsipkan.");
          await db.query("delete from products where owner_id=$1 and id=$2", [
            owner,
            id,
          ]);
        } else
          await db.query(
            "update products set archived=true where owner_id=$1 and id=$2",
            [owner, id],
          );
      } else {
        if (!creating)
          await db
            .query(
              "update products set name=$3,sku=$4,category=$5,cost=$6,price=$7 where owner_id=$1 and id=$2 and not archived returning id",
              [
                owner,
                id,
                value.name,
                value.sku,
                value.category,
                value.cost,
                value.price,
              ],
            )
            .then((r) => {
              if (!r.rowCount) throw problem(409, "Barang sudah diarsipkan.");
            });
        if (stocks.rowCount > 1)
          throw problem(
            409,
            "Barang memiliki beberapa batch. Koreksi melalui API stok per batch.",
          );
        if (stocks.rowCount)
          await db.query(
            "update stock set quantity=$2,expiry_date=$3 where id=$1",
            [stocks.rows[0].id, value.quantity, value.expiry],
          );
        else
          await db.query(
            "insert into stock(owner_id,product_id,quantity,stock_since,expiry_date) values($1,$2,$3,$4,$5)",
            [owner, id, value.quantity, day, value.expiry],
          );
      }
      await db.query("commit");
      res.status(creating ? 201 : 200).json({ id });
    } catch (e) {
      if (db) await db.query("rollback");
      next(e);
    } finally {
      db?.release();
    }
  }
  mountPos(app, pool, referenceDate);
  app.post("/items", mutate);
  app.patch("/items/:id", mutate);
  app.delete("/items/:id", mutate);
  app.use((e, req, res, next) => {
    const status =
      e instanceof z.ZodError
        ? 400
        : e.code === "23505"
          ? 409
          : e.status || 500;
    res.status(status).json({
      error:
        e.code === "23505"
          ? "SKU sudah terpakai."
          : e instanceof z.ZodError
            ? "Periksa nama, SKU, tanggal, harga dan jumlah stok."
            : status >= 500
              ? "Basis data inventori belum tersedia."
              : e.message,
    });
  });
  return app;
}
