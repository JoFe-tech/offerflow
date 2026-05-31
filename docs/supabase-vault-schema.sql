-- OfferFlow cloud vault + production database
-- Run this in Supabase SQL Editor before using Push/Pull or Sync production DB from the app.

create extension if not exists pg_trgm with schema extensions;

create table if not exists public.offerflow_schema_versions (
  id text primary key,
  version text not null,
  notes text,
  installed_at timestamptz not null default now()
);

alter table public.offerflow_schema_versions enable row level security;

drop policy if exists "offerflow_schema_versions authenticated select" on public.offerflow_schema_versions;

create policy "offerflow_schema_versions authenticated select"
on public.offerflow_schema_versions
for select
to authenticated
using (true);

insert into public.offerflow_schema_versions (id, version, notes, installed_at)
values (
  'production',
  '2026-05-09-cloud-search-performance',
  'Listings include indexed cloud search text, readiness fields, APN/ARV/MAO, production tables, and private contract storage.',
  now()
)
on conflict (id) do update set
  version = excluded.version,
  notes = excluded.notes,
  installed_at = excluded.installed_at;

create table if not exists public.app_vaults (
  user_id uuid not null references auth.users(id) on delete cascade,
  vault_key text not null default 'main',
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, vault_key)
);

alter table public.app_vaults enable row level security;

drop policy if exists "app_vaults owner select" on public.app_vaults;
drop policy if exists "app_vaults owner insert" on public.app_vaults;
drop policy if exists "app_vaults owner update" on public.app_vaults;
drop policy if exists "app_vaults owner delete" on public.app_vaults;

create policy "app_vaults owner select"
on public.app_vaults
for select
to authenticated
using (user_id = auth.uid());

create policy "app_vaults owner insert"
on public.app_vaults
for insert
to authenticated
with check (user_id = auth.uid());

create policy "app_vaults owner update"
on public.app_vaults
for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "app_vaults owner delete"
on public.app_vaults
for delete
to authenticated
using (user_id = auth.uid());

