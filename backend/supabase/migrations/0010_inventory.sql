alter table products add column if not exists sku text,
  add column if not exists model_product_id text,
  add column if not exists observed_since date not null default current_date,
  add column if not exists archived boolean not null default false;
create unique index if not exists products_owner_sku on products(owner_id,upper(sku));
alter table stock add column if not exists expiry_date date;
create index if not exists sales_owner_day_product on sales(owner_id,sold_on,product_id);
