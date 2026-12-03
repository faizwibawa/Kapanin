import { z } from "zod";

const checkout = z
  .object({
    id: z.string().uuid(),
    cash: z.number().min(0).max(1e11).multipleOf(1),
    items: z
      .array(
        z
          .object({
            id: z.string().uuid(),
            quantity: z.number().int().min(1).max(10000),
            version: z.string().min(1),
          })
          .strict(),
      )
      .min(1)
      .max(30),
  })
  .strict();

function reject(status, message) {
  throw Object.assign(new Error(message), { status });
}

export function mountPos(app, pool, referenceDate) {
  app.get("/receipts", async (req, res, next) => {
    try {
      const day = z
        .string()
        .date()
        .parse(req.query.day ?? referenceDate());
      const { rows } = await pool.query(
        `select id, sold_on::text, created_at, total, cash, items, (cash-total) as change
         from pos_receipts where owner_id=$1 and sold_on=$2 order by created_at desc,id limit 50`,
        [req.user.id, day],
      );
      res.json({ day, items: rows });
    } catch (error) {
      next(error);
    }
  });

  app.post("/checkout", async (req, res, next) => {
    let db;
    try {
      const { id, cash, items } = checkout.parse(req.body);
      const ordered = [...items].sort((a, b) => a.id.localeCompare(b.id));
      if (new Set(ordered.map((item) => item.id)).size !== ordered.length)
        reject(400, "Gabungkan jumlah untuk barang yang sama.");
      const owner = req.user.id;
      const day = referenceDate();
      const request = JSON.stringify({ cash, items: ordered });
      db = await pool.connect();
      await db.query("begin");
      await db.query("select pg_advisory_xact_lock(hashtextextended($1,0))", [
        owner + id,
      ]);
      const prior = await db.query(
        "select id, sold_on::text, total,cash,items,(cash-total) as change,request=$3::jsonb as same from pos_receipts where owner_id=$1 and id=$2",
        [owner, id, request],
      );
      if (prior.rowCount) {
        const { same, ...receipt } = prior.rows[0];
        if (!same) reject(409, "Nomor transaksi telah digunakan.");
        await db.query("commit");
        return res.json(receipt);
      }
      const lines = [];
      for (const item of ordered) {
        const { rows } = await db.query(
          `select name,sku,price::text,updated_at::text version from products
           where owner_id=$1 and id=$2 and not archived for update`,
          [owner, item.id],
        );
        const product = rows[0];
        if (!product || product.version !== item.version)
          reject(
            409,
            "Barang berubah. Hapus barang dari keranjang dan tambahkan kembali dari katalog terbaru.",
          );
        const stock = await db.query(
          `select id,quantity from stock where owner_id=$1 and product_id=$2
           and (expiry_date is null or expiry_date >= $3)
           order by expiry_date nulls last,id for update`,
          [owner, item.id, day],
        );
        if (
          stock.rows.reduce((sum, row) => sum + row.quantity, 0) < item.quantity
        )
          reject(409, "Stok layak jual kurang untuk " + product.name + ".");
        let remaining = item.quantity;
        for (const batch of stock.rows) {
          if (!remaining) break;
          const taken = Math.min(remaining, batch.quantity);
          if (taken)
            await db.query(
              "update stock set quantity=quantity-$2 where id=$1",
              [batch.id, taken],
            );
          remaining -= taken;
        }
        await db.query(
          "insert into sales(owner_id,product_id,quantity,price_sold,sold_on) values($1,$2,$3,$4,$5)",
          [owner, item.id, item.quantity, product.price, day],
        );
        await db.query(
          "update products set updated_at=now() where owner_id=$1 and id=$2",
          [owner, item.id],
        );
        lines.push({
          name: product.name,
          sku: product.sku,
          quantity: item.quantity,
          unit_price: product.price,
        });
      }
      const totalCents = lines.reduce(
        (sum, line) =>
          sum + Math.round(Number(line.unit_price) * 100) * line.quantity,
        0,
      );
      if (!Number.isSafeInteger(totalCents) || cash * 100 < totalCents)
        reject(400, "Tunai yang diterima kurang dari total belanja.");
      const { rows } = await db.query(
        `insert into pos_receipts(owner_id,id,sold_on,total,cash,items,request)
         values($1,$2,$3,$4,$5,$6,$7) returning id,sold_on::text,total,cash,items,(cash-total) as change`,
        [
          owner,
          id,
          day,
          totalCents / 100,
          cash,
          JSON.stringify(lines),
          request,
        ],
      );
      await db.query("commit");
      res.status(201).json(rows[0]);
    } catch (error) {
      if (db) await db.query("rollback").catch(() => {});
      next(error);
    } finally {
      db?.release();
    }
  });
}
