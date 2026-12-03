create table if not exists public.pos_receipts (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  sold_on date not null,
  created_at timestamptz not null default now(),
  total numeric(16,2) not null check (total >= 0),
  cash numeric(16,2) not null check (cash >= total),
  items jsonb not null,
  request jsonb not null,
  primary key (owner_id,id)
);
alter table public.pos_receipts enable row level security;
revoke all on public.pos_receipts from public;
create index if not exists pos_receipts_owner_date on public.pos_receipts(owner_id,sold_on,created_at desc);
