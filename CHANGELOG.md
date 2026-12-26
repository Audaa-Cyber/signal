# Changelog

Notable project changes are recorded here. This is a human-readable summary; Git commit history contains the exact diffs.

## Unreleased

- Committed `package-lock.json` and switched GitHub Actions to `npm ci` with dependency caching; run #367 passed the complete CI pipeline.



- Added explicit `extracted`, `confirmed`, and `rejected` indicator states with analyst-only confirm/reject actions and append-only audit events. Public campaign views hide rejected indicator values.
- Added indicator verification history to the private analyst report timeline.



- Added exact duplicate-candidate detection using normalized text plus submitted type/URL, transaction advisory locking, and exact-value comparison. Each report is still stored independently; near-duplicate wording is not merged.
- The report form explains when an exact match was previously received while preserving the new report as independent evidence.



- Centralized streaming JSON parsing with hard byte limits and applied it to report submissions and campaign/report moderation endpoints.
- Added regression tests for malformed JSON, non-object payloads, oversized bodies, and valid bounded objects.



- Added strict trusted-proxy client IP resolution. Production report ingestion now fails closed unless a configured proxy-controlled header supplies one valid IP; comma-separated forwarding chains are rejected.
- Added structured, allowlisted operational logs for report ingestion and analyst moderation without raw report text, URLs, IPs, indicator values, tokens, or user IDs.
- Extracted report payload validation into a reusable helper and added regression tests for malformed payloads, content/URL bounds, and accepted submissions.
- Added a labelled intelligence evaluation fixture covering domain, handle, international phone, payment-ID, and brand evidence cases.
- Tightened domain parsing to reject malformed host labels and partial suffix false positives.
- Added shared application loading/error states and empty states for the dashboard, campaign list, and intelligence feed; report submission already has loading, success, and error states.
- Kept campaign audit notes out of public server-rendered data and merged evidence provenance with analyst status events only inside the analyst-authorized timeline.



- Added analyst-only report review, request-evidence, and dismissal actions backed by an atomic report-status/audit-event transaction.
- Added private report moderation history and an analyst-facing report audit timeline.
- Added a combined campaign investigation timeline for evidence provenance and analyst decisions.
- Added conservative redaction for email addresses, phone-like values, credential assignments, and sensitive URL query parameters in public campaign summaries, with regression cases for API-key assignments and URL tokens.
- Added a service-role-only cleanup function for expired rate-limit rows; scheduling remains an operations task.
- Added the follow-on SQL patch for report moderation and rate-limit retention. It must be applied after the base schema (and after generating the corresponding Supabase CLI migration locally).



- Corrected campaign shared-indicator displays to use recorded evidence references only, avoiding unrelated indicators being presented as shared.

- Kept dismissed campaign investigation pages accessible by direct URL so analysts can inspect their audit history; dismissed campaigns remain absent from the active list.

- Made the CI dependency audit a blocking check when vulnerabilities are reported.

- Disabled caching for private analyst report and audit-history responses.

- Added analyst-only source report details with raw submission access and masked-by-default sensitive indicators.
- Linked live campaign reports to the private evidence viewer while leaving simulated report cards non-interactive.

- Patched Next.js to 15.5.31 and overrode the transitive PostCSS dependency to 8.5.35; GitHub Actions run #141 reported zero npm audit vulnerabilities.

- Added regression coverage ensuring AI-proposed domains and handles are present in source evidence.

- Hardened deterministic indicator normalization and prevented email addresses from being misclassified as social handles.
- Added source-evidence validation, response bounds, and an 8-second timeout for optional AI extraction.
- Added an initial intelligence regression test suite and included it in CI.

- Added a 16 KB streaming request-body limit before report JSON parsing.

- Separated the rate-limit HMAC secret from the Supabase service-role key.

- Added Supabase Auth magic-link sign-in for analysts and explicit analyst/admin role checks.
- Added campaign review, confirm, and dismiss actions with atomic append-only audit events.
- Added analyst-only audit history in campaign investigations.
- Added analyst workflow documentation and updated product, security, database, and testing requirements.

- Added one transactional database function for report, indicator, campaign, and evidence writes.
- Added advisory locks to reduce duplicate campaign creation from concurrent reports sharing exact indicators.
- Updated report API validation and project documentation for transactional ingestion.

- Added Supabase-backed atomic rate limiting for report submissions.
- Added HMAC hashing of client IPs before rate-limit persistence.
- Added rate-limit schema and service-role-only RPC permissions with SECURITY INVOKER and explicit table grants.
- Updated the API to fail closed with HTTP 503 when rate-limit database setup is unavailable.
- Updated README, architecture, and threat-model documentation for the new ingestion controls.
- Added TODO, PRD, database, security, testing, roadmap, decisions, build log, and project journal documentation.
- Pending: apply and verify the database migration; add automated tests; make report/correlation writes transactional.

## 2026-12-27

- Added live Supabase read models for dashboard metrics, feed, campaign list, and campaign detail.
- Replaced fabricated campaign relationship visualization with stored evidence relationships.
- Masked phone and payment identifiers in campaign views.
- Removed placeholder dashboard operational metrics.

## 2026-12-26

- Established the Next.js and Supabase project foundation.
- Added report ingestion, indicator extraction, and initial exact-match campaign correlation.
- Added campaign and feed surfaces, initial architecture, and threat-model documentation.
