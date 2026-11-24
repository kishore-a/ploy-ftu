-- Ploy Launchpad schema.
-- All access goes through the server with the secret key; RLS is enabled with no policies,
-- so the publishable key (if ever exposed) can read or write nothing.

create extension if not exists pgcrypto;

create table if not exists workspaces (
  id uuid primary key default gen_random_uuid(),
  ip_hash text not null,
  input text,
  business_name text,
  persona text check (persona in ('shop', 'saas', 'local', 'content')),
  goal_id text,
  route_variant text,
  plan_shown boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists workspaces_ip_recent on workspaces (ip_hash, created_at desc);

create table if not exists brands (
  workspace_id uuid primary key references workspaces (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists assets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces (id) on delete cascade,
  kind text not null check (kind in ('ad_image')),
  storage_path text not null,
  public_url text not null,
  prompt text not null,
  created_at timestamptz not null default now()
);
create index if not exists assets_workspace on assets (workspace_id);

create table if not exists pages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null unique references workspaces (id) on delete cascade,
  slug text not null unique,
  kind text not null check (kind in ('site', 'landing', 'comparison')),
  content jsonb not null,
  published_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists messages (
  workspace_id uuid primary key references workspaces (id) on delete cascade,
  ui_messages jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists routes (
  persona text not null,
  goal_id text not null,
  goal_label text not null,
  variant text not null default 'a',
  first_win text not null check (first_win in ('ads', 'comparison', 'site')),
  next_steps jsonb not null,
  upgrade_offer jsonb not null,
  sort_order int not null default 0,
  active boolean not null default true,
  primary key (persona, goal_id, variant)
);

create table if not exists events (
  id bigserial primary key,
  workspace_id uuid references workspaces (id) on delete set null,
  name text not null,
  props jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists events_name_time on events (name, created_at desc);
create index if not exists events_time on events (created_at desc);

create table if not exists scrape_cache (
  domain text primary key,
  result jsonb not null,
  fetched_at timestamptz not null default now()
);

create table if not exists schedules (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces (id) on delete cascade,
  ploybook text not null,
  cadence text not null,
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);

alter table workspaces enable row level security;
alter table brands enable row level security;
alter table assets enable row level security;
alter table pages enable row level security;
alter table messages enable row level security;
alter table routes enable row level security;
alter table events enable row level security;
alter table scrape_cache enable row level security;
alter table schedules enable row level security;

-- Public bucket for generated images (copied from fal, whose URLs expire).
insert into storage.buckets (id, name, public)
values ('assets', 'assets', true)
on conflict (id) do nothing;
