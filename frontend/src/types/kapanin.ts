export type RecommendationStatus = 'Diskon' | 'Pantau' | 'Normal';

export interface ApiOverviewResponse {
  as_of: string;
  product_count: number;
  promotion_count: number;
  categories: string[];
  discount_counts: Record<string, number>;
  test_policy_profit: {
    no_discount: number;
    simple_expiry_rule: number;
    t_learner: number;
    oracle_simulator_only: number;
  };
  ips_delta: number;
  ips_ci: [number, number];
  source: string;
  real_store_validated: boolean;
}

export interface ApiProductItem {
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

export interface ApiProductsResponse {
  total: number;
  items: ApiProductItem[];
}

export interface ApiRecommendOption {
  discount_pct: number;
  predicted_units: number;
  expected_profit: number;
  unit_margin: number;
  feasible: boolean;
}

export interface ApiRecommendResponse {
  product: ApiProductItem;
  scenario: {
    stock_open: number;
    days_to_expiry: number;
  };
  recommended_discount_pct: number;
  expected_incremental_profit: number;
  options: ApiRecommendOption[];
  source: string;
  real_store_validated: boolean;
}

export type ModelPeriod = 'day' | 'week' | 'month';

export interface ApiModelPeriodResponse {
  start: string;
  end: string;
  min_date: string;
  max_date: string;
  categories: string[];
  items: (ApiProductItem & { promo_days: number })[];
}
