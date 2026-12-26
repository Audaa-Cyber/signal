-- Signal report moderation, audit timeline, and rate-limit retention.
-- Apply after the base supabase/schema.sql migration.

alter table public.audit_events
  drop constraint if exists audit_events_entity_type_check;
alter table public.audit_events
  add constraint audit_events_entity_type_check
  check (entity_type in ('campaign', 'report', 'indicator'));

alter table public.audit_events
  drop constraint if exists audit_events_action_check;
alter table public.audit_events
  add constraint audit_events_action_check
  check (action in ('review', 'confirm', 'dismiss', 'request_evidence', 'confirm_indicator', 'reject_indicator'));

create index if not exists reports_status_created_at_idx
  on public.reports(status, created_at desc);

create or replace function public.review_report(
  p_report_id uuid,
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
  report_row public.reports%rowtype;
  next_status text;
  event_id uuid;
  previous_data jsonb;
  next_data jsonb;
begin
  if p_action not in ('review', 'request_evidence', 'dismiss') then
    raise exception 'Invalid report review action';
  end if;
  if p_note is not null and length(p_note) > 1000 then
    raise exception 'Review note is too long';
  end if;
  if p_action = 'request_evidence' and coalesce(length(btrim(p_note)), 0) < 5 then
    raise exception 'Add a note describing the additional evidence needed';
  end if;

  select role into actor_role
  from public.analyst_profiles
  where user_id = p_actor_id;
  if actor_role is null then
    raise exception 'Analyst access required';
  end if;

  select * into report_row
  from public.reports
  where id = p_report_id
  for update;
  if not found then
    raise exception 'Report not found';
  end if;
  if report_row.is_simulated then
    raise exception 'Simulated reports cannot be moderated';
  end if;
  if report_row.status = 'dismissed' then
    raise exception 'Dismissed reports cannot be changed';
  end if;

  previous_data := jsonb_build_object('status', report_row.status);
  next_status := case
    when p_action = 'dismiss' then 'dismissed'
    else 'review'
  end;

  update public.reports
  set status = next_status
  where id = p_report_id;

  next_data := jsonb_build_object(
    'status', next_status,
    'action', p_action
  );

  insert into public.audit_events (
    actor_id, entity_type, entity_id, action,
    previous_state, new_state, note
  )
  values (
    p_actor_id, 'report', p_report_id, p_action,
    previous_data, next_data, nullif(btrim(p_note), '')
  )
  returning id into event_id;

  return jsonb_build_object(
    'reportId', p_report_id,
    'status', next_status,
    'action', p_action,
    'auditEventId', event_id
  );
end;
$$;

revoke all on function public.review_report(uuid, uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.review_report(uuid, uuid, text, text)
  to service_role;

-- Run on a daily schedule from the hosting platform or Supabase scheduler.
-- The function is deliberately separate from ingest so retention cadence is explicit.
create or replace function public.cleanup_report_rate_limits(
  p_older_than interval default interval '2 days'
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  deleted_count integer;
begin
  if p_older_than < interval '1 hour' or p_older_than > interval '90 days' then
    raise exception 'Invalid retention interval';
  end if;

  delete from public.report_rate_limits
  where window_started_at < now() - p_older_than;

  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

revoke all on function public.cleanup_report_rate_limits(interval)
  from public, anon, authenticated;
grant execute on function public.cleanup_report_rate_limits(interval)
  to service_role;


-- Exact duplicate-candidate detection. This compares normalized report text plus submitted
-- type and URL; wording similarity is never used. The digest is transient and is
-- not stored. A transaction advisory lock serializes concurrent exact-match checks.
create index if not exists reports_content_fingerprint_idx
  on public.reports (
    md5(lower(regexp_replace(btrim(content), '[[:space:]]+', ' ', 'g')))
  )
  where is_simulated = false;

create or replace function public.ingest_report_with_duplicate_check(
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
  normalized_content text;
  fingerprint text;
  existing_report_id uuid;
  ingestion_result jsonb;
  duplicate_candidate boolean := false;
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
  if exists (
    select 1
    from jsonb_array_elements(p_indicators) as entry(value)
    where coalesce(entry.value->>'type', '') not in ('domain', 'handle', 'phone', 'payment', 'brand')
      or coalesce(entry.value->>'value', '') = ''
      or length(entry.value->>'value') > 300
      or coalesce(entry.value->>'normalized_value', '') = ''
      or length(entry.value->>'normalized_value') > 300
  ) then
    raise exception 'Invalid indicator';
  end if;

  normalized_content := lower(regexp_replace(btrim(p_content), '[[:space:]]+', ' ', 'g'));
  fingerprint := md5(
    normalized_content || E'\n' ||
    lower(btrim(p_submitted_type)) || E'\n' ||
    lower(btrim(coalesce(p_submitted_url, '')))
  );

  perform pg_advisory_xact_lock(hashtextextended('report-duplicate:' || fingerprint, 0));

  select id
    into existing_report_id
  from public.reports
  where is_simulated = false
    and md5(lower(regexp_replace(btrim(content), '[[:space:]]+', ' ', 'g'))) = md5(normalized_content)
    and lower(regexp_replace(btrim(content), '[[:space:]]+', ' ', 'g')) = normalized_content
    and lower(btrim(submitted_type)) = lower(btrim(p_submitted_type))
    and lower(btrim(coalesce(submitted_url, ''))) = lower(btrim(coalesce(p_submitted_url, '')))
  order by created_at desc
  limit 1;

  duplicate_candidate := existing_report_id is not null;

  -- Always preserve this submission as an independent report. Exact duplicate
  -- detection is metadata only; it must not suppress independent community evidence.
  ingestion_result := public.ingest_report(
    p_content,
    p_category,
    p_submitted_type,
    p_submitted_url,
    p_indicators
  );

  return ingestion_result || jsonb_build_object(
    'duplicateCandidate', duplicate_candidate
  );
end;
$$;

revoke all on function public.ingest_report_with_duplicate_check(text, text, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.ingest_report_with_duplicate_check(text, text, text, text, jsonb)
  to service_role;


-- Distinguish machine-extracted indicators from analyst-confirmed observables.
alter table public.indicators
  add column if not exists verification_status text not null default 'extracted';
alter table public.indicators
  add column if not exists verified_by uuid references auth.users(id);
alter table public.indicators
  add column if not exists verified_at timestamptz;

alter table public.indicators
  drop constraint if exists indicators_verification_status_check;
alter table public.indicators
  add constraint indicators_verification_status_check
  check (verification_status in ('extracted', 'confirmed', 'rejected'));

create index if not exists indicators_verification_status_idx
  on public.indicators(verification_status, created_at desc);

create or replace function public.review_indicator(
  p_indicator_id uuid,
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
  indicator_row public.indicators%rowtype;
  report_is_simulated boolean;
  report_status text;
  next_status text;
  event_id uuid;
begin
  if p_action not in ('confirm_indicator', 'reject_indicator') then
    raise exception 'Invalid indicator review action';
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

  select * into indicator_row
  from public.indicators
  where id = p_indicator_id
  for update;
  if not found then
    raise exception 'Indicator not found';
  end if;

  select is_simulated, status into report_is_simulated, report_status
  from public.reports
  where id = indicator_row.report_id
  for update;
  if report_is_simulated then
    raise exception 'Simulated indicators cannot be reviewed';
  end if;
  if report_status = 'dismissed' then
    raise exception 'Dismissed report indicators cannot be changed';
  end if;

  next_status := case p_action
    when 'confirm_indicator' then 'confirmed'
    else 'rejected'
  end;

  update public.indicators
  set verification_status = next_status,
      verified_by = p_actor_id,
      verified_at = now()
  where id = p_indicator_id;

  insert into public.audit_events (
    actor_id, entity_type, entity_id, action,
    previous_state, new_state, note
  )
  values (
    p_actor_id, 'indicator', p_indicator_id,
    p_action,
    jsonb_build_object('verification_status', indicator_row.verification_status),
    jsonb_build_object('verification_status', next_status),
    nullif(btrim(p_note), '')
  )
  returning id into event_id;

  return jsonb_build_object(
    'indicatorId', p_indicator_id,
    'verificationStatus', next_status,
    'auditEventId', event_id
  );
end;
$$;

revoke all on function public.review_indicator(uuid, uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.review_indicator(uuid, uuid, text, text)
  to service_role;
