export type PriorityGroup =
  | 'no_sales_28d'
  | 'cover_gt_90d'
  | 'cover_30_90d'
  | 'cover_le_30d';

export type RecommendationStatus = 'Diskon' | 'Pantau' | 'Normal';

export interface PriorityItem {
  product_id: string;
  name: string;
  category: string | null;
  stock_quantity: number;
  units_sold_28d: number;
  days_of_cover: number | null;
  remaining_28d_proxy: number;
  tied_cost_28d_proxy: number;
  priority_group: PriorityGroup;
}

export interface PriorityGroupSummary {
  products: number;
  tied_cost_28d_proxy: number;
}

export interface StockPrioritiesResponse {
  as_of_date: string;
  window_start: string;
  lookback_days: number;
  basis: string;
  total: number;
  limit: number;
  offset: number;
  summary: Record<PriorityGroup, PriorityGroupSummary>;
  items: PriorityItem[];
}

export interface MonthlySalesPoint {
  month: string;
  yearLabel?: string;
  actual: number | null;
  forecast: number | null;
}

export interface ProductDetailData {
  product_id: string;
  name: string;
  category: string;
  brand: string;
  stock_quantity: number;
  units_sold_28d: number;
  days_of_cover: number | null;
  tied_cost_28d_proxy: number;
  price: number;
  cost: number;
  expiry_date: string;
  stock_in_date: string;
  status: RecommendationStatus;
  recommended_discount_pct: number;
  recommended_start_label: string;
  reason_bullets: string[];
  monthly_sales: MonthlySalesPoint[];
}

export interface RecommendationCardData {
  product_id: string;
  name: string;
  category: string;
  stock_quantity: number;
  tied_cost_28d_proxy: number;
  status: RecommendationStatus;
  discount_pct: number;
  timing_label: string;
  price_old: number;
  price_new: number;
  reason: string;
  applied?: boolean;
}
