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

-- Durable report submission throttling. Store only an HMAC of the client IP.
create table if not exists public.report_rate_limits (
  key_hash text primary key check (length(key_hash) = 64),
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0 check (request_count >= 0)
);

alter table public.report_rate_limits enable row level security;
revoke all on table public.report_rate_limits from anon, authenticated;
grant select, insert, update, delete on table public.report_rate_limits to service_role;

create or replace function public.consume_report_rate_limit(
  p_key_hash text,
  p_max_requests integer default 5,
  p_window_seconds integer default 60
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_count integer;
begin
  if p_key_hash !~ '^[a-f0-9]{64}$'
    or p_max_requests < 1 or p_max_requests > 100
    or p_window_seconds < 1 or p_window_seconds > 3600 then
    raise exception 'Invalid rate limit parameters';
  end if;

  insert into public.report_rate_limits (key_hash, window_started_at, request_count)
  values (p_key_hash, now(), 1)
  on conflict (key_hash) do update
  set
    window_started_at = case
      when public.report_rate_limits.window_started_at <= now() - make_interval(secs => p_window_seconds)
      then now()
      else public.report_rate_limits.window_started_at
    end,
    request_count = case
      when public.report_rate_limits.window_started_at <= now() - make_interval(secs => p_window_seconds)
      then 1
      else public.report_rate_limits.request_count + 1
    end
  returning request_count into current_count;

  return current_count <= p_max_requests;
end;
$$;

revoke all on function public.consume_report_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_report_rate_limit(text, integer, integer) to service_role;
