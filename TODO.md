# Signal TODO

Last updated: 2026-12-27

This is the active engineering checklist. A task is not marked complete merely because code was written; verification evidence is required.

## Current milestone: private investigation workflow and production verification

- [x] Replace process-local in-memory throttling with a Supabase-backed atomic rate-limit RPC.
- [x] HMAC-hash the client IP with a dedicated server-side secret before sending the key to Supabase; do not persist raw IP addresses.
- [ ] Configure `RATE_LIMIT_HMAC_SECRET` in local and production environments and verify missing-secret behavior.
- [x] Restrict the rate-limit RPC to the Supabase service role.
- [ ] Apply the updated supabase/schema.sql to the connected Supabase project.
- [ ] Verify missing/malformed Supabase configuration returns a controlled 503 without bypassing throttling.
- [ ] Verify the first five submissions are accepted and the next submission within 60 seconds is rejected.
- [ ] Verify rate-limit state is shared across separate server instances.
- [ ] Add automated tests for malformed requests, rate limiting, and database failures.
- [x] Replace the multi-request report/correlation writes with one database transaction/RPC.
- [x] Serialize exact-indicator matching with transaction-level advisory locks to reduce concurrent duplicate campaigns.
- [ ] Verify transaction rollback and concurrent campaign behavior against Supabase.
- [ ] Add cleanup/retention for expired rate-limit rows.

## Intelligence quality

- [ ] Add a labelled evaluation dataset for domains, handles, phone numbers, payment identifiers, and brands.
- [x] Add source-evidence validation tests for AI-extracted indicators (domain and handle cases).
- [ ] Improve URL/domain parsing and false-positive filtering.
- [x] Add initial regression tests for URL domains, phone numbers, handles, and preliminary classifications.
- [ ] Expand normalization tests to payment identifiers, brands, international edge cases, and false positives.
- [ ] Separate extracted indicators from analyst-confirmed indicators.
- [ ] Calibrate match scores against labelled examples; do not present heuristic scores as probabilities.
- [ ] Add duplicate-report detection without merging campaigns on wording alone.

## Investigation and moderation

- [x] Add analyst-only campaign review actions: start review, confirm, dismiss.
- [x] Add append-only campaign audit events with actor, previous/new state, note, and timestamp.
- [x] Add Supabase Auth email magic-link sign-in and explicit analyst role checks.
- [ ] Apply analyst schema changes and provision the first admin in the dedicated Signal Supabase project.
- [ ] Verify 401/403 authorization, review actions, audit writes, and rollback behavior against Supabase.
- [x] Keep dismissed investigations accessible by direct URL for audit review while excluding them from the active campaign list.
- [x] Mark analyst report and audit-history API responses private/no-store to prevent caching.
- [ ] Add report-level moderation actions and request-more-evidence workflow.
- [x] Add an analyst-only source report view with raw submission and extracted indicators.
- [x] Link live campaign reports to the private evidence view; keep simulated reports non-interactive.
- [x] Derive campaign shared indicators only from stored report_evidence indicator references.
- [x] Display the exact masked indicator supporting each recorded campaign link.
- [ ] Verify evidence rows and indicator provenance against live Supabase data.
- [ ] Add safe redaction for names, credentials, phone numbers, and payment details in public summaries.
- [ ] Add campaign status and evidence provenance to the investigation timeline.

## Community and privacy

- [ ] Define anonymous reporter identity and abuse controls.
- [ ] Add user feedback on report usefulness without exposing reporter identity.
- [ ] Define contribution scoring only after moderation and abuse protections exist.
- [ ] Add report retention and deletion policy.

## Product and operations

- [ ] Add empty, loading, error, and success states to all data-backed views.
- [ ] Add structured logging without raw report text or personal identifiers.
- [x] Replace process-local throttling with a database-backed shared rate limit.
- [ ] Add bot detection, abuse monitoring, trusted-proxy verification, and edge-level quotas.
- [x] Configure GitHub Actions to run typecheck, lint, and build.
- [x] Get a green CI run for the application baseline (GitHub Actions run #73).
- [x] Get a green CI run for analyst moderation and bounded report parsing (GitHub Actions run #105).
- [x] Verify private analyst report detail, no-store responses, and the blocking dependency audit gate in CI (run #178).
- [ ] Commit package-lock.json and switch CI to npm ci with dependency caching.
- [x] Make CI fail if npm audit reports any dependency vulnerabilities.
- [x] Confirm the Next.js 15.5.31 and PostCSS 8.5.35 patch removes all npm audit findings (CI run #141: zero vulnerabilities).
- [ ] Run local typecheck, lint, and production build.
- [ ] Deploy and verify the full report-to-investigation flow.

## Verification rule

A feature moves to Done only after implementation and a recorded verification result. Items marked pending are not production-ready.
