import type {
  ApiOverviewResponse,
  ApiModelPeriodResponse,
  ModelPeriod,
  ApiProductItem,
  ApiProductsResponse,
  ApiRecommendResponse,
  RecommendationStatus,
} from '../types/kapanin';

const RAW_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
export const API_BASE_URL = RAW_BASE_URL ? RAW_BASE_URL.replace(/\/+$/, '') : '';

const FALLBACK_OVERVIEW: ApiOverviewResponse = {
  as_of: '2026-09-30',
  product_count: 80,
  promotion_count: 34,
  categories: ['Daging Segar', 'Beras', 'Minyak Goreng', 'Susu Bubuk'],
  discount_counts: { '0': 46, '5': 21, '10': 12, '15': 1 },
  test_policy_profit: {
    no_discount: -8650,
    simple_expiry_rule: -4309,
    t_learner: -1147,
    oracle_simulator_only: -798,
  },
  ips_delta: 6732,
  ips_ci: [1106, 13119],
  source: 'fallback',
  real_store_validated: false,
};

const FALLBACK_PRODUCTS: ApiProductItem[] = [
  {
    product_id: 'P00005804',
    name: 'IndoCV Daging Segar Varian C 1000g',
    sku: 'SKU10198',
    category: 'Daging Segar',
    date: '2026-09-30',
    list_price: 114300,
    unit_cost: 88153,
    stock_open: 8,
    days_to_expiry: 1,
    recommended_discount_pct: 5,
    expected_profit_no_discount: -121404,
    expected_profit_recommended: 84747,
    expected_incremental_profit: 206151,
  },
  {
    product_id: 'P00006064',
    name: 'AgroSentosa Daging Segar Varian C 500g',
    sku: 'SKU12729',
    category: 'Daging Segar',
    date: '2026-09-30',
    list_price: 69400,
    unit_cost: 56575,
    stock_open: 14,
    days_to_expiry: 1,
    recommended_discount_pct: 10,
    expected_profit_no_discount: -413672,
    expected_profit_recommended: -229477,
    expected_incremental_profit: 184195,
  },
  {
    product_id: 'P00001154',
    name: 'CVCV Daging Segar Spesial 500g',
    sku: 'SKU08060',
    category: 'Daging Segar',
    date: '2026-09-30',
    list_price: 40600,
    unit_cost: 32649,
    stock_open: 12,
    days_to_expiry: 3,
    recommended_discount_pct: 10,
    expected_profit_no_discount: -73531,
    expected_profit_recommended: -24257,
    expected_incremental_profit: 49274,
  },
];

export async function fetchOverview(): Promise<{
  data: ApiOverviewResponse;
  source: 'api' | 'fallback';
}> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/overview`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as ApiOverviewResponse;
    return { data, source: 'api' };
  } catch {
    return { data: FALLBACK_OVERVIEW, source: 'fallback' };
  }
}

export async function fetchProducts(): Promise<{
  data: ApiProductsResponse;
  source: 'api' | 'fallback';
}> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/products`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as ApiProductsResponse;
    return { data, source: 'api' };
  } catch {
    return {
      data: { total: FALLBACK_PRODUCTS.length, items: FALLBACK_PRODUCTS },
      source: 'fallback',
    };
  }
}

export async function fetchModelPeriod(
  period: ModelPeriod,
  date: string,
  category = '',
  signal?: AbortSignal,
): Promise<ApiModelPeriodResponse> {
  const query = new URLSearchParams({ period });
  if (date) query.set('date', date);
  if (category) query.set('category', category);
  const res = await fetch(`${API_BASE_URL}/api/model-period?${query}`, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as ApiModelPeriodResponse;
}

export async function postRecommend(params: {
  product_id: string;
  stock_open: number;
  days_to_expiry: number;
  date?: string;
}): Promise<{ data: ApiRecommendResponse; source: 'api' | 'fallback' }> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/recommend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as ApiRecommendResponse;
    return { data, source: 'api' };
  } catch {
    const prod =
      FALLBACK_PRODUCTS.find((p) => p.product_id === params.product_id) ??
      FALLBACK_PRODUCTS[0];
    return {
      source: 'fallback',
      data: {
        product: prod,
        scenario: {
          stock_open: params.stock_open,
          days_to_expiry: params.days_to_expiry,
        },
        recommended_discount_pct: prod.recommended_discount_pct,
        expected_incremental_profit: prod.expected_incremental_profit,
        options: [0, 5, 10, 15].map((pct) => ({
          discount_pct: pct,
          predicted_units: params.stock_open === 0 ? 0 : Math.max(1, 5 + pct * 0.2),
          expected_profit:
            pct === prod.recommended_discount_pct
              ? prod.expected_profit_recommended
              : prod.expected_profit_no_discount,
          unit_margin: Math.round(prod.list_price * (1 - pct / 100) - prod.unit_cost),
          feasible: true,
        })),
        source: 'fallback',
        real_store_validated: false,
      },
    };
  }
}

export function deriveProductStatus(item: ApiProductItem): RecommendationStatus {
  if (item.recommended_discount_pct > 0) return 'Diskon';
  if (item.days_to_expiry <= 3) return 'Pantau';
  return 'Normal';
}

export function deriveTiedCapital(item: ApiProductItem): number {
  return Math.max(0, item.stock_open * item.unit_cost);
}

// Same rule as `minimum_margin_on_list_price` in web/server.py.
export const MIN_MARGIN_ON_LIST = 0.05;

/**
 * Hitung batas maksimum diskon (%) agar margin tetap >= 5% dari harga normal.
 */
export function calculateMarginMetrics(
  price: number,
  cost: number,
  discountPct: number,
): {
  currentMarginPct: number;
  maxSafeDiscountPct: number;
  discountedPrice: number;
  marginAfterDiscountPct: number;
} {
  if (price <= 0) {
    return {
      currentMarginPct: 0,
      maxSafeDiscountPct: 0,
      discountedPrice: 0,
      marginAfterDiscountPct: 0,
    };
  }
  const currentMarginPct = ((price - cost) / price) * 100;
  const maxSafeDiscountPct = Math.max(0, Math.floor((1 - MIN_MARGIN_ON_LIST - cost / price) * 100));
  const discountedPrice = Math.round(price * (1 - discountPct / 100));
  const marginAfterDiscountPct =
    discountedPrice > 0 ? ((discountedPrice - cost) / price) * 100 : 0;

  return {
    currentMarginPct,
    maxSafeDiscountPct,
    discountedPrice,
    marginAfterDiscountPct,
  };
}
