# Signal project journal

## Project identity

**Signal** is a community-powered cyber threat intelligence platform.

**Tagline:** See the pattern. Stop the spread.

**Track:** AI + Cybersecurity.

The product connects independent reports of suspicious activity into possible coordinated scam campaigns using observable evidence.

## Product principles

- Connect reports, not just classify individual messages.
- Use exact observable indicators as the first correlation signal.
- Similar wording alone must not create campaign links.
- Treat automated relationships as hypotheses until human review.
- Never infer attacker identity from weak evidence.
- Keep raw report content and reporter-identifying information private by default.
- Never fetch arbitrary submitted URLs from the app server.
- Clearly label simulated demo data.

## Project history

### Foundation

Built the Next.js, TypeScript, Tailwind, and Supabase foundation with dashboard, report submission, campaign list/detail, and feed surfaces. Added deterministic extraction with optional OpenAI-compatible enrichment, exact-indicator correlation, and evidence records.

### Live intelligence

Moved dashboard metrics, campaign lists, campaign details, and feed views toward server-side Supabase read models. Removed placeholder operational metrics and fabricated relationship diagrams. Added explicit simulated-data labels and masked sensitive indicator values in campaign views.

### Secure ingestion

Replaced the in-memory request limiter with a database-backed atomic rate-limit RPC. The API sends an HMAC digest of the client IP to Supabase rather than storing the raw IP. The matching SQL schema is committed, but still needs to be applied and verified against the actual Supabase project.

### Transactional ingestion

Replaced the report API's sequence of separate database writes with one SECURITY INVOKER PostgreSQL function. Report creation, indicator storage, exact-match campaign selection, campaign membership, and evidence creation now share a single transaction. Transaction-level advisory locks serialize reports sharing exact indicators. This is committed but still needs to be applied and tested against the actual Signal Supabase database.

### Analyst moderation foundation

Added email magic-link authentication for analysts, explicit analyst/admin role assignment, campaign review/confirm/dismiss actions, and a transactional audit event. The campaign investigation page now exposes analyst controls and analyst-only audit history. Demo campaigns and dismissed campaigns cannot be moderated. The schema must still be applied to the dedicated Signal Supabase project and the flow must pass live authorization and rollback tests.

### Rate-limit key separation

Separated the client-IP HMAC key from the Supabase service-role credential. The report endpoint now requires `RATE_LIMIT_HMAC_SECRET`, and the environment template and security documentation explain how to generate and rotate it.

### Verification update

GitHub Actions run #105 passed dependency installation, TypeScript typecheck, ESLint, and production build with analyst moderation, audit history, dedicated HMAC secret, and streaming report body limit in the codebase. Live Supabase integration and browser testing are still outstanding.

### Intelligence extraction quality

Hardened domain and phone normalization, prevented email addresses from becoming social handles, and made deduplication type-aware. Optional AI extraction now has an 8-second timeout, a bounded provider response, source-text checks for proposed indicators, and an allowlist for categories. Added a first Node test suite for URL/domain, phone, handle, deduplication, and cautious classification behavior. The test suite is now part of CI; its first run is pending.

The intelligence suite now also tests source-evidence validation for AI-proposed domains and handles, including rejection of an email domain misread as a social handle.

### Dependency security review

Added a dependency audit summary to CI. The first audit identified one moderate Next.js advisory and one high-severity transitive PostCSS advisory. Updated the app to Next.js 15.5.31 and overrode PostCSS to 8.5.35, staying on Next.js 15. GitHub Actions run #141 confirmed zero npm audit vulnerabilities and passed typecheck, lint, tests, and production build.

### Private analyst source evidence

Added a role-protected report detail endpoint and evidence page. Approved analysts can inspect the original submission, submitted URL, and extracted indicators; phone and payment values are masked by default. Campaign investigations link to live report records, while simulated reports remain non-interactive.

### Latest verification

GitHub Actions run #178 passed dependency installation, the now-blocking npm audit check, TypeScript typecheck, ESLint, the intelligence test suite, and production build after private analyst report views and no-store response controls were added.

