# Signal TODO

Last updated: 2026-12-27

This is the active engineering checklist. A task is not marked complete merely because code was written; verification evidence is required.

## Current milestone: live database integration and production verification

- [x] Replace process-local in-memory throttling with a Supabase-backed atomic rate-limit RPC.
- [x] HMAC-hash the client IP with a dedicated server-side secret before sending the key to Supabase; do not persist raw IP addresses.
- [ ] Configure `RATE_LIMIT_HMAC_SECRET` in local and production environments and verify missing-secret behavior.
- [x] Restrict the rate-limit RPC to the Supabase service role.
- [ ] Apply `supabase/schema.sql`, generate a tracked Supabase CLI migration from `supabase/patches/report_moderation_and_retention.sql`, and apply it to the dedicated Signal project.
- [ ] Verify missing/malformed Supabase configuration returns a controlled 503 without bypassing throttling.
- [ ] Verify the first five submissions are accepted and the next submission within 60 seconds is rejected.
- [ ] Verify rate-limit state is shared across separate server instances.
- [x] Add unit tests for malformed report payloads, URL schemes, size bounds, and accepted payloads.
- [x] Centralize bounded streaming JSON parsing and apply limits to public report submissions and analyst moderation endpoints.
- [ ] Add live API/database tests for rate limiting, missing configuration, RPC failures, and database rollback.
- [x] Replace the multi-request report/correlation writes with one database transaction/RPC.
- [x] Serialize exact-indicator matching with transaction-level advisory locks to reduce concurrent duplicate campaigns.
- [ ] Verify transaction rollback and concurrent campaign behavior against Supabase.
- [x] Add a service-role-only cleanup function for expired rate-limit rows.
- [ ] Schedule and verify the cleanup function in the target Supabase/hosting environment.

## Intelligence quality

- [x] Add an initial labelled evaluation dataset for domains, handles, international phone values, payment identifiers, and brands; broaden it with real-world examples before calibration.
- [x] Add source-evidence validation tests for AI-extracted domains, handles, payment IDs, and brands with exact-token boundaries.
- [x] Tighten URL/domain parsing against malformed host labels and partial suffix false positives; continue expanding the labelled corpus.
- [x] Add initial regression tests for URL domains, phone numbers, handles, and preliminary classifications.
- [ ] Expand normalization tests to payment identifiers, brands, international edge cases, and false positives.
- [x] Separate extracted, confirmed, and rejected indicator states in the database model and analyst report UI.
- [ ] Verify indicator confirmation/rejection authorization and audit writes against the live database.
- [ ] Calibrate match scores against labelled examples; do not present heuristic scores as probabilities.
- [x] Add exact duplicate-candidate detection using normalized content plus submitted type/URL, serialized with a transaction advisory lock; every submission is still stored independently and wording similarity is never used.
- [ ] Verify exact duplicate-candidate detection, concurrent submissions, and near-duplicate handling against the live database.

## Investigation and moderation

- [x] Add analyst-only campaign review actions: start review, confirm, dismiss.
- [x] Add append-only campaign audit events with actor, previous/new state, note, and timestamp.
- [x] Add Supabase Auth email magic-link sign-in and explicit analyst role checks.
- [ ] Apply analyst schema changes and provision the first admin in the dedicated Signal Supabase project.
- [ ] Verify 401/403 authorization, review actions, audit writes, and rollback behavior against Supabase.
- [x] Keep dismissed investigations accessible by direct URL for audit review while excluding them from the active campaign list.
- [x] Mark analyst report and audit-history API responses private/no-store to prevent caching.
- [x] Add report-level review, request-more-evidence, and dismissal actions with transactional audit writes.
- [x] Add an analyst-only source report view with raw submission and extracted indicators.
- [x] Link live campaign reports to the private evidence view; keep simulated reports non-interactive.
- [x] Derive campaign shared indicators only from stored report_evidence indicator references.
- [x] Display the exact masked indicator supporting each recorded campaign link.
- [ ] Verify evidence rows and indicator provenance against live Supabase data.
- [x] Add conservative redaction for email addresses, phone-like values, credential assignments, and sensitive URL query values in public campaign summaries.
- [x] Add campaign status/audit and evidence provenance to the investigation timeline.
- [x] Add a report moderation audit timeline to the private analyst report view.

## Community and privacy

- [x] Define the no-account anonymous reporter model and MVP IP-HMAC rate-limit controls in `docs/REPORTER_PRIVACY.md`.
- [ ] Verify the production proxy, schedule rate-limit cleanup, and add bot/edge abuse controls.
- [ ] Add user feedback on report usefulness without exposing reporter identity.
- [ ] Define contribution scoring only after moderation and abuse protections exist.
- [ ] Approve and implement the proposed report retention/deletion policy in `docs/RETENTION_POLICY_DRAFT.md`; no automated report deletion is active.
- [ ] Review public redaction against a labelled privacy test corpus before enabling public report-derived summaries.

## Product and operations

- [x] Add shared loading/error states plus empty, loading, error, and success states across dashboard, campaign, feed, and report submission views.
- [x] Add allowlisted structured operational events without raw report text, submitted URLs, IP addresses, indicator values, tokens, or user IDs to ingestion and analyst moderation APIs.
- [x] Replace process-local throttling with a database-backed shared rate limit.
- [ ] Add bot detection, abuse monitoring, trusted-proxy verification, and edge-level quotas.
- [x] Configure GitHub Actions to run typecheck, lint, tests, and production build.
- [x] Get a green CI run for the application baseline (GitHub Actions run #73).
- [x] Get a green CI run for analyst moderation and bounded report parsing (GitHub Actions run #105).
- [x] Verify the final lockfile-backed `npm ci` workflow, including typecheck, lint, tests, audit, and production build (run #367).
- [x] Verify private analyst report detail, no-store responses, and the blocking dependency audit gate in CI (run #178).
- [x] Generate and commit `package-lock.json` from the CI dependency resolution step (commit `152801b`).
- [x] Switch CI to `npm ci` with npm dependency caching; GitHub Actions run #367 passed the full pipeline.
- [x] Make CI fail if npm audit reports any dependency vulnerabilities.
- [x] Confirm the Next.js 15.5.31 and PostCSS 8.5.35 patch removes all npm audit findings (CI run #141: zero vulnerabilities).
- [ ] Run local typecheck, lint, tests, and production build.
- [ ] Deploy and verify the full report-to-investigation flow.
- [ ] Complete mobile, keyboard, reduced-motion, and screen-reader QA.
- [ ] Configure `TRUSTED_CLIENT_IP_HEADER` only after verifying that the deployment provider overwrites the selected single-IP header; production submissions intentionally fail closed until then.

## Verification rule

A feature moves to Done only after implementation and a recorded verification result. Items marked pending are not production-ready. The report-moderation SQL patch and cleanup RPC are code-complete but remain unapplied and unverified until the dedicated Signal database is configured.
