import type { Router } from "express";
export function createErpRouter(
  connectionString: string,
  rank: typeof import("../src/services/analytics.js").calculateStockPriorities,
  asOf?: string,
): Router;
