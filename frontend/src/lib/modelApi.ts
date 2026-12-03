/**
 * Typed client for the Kapanin model API (`web/server.py`).
 *
 * All requests use relative paths prefixed with `VITE_API_BASE_URL`
 * (default empty string, i.e. same origin). The API returns errors as
 * `{ error: "<Indonesian message>" }` with a non-2xx status.
 */

// ---------------------------------------------------------------------------
// Types (field names match the model API exactly)
// ---------------------------------------------------------------------------

export interface ModelProduct {
  product_id: string;
  name: string;
  sku: string;
  category: string;
  date: string;
  list_price: number;
  unit_cost: number;
  stock_open: number;
  days_to_expiry: number;
  recommended_discount_pct: number;
  expected_profit_no_discount: number;
  expected_profit_recommended: number;
  expected_incremental_profit: number;
}

export interface ModelOverview {
  as_of: string;
  product_count: number;
  promotion_count: number;
  categories: string[];
  discount_counts: { '0': number; '5': number; '10': number; '15': number };
  test_policy_profit: {
    no_discount: number;
    simple_expiry_rule: number;
    t_learner: number;
    oracle_simulator_only: number;
  };
  ips_delta: number;
  ips_ci: [number, number] | number[];
  source: string;
  real_store_validated: boolean;
}

export interface DiscountOption {
  discount_pct: number;
  predicted_units: number;
  expected_profit: number;
  unit_margin: number;
  discount_price: number;
  sales_margin: number;
  leftover_units: number;
  leftover_cost: number;
  feasible: boolean;
}

export interface RecommendTiming {
  date: string;
  gain: number;
  discount_pct: number;
  days_compared: number;
}

export interface RecommendResult {
  scenario: Record<string, unknown> | null;
  recommended_discount_pct: number;
  expected_incremental_profit: number;
  options: DiscountOption[];
  timing?: RecommendTiming;
}

// ---------------------------------------------------------------------------
// Base URL
// ---------------------------------------------------------------------------

const RAW_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
export const API_BASE_URL = RAW_BASE_URL ? RAW_BASE_URL.replace(/\/+$/, '') : '';

// ---------------------------------------------------------------------------
// Shared request helper
// ---------------------------------------------------------------------------

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
    ...init,
  });

  if (!res.ok) {
    let serverMessage: string | null = null;
    try {
      const body = (await res.json()) as { error?: unknown };
      if (typeof body.error === 'string' && body.error.trim() !== '') {
        serverMessage = body.error;
      }
    } catch {
      // non-JSON error body
    }
    throw new Error(serverMessage ?? `HTTP ${res.status}`);
  }

  return (await res.json()) as T;
}

// ---------------------------------------------------------------------------
// API functions
// ---------------------------------------------------------------------------

export async function fetchOverview(): Promise<ModelOverview> {
  return request<ModelOverview>('/api/overview');
}

export async function fetchModelProducts(): Promise<ModelProduct[]> {
  const data = await request<{ total: number; items: ModelProduct[] }>('/api/products');
  return Array.isArray(data.items) ? data.items : [];
}

export async function recommend(
  productId: string,
  stockOpen: number,
  daysToExpiry: number,
): Promise<RecommendResult> {
  return request<RecommendResult>('/api/recommend', {
    method: 'POST',
    body: JSON.stringify({
      product_id: productId,
      stock_open: stockOpen,
      days_to_expiry: daysToExpiry,
    }),
  });
}

export interface ErpScenarioProductInput {
  product_id: string;
  list_price: number;
  unit_cost: number;
  category: string;
  date: string;
}

/**
 * Calls `POST /api/erp-scenario`. `compare_days` is clamped to the model's
 * allowed window: 1..min(7, days_to_expiry + 1).
 */
export async function recommendWithTiming(
  product: ErpScenarioProductInput,
  stockOpen: number,
  daysToExpiry: number,
): Promise<RecommendResult> {
  const compareDays = Math.max(1, Math.min(7, daysToExpiry + 1));
  return request<RecommendResult>('/api/erp-scenario', {
    method: 'POST',
    body: JSON.stringify({
      product_id: product.product_id,
      stock_open: stockOpen,
      days_to_expiry: daysToExpiry,
      list_price: product.list_price,
      unit_cost: product.unit_cost,
      category: product.category,
      date: product.date,
      compare_days: compareDays,
    }),
  });
}

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

/** Minimum margin that must remain on the list price after a discount. */
export const MIN_MARGIN_ON_LIST = 0.05;

export type ModelStatus = 'Diskon' | 'Pantau' | 'Normal';

/**
 * Status rule: `Diskon` if recommended_discount_pct > 0; else `Pantau` if
 * days_to_expiry <= 7; else `Normal`.
 */
export function modelStatus(p: ModelProduct): ModelStatus {
  if (p.recommended_discount_pct > 0) return 'Diskon';
  if (p.days_to_expiry <= 7) return 'Pantau';
  return 'Normal';
}

/**
 * Maximum discount (%) that keeps margin-after-discount at >= 5% of the
 * list price: (1 - 0.05 - unit_cost/list_price) * 100.
 */
export function maxSafeDiscountPct(listPrice: number, unitCost: number): number {
  if (listPrice <= 0) return 0;
  return Math.max(0, (1 - MIN_MARGIN_ON_LIST - unitCost / listPrice) * 100);
}

/** Margin on list after a discount of `pct` percent. */
export function marginOnListPct(listPrice: number, unitCost: number, pct: number): number {
  if (listPrice <= 0) return 0;
  return (1 - unitCost / listPrice - pct / 100) * 100;
}

/** Stock value at cost price: stock_open * unit_cost. */
export function stockValue(p: ModelProduct): number {
  return p.stock_open * p.unit_cost;
}

/** Expiry label: "Hari ini" (0), "Besok" (1), else "N hari". */
export function expiryLabel(daysToExpiry: number): string {
  if (daysToExpiry <= 0) return 'Hari ini';
  if (daysToExpiry === 1) return 'Besok';
  return `${daysToExpiry} hari`;
}

/**
 * Priority sort:
 * 1. Diskon first, ordered by largest expected_incremental_profit.
 * 2. Then Pantau, ordered by soonest expiry.
 * 3. Then Normal, ordered by soonest expiry, then largest stock value.
 */
export function sortByPriority(items: readonly ModelProduct[]): ModelProduct[] {
  const rank: Record<ModelStatus, number> = { Diskon: 0, Pantau: 1, Normal: 2 };
  return [...items].sort((a, b) => {
    const statusDiff = rank[modelStatus(a)] - rank[modelStatus(b)];
    if (statusDiff !== 0) return statusDiff;

    switch (modelStatus(a)) {
      case 'Diskon':
        return b.expected_incremental_profit - a.expected_incremental_profit;
      case 'Pantau':
        return a.days_to_expiry - b.days_to_expiry;
      default:
        if (a.days_to_expiry !== b.days_to_expiry) {
          return a.days_to_expiry - b.days_to_expiry;
        }
        return stockValue(b) - stockValue(a);
    }
  });
}
