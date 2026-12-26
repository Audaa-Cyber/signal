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

-- Keep application tables server-only until reviewed browser policies exist.
revoke all on table
  public.reports,
  public.indicators,
  public.campaigns,
  public.campaign_reports,
  public.report_evidence
from anon, authenticated;
grant select, insert, update, delete on table
  public.reports,
  public.indicators,
  public.campaigns,
  public.campaign_reports,
  public.report_evidence
to service_role;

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


-- Atomically create a report, persist its indicators, and attach evidence-backed
-- exact-match campaign relationships. Any failure rolls back the full operation.
create or replace function public.ingest_report(
  p_content text,
  p_category text,
  p_submitted_type text,
  p_submitted_url text,
  p_indicators jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  new_report_id uuid;
  new_report_created_at timestamptz;
  incoming_indicator jsonb;
  matched_report_id uuid;
  matched_campaign_id uuid;
  matched_campaign_name text;
  matched_score integer := 0;
  shared_indicators jsonb := '[]'::jsonb;
  lock_key text;
begin
  if p_content is null or length(btrim(p_content)) < 20 or length(p_content) > 12000 then
    raise exception 'Invalid report content';
  end if;
  if coalesce(p_category, '') = '' or length(p_category) > 80 then
    raise exception 'Invalid report category';
  end if;
  if coalesce(p_submitted_type, '') = '' or length(p_submitted_type) > 80 then
    raise exception 'Invalid submitted type';
  end if;
  if p_submitted_url is not null and length(p_submitted_url) > 2048 then
    raise exception 'Submitted URL is too long';
  end if;
  if coalesce(jsonb_typeof(p_indicators), '') <> 'array'
    or jsonb_array_length(p_indicators) > 40 then
    raise exception 'Invalid indicators payload';
  end if;

  insert into public.reports (content, category, submitted_type, submitted_url, status, is_simulated)
  values (p_content, p_category, p_submitted_type, p_submitted_url, 'new', false)
  returning id, created_at into new_report_id, new_report_created_at;

  for incoming_indicator in
    select entry.value from jsonb_array_elements(p_indicators) as entry(value)
  loop
    if coalesce(incoming_indicator->>'type', '') not in ('domain', 'handle', 'phone', 'payment', 'brand')
      or coalesce(incoming_indicator->>'value', '') = ''
      or length(incoming_indicator->>'value') > 300
      or coalesce(incoming_indicator->>'normalized_value', '') = ''
      or length(incoming_indicator->>'normalized_value') > 300 then
      raise exception 'Invalid indicator';
    end if;

    insert into public.indicators (report_id, type, value, normalized_value)
    values (
      new_report_id,
      incoming_indicator->>'type',
      btrim(incoming_indicator->>'value'),
      lower(btrim(incoming_indicator->>'normalized_value'))
    );
  end loop;

  -- Serialize reports that share any exact indicator to prevent duplicate
  -- campaign creation when matching submissions arrive concurrently.
  for lock_key in
    select distinct type || ':' || normalized_value
    from public.indicators
    where report_id = new_report_id
    order by 1
  loop
    perform pg_advisory_xact_lock(hashtextextended(lock_key, 0));
  end loop;

  select candidates.report_id, candidates.match_score
    into matched_report_id, matched_score
  from (
    select exact_matches.report_id,
      least(100, sum(exact_matches.weight))::integer as match_score
    from (
      select prior.report_id, current_indicator.type, current_indicator.normalized_value,
        max(case current_indicator.type
          when 'domain' then 40
          when 'handle' then 35
          when 'phone' then 35
          when 'payment' then 40
          when 'brand' then 20
          else 0
        end) as weight
      from public.indicators as current_indicator
      join public.indicators as prior
        on prior.type = current_indicator.type
        and prior.normalized_value = current_indicator.normalized_value
        and prior.report_id <> new_report_id
      join public.reports as prior_report
        on prior_report.id = prior.report_id
      where current_indicator.report_id = new_report_id
        and prior_report.is_simulated = false
        and prior_report.status <> 'dismissed'
      group by prior.report_id, current_indicator.type, current_indicator.normalized_value
    ) as exact_matches
    group by exact_matches.report_id
    having sum(exact_matches.weight) >= 35
  ) as candidates
  order by candidates.match_score desc, candidates.report_id
  limit 1;

  if matched_report_id is not null then
    select campaign_id into matched_campaign_id
    from public.campaign_reports
    where report_id = matched_report_id
    order by match_score desc
    limit 1;

    if matched_campaign_id is null then
      insert into public.campaigns (
        name, category, confidence_label, status, summary, is_simulated
      )
      values (
        p_category || ' pattern',
        p_category,
        'Possible connection',
        'unverified',
        'Automatically grouped from exact shared indicators. Requires human review.',
        false
      )
      returning id, name into matched_campaign_id, matched_campaign_name;
    else
      select name into matched_campaign_name
      from public.campaigns
      where id = matched_campaign_id;

      update public.campaigns
      set updated_at = now()
      where id = matched_campaign_id;
    end if;

    insert into public.campaign_reports (campaign_id, report_id, match_score)
    values
      (matched_campaign_id, new_report_id, matched_score),
      (matched_campaign_id, matched_report_id, matched_score)
    on conflict (campaign_id, report_id)
    do update set match_score = greatest(public.campaign_reports.match_score, excluded.match_score);

    insert into public.report_evidence (
      campaign_id, report_id, indicator_id, evidence_type, explanation
    )
    select distinct on (current_indicator.id)
      matched_campaign_id,
      new_report_id,
      current_indicator.id,
      current_indicator.type,
      'Exact shared ' || current_indicator.type || ' indicator.'
    from public.indicators as current_indicator
    join public.indicators as prior
      on prior.type = current_indicator.type
      and prior.normalized_value = current_indicator.normalized_value
      and prior.report_id = matched_report_id
    where current_indicator.report_id = new_report_id
    order by current_indicator.id;

    select coalesce(
      jsonb_agg(current_indicator.type || ': ' || current_indicator.value order by current_indicator.type, current_indicator.value),
      '[]'::jsonb
    )
    into shared_indicators
    from public.indicators as current_indicator
    join public.indicators as prior
      on prior.type = current_indicator.type
      and prior.normalized_value = current_indicator.normalized_value
      and prior.report_id = matched_report_id
    where current_indicator.report_id = new_report_id;

    update public.reports
    set status = 'correlated'
    where id = new_report_id;
  end if;

  return jsonb_build_object(
    'reportId', new_report_id,
    'createdAt', new_report_created_at,
    'correlation',
      case when matched_report_id is not null then
        jsonb_build_object(
          'status', 'possible_match',
          'id', matched_campaign_id,
          'name', matched_campaign_name,
          'matchScore', matched_score,
          'shared', shared_indicators
        )
      else
        jsonb_build_object(
          'status', 'no_exact_match',
          'note', 'No existing report shared a strong exact indicator. Similar wording alone is not enough to create a campaign.'
        )
      end
  );
end;
$$;

revoke all on function public.ingest_report(text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.ingest_report(text, text, text, text, jsonb) to service_role;


-- Analyst identities are provisioned by an administrator after the user signs in
-- through Supabase Auth. No self-service role assignment is exposed.
create table if not exists public.analyst_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('analyst', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.analyst_profiles enable row level security;
revoke all on table public.analyst_profiles from public, anon, authenticated;
grant select on table public.analyst_profiles to service_role;

-- Append-only moderation history. No update/delete privileges are granted.
create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references auth.users(id),
  entity_type text not null check (entity_type in ('campaign')),
  entity_id uuid not null,
  action text not null check (action in ('review', 'confirm', 'dismiss')),
  previous_state jsonb not null,
  new_state jsonb not null,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists audit_events_entity_idx
  on public.audit_events(entity_type, entity_id, created_at desc);

alter table public.audit_events enable row level security;
revoke all on table public.audit_events from public, anon, authenticated;
revoke update, delete, truncate on table public.audit_events from service_role;
grant select, insert on table public.audit_events to service_role;

-- Campaign review and its audit event commit or roll back together.
create or replace function public.review_campaign(
  p_campaign_id uuid,
  p_actor_id uuid,
  p_action text,
  p_note text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  actor_role text;
  campaign_row public.campaigns%rowtype;
  next_status text;
  next_confidence text;
  previous_data jsonb;
  next_data jsonb;
  event_id uuid;
begin
  if p_action not in ('review', 'confirm', 'dismiss') then
    raise exception 'Invalid review action';
  end if;
  if p_note is not null and length(p_note) > 1000 then
    raise exception 'Review note is too long';
  end if;

  select role into actor_role
  from public.analyst_profiles
  where user_id = p_actor_id;

  if actor_role is null then
    raise exception 'Analyst access required';
  end if;

  select * into campaign_row
  from public.campaigns
  where id = p_campaign_id
  for update;

  if not found then
    raise exception 'Campaign not found';
  end if;
  if campaign_row.is_simulated then
    raise exception 'Simulated campaigns cannot be moderated';
  end if;
  if campaign_row.status = 'dismissed' then
    raise exception 'Dismissed campaigns cannot be changed';
  end if;

  previous_data := jsonb_build_object(
    'status', campaign_row.status,
    'confidence_label', campaign_row.confidence_label
  );

  next_status := case p_action
    when 'review' then 'under_review'
    when 'confirm' then 'confirmed'
    when 'dismiss' then 'dismissed'
  end;

  next_confidence := case p_action
    when 'review' then 'Under analyst review'
    when 'confirm' then 'Analyst reviewed'
    when 'dismiss' then 'Dismissed'
  end;

  update public.campaigns
  set status = next_status,
      confidence_label = next_confidence,
      updated_at = now()
  where id = p_campaign_id;

  next_data := jsonb_build_object(
    'status', next_status,
    'confidence_label', next_confidence
  );

  insert into public.audit_events (
    actor_id, entity_type, entity_id, action,
    previous_state, new_state, note
  )
  values (
    p_actor_id, 'campaign', p_campaign_id, p_action,
    previous_data, next_data, nullif(btrim(p_note), '')
  )
  returning id into event_id;

  return jsonb_build_object(
    'campaignId', p_campaign_id,
    'status', next_status,
    'confidence', next_confidence,
    'auditEventId', event_id
  );
end;
$$;

revoke all on function public.review_campaign(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.review_campaign(uuid, uuid, text, text) to service_role;
