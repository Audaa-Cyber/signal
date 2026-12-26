-- Signal initial schema
-- Apply in the Supabase SQL editor. Keep raw report content private.

create extension if not exists pgcrypto;

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  content text not null,
  category text not null default 'Suspicious activity',
  submitted_type text not null default 'Suspicious activity',
  submitted_url text,
  status text not null default 'new' check (status in ('new','review','correlated','dismissed')),
  is_simulated boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.indicators (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  type text not null check (type in ('domain','handle','phone','payment','brand')),
  value text not null,
  normalized_value text not null,
  created_at timestamptz not null default now()
);

create index if not exists indicators_normalized_value_idx on public.indicators(normalized_value);
create index if not exists indicators_report_id_idx on public.indicators(report_id);
create index if not exists reports_created_at_idx on public.reports(created_at desc);

create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  confidence_label text not null default 'Possible connection',
  status text not null default 'unverified' check (status in ('unverified','under_review','confirmed','dismissed')),
  summary text,
  is_simulated boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.campaign_reports (
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  report_id uuid not null references public.reports(id) on delete cascade,
  match_score integer not null default 0 check (match_score between 0 and 100),
  primary key (campaign_id, report_id)
);

create table if not exists public.report_evidence (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  report_id uuid not null references public.reports(id) on delete cascade,
  indicator_id uuid references public.indicators(id) on delete set null,
  evidence_type text not null,
  explanation text not null,
  created_at timestamptz not null default now()
);

-- No public read/write policies are intentionally enabled.
-- Use a server-side service role for ingestion and add reviewed, least-privilege
-- policies before exposing any report or campaign data to browser clients.
alter table public.reports enable row level security;
alter table public.indicators enable row level security;
alter table public.campaigns enable row level security;
alter table public.campaign_reports enable row level security;
alter table public.report_evidence enable row level security;
