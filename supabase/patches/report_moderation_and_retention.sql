-- Signal report moderation, audit timeline, and rate-limit retention.
-- Apply after the base supabase/schema.sql migration.

alter table public.audit_events
  drop constraint if exists audit_events_entity_type_check;
alter table public.audit_events
  add constraint audit_events_entity_type_check
  check (entity_type in ('campaign', 'report'));

alter table public.audit_events
  drop constraint if exists audit_events_action_check;
alter table public.audit_events
  add constraint audit_events_action_check
  check (action in ('review', 'confirm', 'dismiss', 'request_evidence'));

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
