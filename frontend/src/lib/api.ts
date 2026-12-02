import type {
  PriorityGroup,
  PriorityItem,
  ProductDetailData,
  RecommendationCardData,
  RecommendationStatus,
  StockPrioritiesResponse,
} from '../types/kapanin';
import {
  DEMO_PRODUCT_DETAILS,
  DEMO_RECOMMENDATIONS_FALLBACK,
  DEMO_STOCK_PRIORITIES_FALLBACK,
} from './demoData';

const RAW_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
export const API_BASE_URL = RAW_BASE_URL ? RAW_BASE_URL.replace(/\/+$/, '') : '';

export interface FetchStockPrioritiesResult {
  data: StockPrioritiesResponse;
  source: 'api' | 'fallback';
}

export async function fetchDemoStockPriorities(
  limit = 50,
  offset = 0,
): Promise<FetchStockPrioritiesResult> {
  if (!API_BASE_URL) {
    return { data: DEMO_STOCK_PRIORITIES_FALLBACK, source: 'fallback' };
  }

  try {
    const res = await fetch(
      `${API_BASE_URL}/demo/analytics/stock-priorities?limit=${limit}&offset=${offset}`,
    );
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as StockPrioritiesResponse;
    return { data, source: 'api' };
  } catch {
    return { data: DEMO_STOCK_PRIORITIES_FALLBACK, source: 'fallback' };
  }
}

export async function fetchRecommendations(): Promise<{
  items: RecommendationCardData[];
  source: 'api' | 'fallback';
}> {
  if (!API_BASE_URL) {
    return { items: DEMO_RECOMMENDATIONS_FALLBACK, source: 'fallback' };
  }

  try {
    const res = await fetch(`${API_BASE_URL}/recommendations`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { items?: RecommendationCardData[] };
    if (Array.isArray(data.items) && data.items.length > 0) {
      return { items: data.items, source: 'api' };
    }
    return { items: DEMO_RECOMMENDATIONS_FALLBACK, source: 'fallback' };
  } catch {
    return { items: DEMO_RECOMMENDATIONS_FALLBACK, source: 'fallback' };
  }
}

export async function fetchProductDetail(
  productId: string,
): Promise<{ data: ProductDetailData; source: 'api' | 'fallback' }> {
  if (API_BASE_URL) {
    try {
      const res = await fetch(`${API_BASE_URL}/demo/products/${productId}`);
      if (res.ok) {
        const prod = (await res.json()) as {
          id: string;
          name: string;
          category?: string | null;
          price?: number;
          cost?: number;
        };
        const base = DEMO_PRODUCT_DETAILS[productId] ?? DEMO_PRODUCT_DETAILS.SKU01207;
        return {
          source: 'api',
          data: {
            ...base,
            product_id: prod.id ?? productId,
            name: prod.name ?? base.name,
            category: prod.category ?? base.category,
            price: Number(prod.price ?? base.price),
            cost: Number(prod.cost ?? base.cost),
          },
        };
      }
    } catch {
      // fallback below
    }
  }

  if (DEMO_PRODUCT_DETAILS[productId]) {
    return { data: DEMO_PRODUCT_DETAILS[productId], source: 'fallback' };
  }

  const fromList = DEMO_STOCK_PRIORITIES_FALLBACK.items.find(
    (item) => item.product_id === productId,
  );
  const template = DEMO_PRODUCT_DETAILS.SKU01207;
  if (fromList) {
    return {
      source: 'fallback',
      data: {
        ...template,
        product_id: fromList.product_id,
        name: fromList.name,
        category: fromList.category ?? 'Umum',
        brand: fromList.name.split(' ')[0] ?? 'Kapanin',
        stock_quantity: fromList.stock_quantity,
        units_sold_28d: fromList.units_sold_28d,
        days_of_cover: fromList.days_of_cover,
        tied_cost_28d_proxy: fromList.tied_cost_28d_proxy,
        status: deriveStatusFromGroup(fromList.priority_group),
      },
    };
  }

  return { data: template, source: 'fallback' };
}

/**
 * Hitung batas maksimum diskon (%) agar margin tetap >= 8%.
 * Rumus: (price * (1 - d) - cost) / (price * (1 - d)) >= 0.08
 * => price * (1 - d) * 0.92 >= cost => d <= 1 - cost / (price * 0.92)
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
  const rawMaxDiscount = (1 - cost / (price * 0.92)) * 100;
  const maxSafeDiscountPct = Math.max(0, Math.floor(rawMaxDiscount));
  const discountedPrice = Math.round(price * (1 - discountPct / 100));
  const marginAfterDiscountPct =
    discountedPrice > 0 ? ((discountedPrice - cost) / discountedPrice) * 100 : 0;

  return {
    currentMarginPct,
    maxSafeDiscountPct,
    discountedPrice,
    marginAfterDiscountPct,
  };
}

export function deriveStatusFromGroup(group: PriorityGroup): RecommendationStatus {
  switch (group) {
    case 'no_sales_28d':
      return 'Diskon';
    case 'cover_gt_90d':
    case 'cover_30_90d':
      return 'Pantau';
    case 'cover_le_30d':
      return 'Normal';
  }
}

export function deriveRecommendationCopy(item: PriorityItem): {
  title: string;
  subtitle: string;
} {
  switch (item.priority_group) {
    case 'no_sales_28d':
      return {
        title: 'Perlu diskon',
        subtitle: '0 terjual 28 hari',
      };
    case 'cover_gt_90d':
      return {
        title: 'Tinjau ulang',
        subtitle: 'tutupan > 90 hari',
      };
    case 'cover_30_90d':
      return {
        title: 'Pantau',
        subtitle: 'tutupan 30–90 hari',
      };
    case 'cover_le_30d':
      return {
        title: 'Harga normal',
        subtitle: 'stok sehat',
      };
  }
}
