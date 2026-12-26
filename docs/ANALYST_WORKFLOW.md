# Analyst review workflow

## Purpose

Signal's automated campaign matches are hypotheses. Approved analysts can review campaigns and individual reports. Every decision is written to an append-only audit table in the same database transaction as the status change.

## Authentication and authorization

- Analysts sign in with a Supabase Auth email magic link at `/analyst/login`.
- The browser uses only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- The API validates the access token with Supabase Auth.
- The API checks `analyst_profiles` for an explicitly assigned `analyst` or `admin` role.
- A successful Supabase login alone does not grant analyst permissions.
- The database review function checks the analyst profile again before changing a campaign.
- Simulated campaigns cannot be moderated.

## Provision the first analyst

1. Configure Supabase Auth email sign-in.
2. Add the deployed application URL and local development callback to the Supabase Auth redirect allowlist. The application redirects to `/campaigns` after sign-in.
3. Sign in once using the analyst's email address.
4. In the Signal Supabase SQL editor, assign the role to the matching Auth user:

```sql
insert into public.analyst_profiles (user_id, role)
select id, 'admin'
from auth.users
where email = 'approved-analyst@example.com'
on conflict (user_id)
do update set role = excluded.role;
```

Replace the example address with the approved analyst email. Do not expose role assignment through a public API. Only a trusted administrator should run this SQL.

Additional analysts should receive the `analyst` role. Reserve `admin` for people who manage analyst access.

## Review actions

| Action | Campaign state | Confidence label |
| --- | --- | --- |
| Start review | `under_review` | Under analyst review |
| Confirm finding | `confirmed` | Analyst reviewed |
| Dismiss campaign | `dismissed` | Dismissed |

A dismissed campaign cannot be changed through this workflow. It remains available by its direct investigation URL so approved analysts can inspect its audit history, but it is omitted from the active campaign list. A separate, explicitly authorized appeal/reopen process would be required if that policy changes.

## Audit history

The `audit_events` table records:
- Authenticated analyst user ID.
- Campaign ID and action.
- Previous and new campaign status/label.
- Optional analyst note.
- Timestamp.

The review RPC updates the campaign and inserts the audit event in one transaction. If the audit insert fails, the status change rolls back. The application service role is granted select/insert but not update/delete/truncate on the audit table.

The campaign investigation page loads audit history only through an endpoint that repeats the analyst token and role checks.

## Source report access

Campaign investigations link to a private report evidence page at `/reports/:id`. The page fetches raw report content, submitted URL, and extracted indicators only after the browser session is validated by the report API and the user has an explicit analyst/admin role. Phone and payment indicators are masked by default with an analyst-controlled reveal toggle. Submitted URLs are displayed as text and are not fetched by Signal. Simulated reports are not linked to the live evidence endpoint.

## Indicator verification

Every extracted indicator begins with status `extracted`. In the private report evidence view, an approved analyst can confirm or reject each indicator and add an optional note. The database records the reviewer, timestamp, previous/new status, and note in the append-only audit history. These states distinguish machine extraction from analyst-verified evidence; a confirmed indicator still does not establish attacker identity or campaign attribution.

The API endpoint is `POST /api/indicators/:id/review` with `confirm_indicator` or `reject_indicator`. It uses the same Supabase Auth and analyst-role checks as report/campaign moderation.

## Report review actions

On `/reports/:id`, approved analysts can start a review, request additional evidence, or dismiss a report. A request-evidence action requires a note of at least five characters. This is an internal analyst record only: Signal does not currently have reporter accounts or a messaging channel, so it does not send the request to the original anonymous reporter. Dismissed reports are read-only. Report actions and notes appear in the private report audit timeline.

The report moderation RPC writes the report status and audit event in one transaction. Simulated reports cannot be moderated.

## API

- `GET /api/reports/:id`: analyst-only source report, indicator details, and report audit history.
- `POST /api/reports/:id`: analyst-only `review`, `request_evidence`, or `dismiss` action.
- `POST /api/campaigns/:id/review`: authenticated campaign review action.
- `GET /api/campaigns/:id/review`: authenticated audit history.

Both endpoints require `Authorization: Bearer <supabase-access-token>`.

## Deployment checklist

- [ ] Apply `supabase/schema.sql`, then generate a tracked CLI migration with `supabase migration new report_moderation_and_retention`, copying in the reviewed SQL from `supabase/patches/report_moderation_and_retention.sql`, and apply it to the dedicated Signal Supabase project.
- [ ] Configure the public Supabase URL and anon key in the deployment environment.
- [ ] Configure Supabase Auth email provider and redirect URLs.
- [ ] Provision the first administrator through the SQL editor.
- [ ] Verify anonymous requests receive HTTP 401.
- [ ] Verify authenticated non-analysts receive HTTP 403.
- [ ] Verify an analyst can review a live campaign.
- [ ] Verify demo campaigns cannot be changed.
- [ ] Verify dismissed campaigns cannot be reopened.
- [ ] Verify every campaign and report action creates an audit event and failed writes roll back.