create table if not exists public.offerflow_listings (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  mls_id text,
  address_key text,
  apn text,
  full_address text,
  city text,
  county text,
  zip text,
  status text,
  list_price numeric,
  arv numeric,
  mao numeric,
  analysis_notes text,
  agent_name text,
  agent_email text,
  agent_phone text,
  brokerage text,
  legal_description text,
  search_text text,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.offerflow_buyers (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  entity_name text,
  signer text,
  email text,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.offerflow_offers (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  property_id text,
  buyer_id text,
  offer_price numeric,
  status text,
  delivery_channel text,
  sent_at timestamptz,
  follow_up_at date,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.offerflow_offer_memory (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  offer_id text,
  property_id text,
  mls_id text,
  address_key text,
  mls_key text,
  apn_key text,
  full_address text,
  agent_email text,
  channel text,
  sent_at timestamptz,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.offerflow_listings add column if not exists apn text;
alter table public.offerflow_listings add column if not exists city text;
alter table public.offerflow_listings add column if not exists zip text;
alter table public.offerflow_listings add column if not exists arv numeric;
alter table public.offerflow_listings add column if not exists mao numeric;
alter table public.offerflow_listings add column if not exists analysis_notes text;
alter table public.offerflow_listings add column if not exists agent_phone text;
alter table public.offerflow_listings add column if not exists brokerage text;
alter table public.offerflow_listings add column if not exists legal_description text;
alter table public.offerflow_listings add column if not exists search_text text;
alter table public.offerflow_offer_memory add column if not exists apn_key text;

create table if not exists public.offerflow_contract_templates (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  name text,
  form_type text,
  field_count integer not null default 0,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.offerflow_email_templates (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  name text,
  subject text,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.offerflow_generated_documents (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  offer_id text,
  property_id text,
  buyer_id text,
  file_name text,
  storage_bucket text,
  storage_path text,
  mime_type text,
  byte_size integer,
  generated_at timestamptz,
  channel text,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.offerflow_send_events (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  offer_id text,
  property_id text,
  buyer_id text,
  channel text,
  status text,
  recipient_email text,
  occurred_at timestamptz,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.offerflow_settings (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists offerflow_listings_user_address_idx on public.offerflow_listings (user_id, address_key);
create index if not exists offerflow_listings_user_mls_idx on public.offerflow_listings (user_id, mls_id);
create index if not exists offerflow_listings_user_apn_idx on public.offerflow_listings (user_id, apn);
create index if not exists offerflow_listings_user_status_idx on public.offerflow_listings (user_id, status);
create index if not exists offerflow_listings_user_county_price_idx on public.offerflow_listings (user_id, county, list_price);
create index if not exists offerflow_listings_user_arv_idx on public.offerflow_listings (user_id, arv);
create index if not exists offerflow_listings_user_mao_idx on public.offerflow_listings (user_id, mao);
create index if not exists offerflow_listings_user_agent_email_idx on public.offerflow_listings (user_id, agent_email);
create index if not exists offerflow_listings_user_agent_phone_idx on public.offerflow_listings (user_id, agent_phone);
create index if not exists offerflow_listings_user_brokerage_idx on public.offerflow_listings (user_id, brokerage);
create index if not exists offerflow_listings_user_search_trgm_idx on public.offerflow_listings using gin (search_text extensions.gin_trgm_ops);
create index if not exists offerflow_offers_user_property_idx on public.offerflow_offers (user_id, property_id);
create index if not exists offerflow_offers_user_sent_idx on public.offerflow_offers (user_id, sent_at desc);
create index if not exists offerflow_offers_user_channel_sent_idx on public.offerflow_offers (user_id, delivery_channel, sent_at desc);
create index if not exists offerflow_memory_user_address_idx on public.offerflow_offer_memory (user_id, address_key);
create index if not exists offerflow_memory_user_mls_idx on public.offerflow_offer_memory (user_id, mls_key);
create index if not exists offerflow_memory_user_apn_idx on public.offerflow_offer_memory (user_id, apn_key);
create index if not exists offerflow_memory_user_agent_email_idx on public.offerflow_offer_memory (user_id, agent_email);
create index if not exists offerflow_documents_user_offer_idx on public.offerflow_generated_documents (user_id, offer_id);
create index if not exists offerflow_send_events_user_offer_idx on public.offerflow_send_events (user_id, offer_id);
create index if not exists offerflow_send_events_user_occurred_idx on public.offerflow_send_events (user_id, occurred_at desc);

alter table public.offerflow_listings enable row level security;
alter table public.offerflow_buyers enable row level security;
alter table public.offerflow_offers enable row level security;
alter table public.offerflow_offer_memory enable row level security;
alter table public.offerflow_contract_templates enable row level security;
alter table public.offerflow_email_templates enable row level security;
alter table public.offerflow_generated_documents enable row level security;
alter table public.offerflow_send_events enable row level security;
alter table public.offerflow_settings enable row level security;

drop policy if exists "offerflow_listings owner all" on public.offerflow_listings;
drop policy if exists "offerflow_buyers owner all" on public.offerflow_buyers;
drop policy if exists "offerflow_offers owner all" on public.offerflow_offers;
drop policy if exists "offerflow_offer_memory owner all" on public.offerflow_offer_memory;
drop policy if exists "offerflow_contract_templates owner all" on public.offerflow_contract_templates;
drop policy if exists "offerflow_email_templates owner all" on public.offerflow_email_templates;
drop policy if exists "offerflow_generated_documents owner all" on public.offerflow_generated_documents;
drop policy if exists "offerflow_send_events owner all" on public.offerflow_send_events;
drop policy if exists "offerflow_settings owner all" on public.offerflow_settings;

create policy "offerflow_listings owner all" on public.offerflow_listings for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "offerflow_buyers owner all" on public.offerflow_buyers for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "offerflow_offers owner all" on public.offerflow_offers for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "offerflow_offer_memory owner all" on public.offerflow_offer_memory for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "offerflow_contract_templates owner all" on public.offerflow_contract_templates for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "offerflow_email_templates owner all" on public.offerflow_email_templates for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "offerflow_generated_documents owner all" on public.offerflow_generated_documents for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "offerflow_send_events owner all" on public.offerflow_send_events for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "offerflow_settings owner all" on public.offerflow_settings for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Supabase Data API grants.
-- Supabase stops granting public-schema table access by default on May 30, 2026.
-- Keep these explicit grants in place so supabase-js/PostgREST can still reach
-- OfferFlow tables while RLS policies continue limiting rows to the owner.
grant usage on schema public to authenticated, service_role;

grant select
on table public.offerflow_schema_versions
to authenticated, service_role;

grant select, insert, update, delete
on table
  public.app_vaults,
  public.offerflow_listings,
  public.offerflow_buyers,
  public.offerflow_offers,
  public.offerflow_offer_memory,
  public.offerflow_contract_templates,
  public.offerflow_email_templates,
  public.offerflow_generated_documents,
  public.offerflow_send_events,
  public.offerflow_settings
to authenticated, service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('offerflow-contracts', 'offerflow-contracts', false, 10485760, array['application/pdf'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "offerflow contracts owner select" on storage.objects;
drop policy if exists "offerflow contracts owner insert" on storage.objects;
drop policy if exists "offerflow contracts owner update" on storage.objects;
drop policy if exists "offerflow contracts owner delete" on storage.objects;

create policy "offerflow contracts owner select"
on storage.objects
for select
to authenticated
using (bucket_id = 'offerflow-contracts' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "offerflow contracts owner insert"
on storage.objects
for insert
to authenticated
with check (bucket_id = 'offerflow-contracts' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "offerflow contracts owner update"
on storage.objects
for update
to authenticated
using (bucket_id = 'offerflow-contracts' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'offerflow-contracts' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "offerflow contracts owner delete"
on storage.objects
for delete
to authenticated
using (bucket_id = 'offerflow-contracts' and (storage.foldername(name))[1] = auth.uid()::text);
