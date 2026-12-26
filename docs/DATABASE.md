# Signal database design

## Current tables

| Table | Purpose | Sensitive content |
| --- | --- | --- |
| reports | Submitted incidents and status | Raw report text and submitted URL |
| indicators | Extracted observable indicators | May contain contact or payment identifiers |
| campaigns | Possible coordinated activity | Campaign summaries and review status |
| campaign_reports | Report membership and heuristic match score | Relationship metadata |
| report_evidence | Explicit evidence for a report/campaign link | Explanations may contain indicator values |
| report_rate_limits | Request counts keyed by an HMAC hash | No raw IP address is stored |
| analyst_profiles | Explicit analyst/admin role assignments | Internal user IDs and roles |
| audit_events | Append-only campaign and report moderation history | Analyst IDs and decision notes |

## Access model

- Row-level security is enabled on application tables.
- The service-role key is used only in server-side code.
- Browser clients must not receive service-role credentials.
- No public read/write policies are currently intended.
- The rate-limit RPC runs as SECURITY INVOKER, uses an empty search path, and is executable only by the Supabase service_role.
- The rate-limit table revokes table privileges from anon and authenticated and grants the required table privileges to service_role.
- Analyst role and audit tables are server-only. The audit table grants service_role select/insert but not update/delete/truncate.

## Transactional ingestion

The ingest_report function creates the report, stores extracted indicators, finds the strongest exact-indicator match, creates or reuses a possible campaign, writes report links and evidence, and updates report status in one PostgreSQL transaction. Campaign read models derive their shared-indicator list from `report_evidence.indicator_id`, not from every indicator found in the linked reports. Any raised error rolls back all of those writes.

The function uses SECURITY INVOKER with an empty search path and is executable only by service_role. Application tables explicitly revoke access from anon and authenticated and grant the required CRUD privileges to service_role. Transaction-level advisory locks are acquired in stable indicator order to reduce duplicate campaign creation for concurrent reports that share exact indicators.

## Rate-limit design

The report API computes an HMAC-SHA256 digest of the client IP using a dedicated server-side `RATE_LIMIT_HMAC_SECRET`. Only the 64-character hexadecimal digest is sent to the database. Keep this secret separate from the Supabase service-role key. Generate a strong value with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` and configure it in local and deployment environments.

The consume_report_rate_limit function uses one atomic upsert per digest and a fixed time window. The default API policy is five submissions per 60 seconds. Concurrent requests share the same database counter, including requests handled by different server instances.

Rotating `RATE_LIMIT_HMAC_SECRET` changes the HMAC namespace and effectively resets existing per-IP buckets. The secret must remain server-only and should be rotated deliberately. Production ingestion also requires `TRUSTED_CLIENT_IP_HEADER` to name a single-IP request header that the deployment proxy overwrites. The application rejects missing, malformed, or comma-separated values instead of trusting arbitrary `x-forwarded-for` input. Verify the provider's exact behavior before configuring it.

## Applying schema changes

Run the complete supabase/schema.sql file in the Supabase SQL editor for a new project. For an existing project, use a tracked Supabase CLI migration for schema changes. The rate-limit table and function are currently in the base schema file. Generate a CLI migration locally when the project workspace is online, rather than hand-naming a migration file. Confirm the RPC exists before deploying the updated report API.

## Indicator verification

The follow-on SQL patch adds `verification_status` (`extracted`, `confirmed`, `rejected`), `verified_by`, and `verified_at` to indicators. New indicators default to `extracted`. The `review_indicator` RPC checks analyst role, locks the indicator, updates its verification state, and appends an indicator audit event in one transaction. The audit event is private and is returned only through the analyst report API.

## Exact duplicate candidate detection

The follow-on SQL patch adds `ingest_report_with_duplicate_check`. It normalizes whitespace and case in the report body, then includes the submitted type and URL in a transient MD5 fingerprint. A transaction advisory lock serializes identical checks. The database then compares normalized text and metadata exactly before setting `duplicateCandidate`, so hash collisions do not cause false matches. The fingerprint is not persisted. Every submission is still inserted independently and passed through the original `ingest_report` transaction, preserving separate community evidence and campaign correlation. Different wording is not treated as an exact duplicate.

## Report moderation and rate-limit retention

The manual SQL patch `supabase/patches/report_moderation_and_retention.sql` extends audit event entity/action constraints and adds `review_report`. Report actions (`review`, `request_evidence`, `dismiss`) update report status and append an audit event in one transaction. Request-evidence actions require a note of at least five characters; this records an analyst request internally and does not message the anonymous reporter.

The same patch adds `cleanup_report_rate_limits(interval)`, restricted to `service_role`. It removes rate-limit rows older than the supplied retention interval (default two days; allowed range one hour to 90 days). The patch does not install a scheduler. Schedule a daily call through the hosting provider or Supabase scheduler and monitor its result.

## Known database limitations

- Transactional ingestion and advisory-lock behavior have not yet been tested against the live Signal database.
- Rate-limit cleanup exists as a function but still needs a scheduled invocation and live verification.
- Analyst role and append-only campaign/report audit tables are implemented in the base schema and SQL patch but not yet applied or integration-tested.
- There is no formal report retention/deletion workflow yet.
- Match scores are heuristic and have not been calibrated against a labelled dataset.
