-- OfferFlow - Supabase/Postgres starter schema
-- This mirrors the local browser vault and is sized for years of MLS uploads,
-- offer history, address memory, PDF storage metadata, and integrations.

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  role text not null default 'user' check (role in ('owner', 'agent', 'va', 'admin', 'user')),
  created_at timestamptz not null default now()
);

create table if not exists buyers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  buyer_type text not null default 'Individual',
  entity_name text not null,
  signer text not null,
  email text,
  default_emd numeric not null default 5000,
  closing_days integer not null default 14,
  signature text,
  signature_style text default 'script',
  created_at timestamptz not null default now()
);

create table if not exists properties (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  mls_id text,
  address text not null,
  unit text,
  city text,
  county text,
  state text default 'FL',
  zip text,
  address_key text generated always as (
    lower(regexp_replace(coalesce(address, '') || ' ' || coalesce(unit, '') || ' ' || coalesce(city, '') || ' ' || coalesce(state, '') || ' ' || coalesce(zip, ''), '[^a-zA-Z0-9]+', ' ', 'g'))
  ) stored,
  apn text,
  list_price numeric not null default 0,
  sold_price numeric,
  sold_date date,
  beds numeric,
  baths numeric,
  sqft integer,
  year_built integer,
  dom integer default 0,
  agent_name text,
  agent_email text,
  agent_phone text,
  brokerage text,
  legal_description text,
  lot text,
  block text,
  addition text,
  hoa_name text,
  hoa_fee numeric,
  hoa_frequency text,
  remarks text,
  status text not null default 'active',
  source text not null default 'csv',
  source_url text,
  imported_batch_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists properties_owner_mls_unique
  on properties(owner_id, lower(coalesce(mls_id, '')))
  where mls_id is not null and mls_id <> '';

create index if not exists properties_owner_address_trgm
  on properties using gin (address_key gin_trgm_ops);

create index if not exists properties_owner_status_dom
  on properties(owner_id, status, dom desc);

create table if not exists import_batches (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  file_name text,
  source text not null default 'mls_csv',
  rows_total integer not null default 0,
  rows_imported integer not null default 0,
  rows_skipped integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists contract_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  pdf_file_name text not null,
  pdf_storage_path text,
  version text not null default 'starter-map',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists template_fields (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references contract_templates(id) on delete cascade,
  label text not null,
  source text not null,
  page integer not null,
  x numeric not null,
  y numeric not null,
  width numeric not null,
  height numeric,
  created_at timestamptz not null default now()
);

create table if not exists email_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  subject text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists offers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  property_id uuid not null references properties(id) on delete restrict,
  buyer_id uuid not null references buyers(id) on delete restrict,
  price numeric not null,
  price_type text default 'exact',
  emd numeric not null default 5000,
  closing_days integer not null default 14,
  inspection_days integer not null default 3,
  template_name text not null,
  generate_mode text default 'search',
  delivery_channel text default 'gohighlevel',
  email_template_id uuid references email_templates(id) on delete set null,
  email_subject text,
  email_body text,
  status text not null default 'draft',
  follow_up_at date,
  notes text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create index if not exists offers_owner_created_at on offers(owner_id, created_at desc);
create index if not exists offers_owner_status_followup on offers(owner_id, status, follow_up_at);

create table if not exists offer_memory (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  offer_id uuid references offers(id) on delete set null,
  property_id uuid references properties(id) on delete set null,
  mls_id text,
  address_key text not null,
  full_address text not null,
  agent_name text,
  agent_email text,
  buyer_name text,
  offer_price numeric,
  channel text not null,
  template_name text,
  sent_at timestamptz not null default now()
);

create index if not exists offer_memory_owner_address on offer_memory(owner_id, address_key);
create index if not exists offer_memory_owner_mls on offer_memory(owner_id, lower(coalesce(mls_id, '')));

create table if not exists generated_documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  offer_id uuid references offers(id) on delete cascade,
  storage_path text not null,
  file_name text not null,
  mime_type text not null default 'application/pdf',
  byte_size bigint,
  created_at timestamptz not null default now()
);

create table if not exists integrations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  provider text not null check (provider in ('gohighlevel', 'gmail', 'supabase', 'zapier')),
  label text,
  config jsonb not null default '{}'::jsonb,
  encrypted_secret text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table profiles enable row level security;
alter table buyers enable row level security;
alter table properties enable row level security;
alter table import_batches enable row level security;
alter table contract_templates enable row level security;
alter table template_fields enable row level security;
alter table email_templates enable row level security;
alter table offers enable row level security;
alter table offer_memory enable row level security;
alter table generated_documents enable row level security;
alter table integrations enable row level security;

-- RLS policy pattern for owner-scoped tables:
-- create policy "owner access" on buyers
--   for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
-- Repeat for each owner_id table after profiles are seeded.