### Evidence correlation display correction

Corrected campaign read models so the shared-indicator list is built from `report_evidence.indicator_id` references only. The investigation now shows the exact masked indicator supporting each stored evidence relationship instead of treating every indicator in a linked report as shared. CI caught a missing selected-field issue during the first pass; the read query was corrected and the follow-up typecheck, lint, tests, and production build passed in GitHub Actions run #194.

The subsequent GitHub Actions run #199 also passed the blocking dependency audit, typecheck, lint, test suite, and production build on the updated repository state.

## Current status

- [x] Initial product and application foundation.
- [x] Database-backed read models.
- [x] Explicit evidence-based campaign relationship display.
- [x] Database-backed rate-limit implementation committed.
- [ ] Apply and verify the rate-limit SQL in Supabase.
- [ ] Add automated tests and run local typecheck, lint, and build.
- [x] Implement transactional report creation and campaign correlation.
- [ ] Verify transactional rollback and concurrent matching against the Signal database.
- [x] Implement analyst review and audit history.
- [ ] Apply and verify analyst moderation against the Signal Supabase database.
- [ ] Improve extraction quality with labelled evaluation data.
- [ ] Complete production security and deployment verification.

## Current next steps

1. Apply the rate-limit SQL migration and test the five-per-minute behavior.
2. Add automated tests for request validation and throttling.
3. Move the entire report-to-correlation write path into a transaction.
4. Add analyst review and audit history.
5. Improve indicator extraction and evaluate correlation quality.

## Session log template

### Date

### Goal

### Changes made

### Decisions

### Commits

### Verification performed

### Known issues

### Next steps


### Report moderation, privacy, and timelines

Added a follow-on SQL migration that extends append-only audit events to report moderation and adds the transactional `review_report` function. Approved analysts can start report review, request additional evidence with an internal note, or dismiss a report. The anonymous reporter is not contacted because the product does not yet have reporter identity or messaging. The private report evidence view now includes controls and a report audit timeline. Campaign investigations now combine stored evidence timestamps and analyst campaign decisions in one timeline. Added conservative public-summary redaction and a regression test for email, phone, and credential masking. Added a service-role-only cleanup function for expired rate-limit rows; scheduling and live database verification remain outstanding.


### Report workflow and production boundary hardening

Added report-level analyst actions (review, request evidence, dismiss) with transactional audit records and a private report timeline. Campaign evidence provenance and analyst status changes are combined in the investigation timeline, but audit notes are fetched only after analyst authorization; public campaign pages never receive internal audit notes. Added conservative public-summary redaction, labelled extraction/evidence fixtures, report payload validation tests, and allowlisted structured logs. Tightened domain parsing against malformed host labels. Production rate limiting no longer trusts arbitrary `x-forwarded-for` input: it requires a configured single-IP header from a verified proxy and fails closed if that value is missing or malformed. The actual deployment provider and Signal Supabase project are still not configured, so live verification remains blocked.


### Exact duplicate report suppression

Added exact duplicate-candidate detection to the follow-on SQL patch. It canonicalizes whitespace and case, includes submitted type and URL, and serializes concurrent checks with a transaction advisory lock. It verifies exact normalized equality after hash lookup, stores no fingerprint, and never treats similar wording as a duplicate. The ingestion API returns a generic duplicate response without disclosing the existing report ID. This is code-complete but still needs live Supabase tests for concurrent submissions and near-duplicate behavior.


### Extracted versus analyst-confirmed indicators

Added explicit indicator verification states: extracted, confirmed, and rejected. New machine-extracted observables remain unverified by default. Approved analysts can confirm or reject each indicator with an optional note; the database records reviewer, timestamp, state transition, and audit event transactionally. The private report view exposes these controls and includes indicator decisions in the analyst-only timeline. The migration and live authorization/rollback tests remain pending.


### Reproducible dependency installs

Generated and committed `package-lock.json` through a temporary CI artifact/commit workflow, then removed that temporary workflow behavior and switched CI to `npm ci` with npm caching. GitHub Actions run #367 passed the complete pipeline.
