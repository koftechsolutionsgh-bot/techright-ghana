-- TechRight Ghana: run this once in Supabase > SQL Editor.
-- The app talks to these tables with the service-role key from the server only.
-- RLS is enabled with no policies, so the public anon key can read/write nothing.

create table if not exists users (
  id text primary key,
  name text not null,
  email text not null unique,
  phone text not null default '',
  password_hash text not null default '',
  created_at timestamptz not null default now(),
  -- Google profile photo, refreshed at every Google sign-in ('' when none).
  avatar_url text not null default ''
);
-- For a database created before avatar_url existed:
alter table users add column if not exists avatar_url text not null default '';

create table if not exists orders (
  id text primary key,
  user_id text not null references users(id),
  tracking_number text not null unique,
  created_at timestamptz not null default now(),
  status text not null,
  history jsonb not null default '[]',
  payment_status text not null default 'pending',
  paid_at timestamptz,
  payment_ref text,
  test_payment boolean not null default false,
  lines jsonb not null,
  subtotal numeric not null,
  delivery numeric not null,
  total numeric not null,
  customer jsonb not null,
  payment jsonb not null
);
create index if not exists orders_user_idx on orders (user_id, created_at desc);

create table if not exists messages (
  id text primary key,
  user_id text not null references users(id),
  type text not null,
  dir text not null,
  code text,
  vars jsonb,
  text text,
  order_id text,
  created_at timestamptz not null default now(),
  read boolean not null default false
);
create index if not exists messages_user_idx on messages (user_id, created_at);

create table if not exists contact_messages (
  id text primary key,
  created_at timestamptz not null default now(),
  subject text not null,
  name text not null,
  phone text not null,
  email text not null default '',
  message text not null,
  user_id text
);

create table if not exists products (
  id text primary key,
  slug text not null unique,
  name text not null,
  brand text not null default '',
  category text not null,
  price numeric not null,
  old_price numeric not null,
  rating numeric not null default 0,
  reviews integer not null default 0,
  stock_left integer not null default 0,
  stock_total integer not null default 1,
  flash boolean not null default false,
  tags text[] not null default '{}',
  art text not null default 'laptop',
  color text not null default '#9AA5B8',
  description text not null default '',
  specs jsonb not null default '{}',
  images text[] not null default '{}',
  position integer not null default 0
);

-- Atomic stock decrease, used when an order is placed.
create or replace function decrement_stock(p_id text, p_qty integer) returns void
language sql as $$
  update products set stock_left = greatest(stock_left - p_qty, 0) where id = p_id;
$$;

alter table users enable row level security;
alter table orders enable row level security;
alter table messages enable row level security;
alter table contact_messages enable row level security;
alter table products enable row level security;
revoke all on function decrement_stock(text, integer) from public, anon, authenticated;

-- Maintenance-page "notify me" sign-ups.
create table if not exists subscribers (
  id text primary key,
  email text not null unique,
  created_at timestamptz not null default now()
);
alter table subscribers enable row level security;

-- ===== Admin dashboard (staff accounts, audit log, stock ledger) =====
alter table products add column if not exists low_stock_threshold integer not null default 0;
alter table products alter column low_stock_threshold set default 0;
alter table orders add column if not exists source text not null default 'web';

create table if not exists staff_users (
  id text primary key,
  name text not null,
  email text not null unique,
  role text not null,
  password_hash text not null,
  totp_secret text,
  totp_enabled boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  last_login_at timestamptz
);

-- Who changed what, with before/after values. Rows are only ever added.
create table if not exists audit_log (
  id text primary key,
  created_at timestamptz not null default now(),
  actor_id text,
  actor_name text,
  action text not null,
  target_type text,
  target_id text,
  reason text,
  before jsonb,
  after jsonb
);
create index if not exists audit_target_idx on audit_log (target_type, target_id, created_at desc);

-- Every change to a product's stock, with the reason.
create table if not exists stock_movements (
  id text primary key,
  created_at timestamptz not null default now(),
  product_id text not null,
  delta integer not null,
  qty_after integer not null,
  reason text not null,
  ref text,
  actor text
);
create index if not exists stock_product_idx on stock_movements (product_id, created_at desc);

-- Takes stock only if enough is left; returns false when there isn't. Used when an order is placed.
create or replace function reserve_stock(p_id text, p_qty integer) returns boolean
language plpgsql as $$
declare ok boolean;
begin
  update products set stock_left = stock_left - p_qty where id = p_id and stock_left >= p_qty returning true into ok;
  return coalesce(ok, false);
end $$;

-- Puts stock back (cancelled or expired orders).
create or replace function release_stock(p_id text, p_qty integer) returns void
language sql as $$
  update products set stock_left = stock_left + p_qty where id = p_id;
$$;

alter table staff_users enable row level security;
alter table audit_log enable row level security;
alter table stock_movements enable row level security;
revoke all on function reserve_stock(text, integer) from public, anon, authenticated;
revoke all on function release_stock(text, integer) from public, anon, authenticated;

-- ===== Categories (managed in the admin) =====
create table if not exists categories (
  slug text primary key,
  label text not null,
  position integer not null default 0,
  visible boolean not null default true
);
alter table categories enable row level security;
-- The department staff picked (laptops, printers, ...). Empty = guessed from the name, see lib/departments.ts.
alter table categories add column if not exists dept text;

-- ===== App settings (small flags) =====
-- Remembers that the catalogue / categories are now managed in Supabase, so an empty table means "empty",
-- not "not imported yet" (which would bring the sample data back).
create table if not exists app_settings (
  key text primary key,
  value jsonb not null default 'true'
);
alter table app_settings enable row level security;

-- ===== Support inbox: who wrote a message (customer / ai / staff) and whether the AI handed it to the team =====
alter table messages add column if not exists sender text;
alter table messages add column if not exists needs_human boolean not null default false;

-- ===== Mobile app push notifications (Firebase Cloud Messaging), see lib/push.ts =====
-- One row per phone: the token moves to whoever signed in last on that phone.
create table if not exists push_tokens (
  token text primary key,
  user_id text not null,
  platform text not null default 'android',
  updated_at timestamptz not null default now()
);
create index if not exists push_tokens_user_idx on push_tokens (user_id);
alter table push_tokens enable row level security;

-- Spin & Win (mobile app): one spin per delivered order of GH₵10,000+, and the prize it won (lib/spin.ts).
create table if not exists spin_rewards (
  id          text primary key,
  user_id     text not null,
  order_id    text not null unique,
  created_at  timestamptz not null default now(),
  percent     integer,
  spun_at     timestamptz,
  expires_at  timestamptz,
  uses_left   integer not null default 0,
  used_orders jsonb not null default '[]'::jsonb
);
create index if not exists spin_rewards_user_idx on spin_rewards (user_id);
alter table spin_rewards enable row level security;

-- The Spin & Win discount an order used ({ percent, amount, rewardId }); null for most orders.
alter table orders add column if not exists discount jsonb;
