import { calculateStockPriorities } from "../dist/services/analytics.js";
import express from "express";
import { createErpRouter } from "./router.mjs";
import { z } from "zod";

const env = process.env;
const owner = z.string().uuid().parse(env.ERP_OWNER_ID);
const day = z
  .string()
  .date()
  .parse(env.ERP_AS_OF_DATE || new Date().toISOString().slice(0, 10));

const app = express();
app.use((req, res, next) => {
  const host = req.get("Host");
  const origin = req.get("Origin");
  if (
    !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host || "") ||
    (origin && origin !== "http://" + host)
  ) {
    return res
      .status(403)
      .json({ error: "ERP lokal tersedia melalui localhost." });
  }
  req.user = { id: owner };
  next();
});
app.use(express.json({ limit: "4kb" }));
app.use(createErpRouter(env.DATABASE_URL, calculateStockPriorities, day));
app.listen(3000);
