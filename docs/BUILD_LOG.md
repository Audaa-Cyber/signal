# Signal technical build log

This file records implementation milestones. Git commit history remains the canonical source for exact code changes.

## 2026-12-26: Project foundation

- Created the Next.js, TypeScript, Tailwind, and Supabase project foundation.
- Added report submission, campaign, feed, and dashboard surfaces.
- Added initial database schema and deterministic/optional AI extraction.
- Added exact-indicator correlation with evidence records.
- Added first-pass threat model and architecture notes.
- Added local visual stand-ins for the licensed Circuit Flash and Contour Tide components.

## 2026-12-27: Live intelligence read path

- Added server-side Supabase read models for dashboard, feed, campaign list, and campaign detail.
- Replaced placeholder dashboard counts with database-backed metrics.
- Removed the fabricated campaign relationship diagram in favor of stored evidence relationships.
- Masked phone and payment indicator values in campaign views.
- Clearly labelled simulated fallback data.

## 2026-12-27: Secure ingestion foundation

- Replaced the process-local rate limiter with a Supabase RPC call.
- HMAC-hashed the client IP with the server-side service-role key before persistence.
- Added an atomic rate-limit table/function to the schema.
- Restricted function execution to the Supabase service role, used SECURITY INVOKER with an empty search path, and explicitly restricted table grants.
- Added controlled 503 behavior when Supabase or the rate-limit RPC is unavailable.
- Added TODO, PRD, database, security, testing, roadmap, decisions, changelog, and journal documentation.
- Updated README, architecture, and threat-model documentation.

## 2026-12-27: Transactional report ingestion

- Added the SECURITY INVOKER ingest_report database function.
- Moved report creation, indicator inserts, exact-match campaign selection, campaign membership, evidence inserts, and report status update into one transaction.
- Added transaction-level advisory locks for reports sharing exact indicators.
- Updated the API to call the transactional function and added bounds for URL, submitted type, and extracted indicators.
- Updated the TODO, roadmap, architecture, database, security, testing, README, and decision records.

## 2026-12-27: CI workflow repair

- The first GitHub Actions run stopped in setup-node because npm caching requires a committed lockfile, which the repository does not yet contain.
- Removed the cache setting so npm install can run without a lockfile.
- A follow-up GitHub Actions run was queued; its typecheck, lint, and build results are still pending.

## 2026-12-27: Analyst moderation foundation

- Added Supabase Auth magic-link sign-in for analyst accounts.
- Added server-side token validation and explicit analyst/admin role checks.
- Added campaign review actions: start review, confirm, and dismiss.
- Added a SECURITY INVOKER database function that updates campaign state and inserts an audit event atomically.
- Added an append-only audit table and analyst-only audit history API/UI.
- Blocked moderation of simulated campaigns and changes to dismissed campaigns.
- Added analyst workflow documentation and updated the PRD, security, database, testing, roadmap, TODO, and README files.

## 2026-12-27: Rate-limit secret separation

- Replaced reuse of the Supabase service-role key as the HMAC key with a dedicated `RATE_LIMIT_HMAC_SECRET`.
- Added the new environment variable to `.env.example` and documented generation and rotation guidance.

## 2026-12-27: Bounded report request parsing

- Added a streaming 16 KB body cap before JSON parsing.
- Added explicit JSON-object validation and a 413 response for oversized payloads.

## 2026-12-27: Intelligence extraction hardening

- Added URL/domain normalization and a stricter phone-number candidate filter.
- Prevented email local-part context from being misclassified as a social handle.
- Made deterministic deduplication type-aware.
- Added an 8-second timeout and response-size bound for optional AI extraction.
- AI-proposed indicators are now checked against normalized source text; AI categories are restricted to an allowlist, and deterministic tactics/summary remain the user-facing fallback.
- Added regression tests and wired `npm test` into GitHub Actions.

- Extracted AI source-evidence validation into a reusable helper and added regression tests for hallucinated domains and email-versus-handle confusion.

## 2026-12-27: Dependency security patch

- Added a CI dependency audit summary after npm install.
- The first audit reported one moderate Next.js issue and one high-severity transitive PostCSS issue.
- Updated Next.js and eslint-config-next to 15.5.31 and added a PostCSS 8.5.35 override, avoiding an unreviewed major-version migration.
- GitHub Actions run #141 passed typecheck, lint, tests, and production build. `npm audit` reported zero vulnerabilities after the patch.

## 2026-12-27: Private analyst source evidence

- Added an analyst-authenticated report detail API that returns raw source content and extracted indicators only after Supabase token and role validation.
- Added a private report evidence page with masked-by-default phone/payment values.
- Linked live reports from campaign investigations and kept simulated report records non-interactive.

- Marked analyst report and audit-history endpoints force-dynamic and private/no-store; disabled browser caching for report evidence fetches.
- Fixed the report viewer's failed-load state so permission/network errors do not leave a permanent loading indicator.

- Updated CI so any non-zero npm audit vulnerability count fails the workflow instead of being informational only.

- GitHub Actions run #178 passed dependency installation, blocking npm audit, typecheck, lint, test suite, and production build after private analyst report views and no-store response controls were added.

## 2026-12-27: Evidence-backed campaign indicators

- Changed campaign list and detail read models to derive shared indicators from stored `report_evidence.indicator_id` references.
- Campaign investigations now display the exact masked indicator associated with each evidence row instead of implying every indicator in linked reports is shared.

- Initial CI caught missing `id`/`indicator_id` fields in the updated read queries; the selects were corrected. GitHub Actions runs #194 and #199 passed the blocking dependency audit, typecheck, lint, tests, and production build after the evidence-backed campaign indicator correction.

## Verification notes

- GitHub Actions run #73 passed typecheck, lint, and production build for the initial live-read/transactional ingestion baseline.
- GitHub Actions run #83 passed typecheck, lint, and production build for analyst moderation and audit-history UI/API.
- GitHub Actions run #105 passed typecheck, lint, and production build after the dedicated HMAC secret and streaming request-body limit were added.
- Supabase SQL application, live authorization, rate-limit behavior, transaction rollback, and browser end-to-end flows remain unverified.

The repository changes above were committed through GitHub. No local build, lint, typecheck, live Supabase migration, or end-to-end test has been run as part of this work. Implementation is not equivalent to verified behavior.


## 2026-12-27: Report moderation and investigation timelines

- Added a follow-on SQL patch that extends append-only audit events to report entities and adds the transactional `review_report` function.
- Added analyst-only report review, request-more-evidence, and dismissal API actions. Request-evidence requires an internal note; it does not message the anonymous reporter.
- Added report audit history to the private source-evidence endpoint and rendered a report moderation timeline in the analyst view.
- Added campaign evidence provenance and analyst action events to the campaign investigation timeline.
- Added conservative public-summary redaction and regression coverage for contact details and credential assignments.
- Added a service-role-only rate-limit cleanup function with a bounded retention interval. Scheduling remains a deployment task.
- Updated TODO, roadmap, README, security, database, testing, analyst workflow, journal, and changelog documentation.

Verification: GitHub Actions has not yet run against this batch at the time of this log update. The SQL patch has not been applied to a live database. No local checks or browser tests were run.


## 2026-12-27: Trusted proxy boundary hardening

- Removed implicit trust in the first value of `x-forwarded-for` and fallback to a shared `unknown` IP bucket.
- Added a strict client-IP resolver that accepts only one valid IP from an explicitly configured proxy-controlled header.
- Production report ingestion now returns a controlled 503 when the header is missing, malformed, or contains a forwarding chain. Local development may use loopback when the header is absent.
- Added regression tests for missing, malformed, valid, and comma-separated header values.
- The deployment provider is not yet selected/verified, so `TRUSTED_CLIENT_IP_HEADER` must remain unset until proxy behavior is confirmed.


## 2026-12-27: API validation, observability, and proxy trust boundary

- Extracted report payload validation into a pure helper and added unit tests for malformed objects, minimum/maximum report content, URL scheme/length, and valid submissions.
- Added a labelled regression fixture for domains, social handles, international phone values, payment IDs, and brand evidence.
- Tightened domain normalization to reject malformed host labels and prevent partial matches inside invalid domains.
- Added allowlisted structured operational events for report ingestion and analyst moderation. Log payloads exclude raw report text, submitted URLs, IP addresses, tokens, indicator values, and user IDs.
- Replaced implicit trust in `x-forwarded-for` and the shared `unknown` fallback with an explicit proxy-controlled single-IP header. Production submissions return 503 until the deployment provider is verified and `TRUSTED_CLIENT_IP_HEADER` is configured.
- Added global loading/error boundaries and explicit dashboard, campaign, and feed empty states. Report submission includes loading, success, and error states.
- Corrected campaign timeline privacy: public server-rendered data contains evidence only; campaign audit history and notes are combined with evidence only inside analyst-authorized client UI.

Verification: GitHub Actions run #273 passed the trusted-proxy implementation and tests. Run #292 passed the shared bounded JSON parser, typecheck, lint, tests, and production build. Run #300 is queued for the exact-token-boundary validation follow-up. The local development device is offline and no local checks were run. No Signal Supabase project is connected, so migrations and live integration tests remain pending.


## 2026-12-27: Shared bounded JSON parsing

- Added `readBoundedJsonObject`, a reusable streaming parser that enforces a byte limit before JSON parsing.
- Applied the 16 KB limit to public report submissions and 4 KB limits to analyst campaign/report moderation requests.
- Added unit tests for malformed JSON, arrays/non-object payloads, oversized bodies, and valid objects.
- GitHub Actions run #291/#292 were triggered for the parser and tests; results are pending.


## 2026-12-27: Exact source-evidence matching

- Tightened AI-provided payment and brand indicator validation to require exact token boundaries instead of substring inclusion.
- Domain and phone candidates are now checked against the deterministic extractor's normalized observable values; handles still require exact handle matches.
- Added regression cases proving a payment ID embedded in a longer identifier and a brand embedded in a larger word are rejected.
- GitHub Actions run #300 passed the exact-token-boundary validation follow-up.


## 2026-12-27: Exact duplicate candidate detection

- Added a database wrapper RPC that normalizes whitespace and case, includes submitted type and URL, and uses a transient MD5 fingerprint plus transaction advisory lock to serialize exact duplicate checks.
- The query confirms normalized content and metadata equality after hash matching; the fingerprint is not stored and hash collisions cannot create a false duplicate candidate.
- The wrapper always delegates submissions to the existing transactional ingestion RPC. Exact duplicates are flagged as candidates but are still stored as independent reports; the existing report ID is never exposed.
- Updated the report form, README, database design, testing plan, changelog, journal, and TODO.
- The SQL patch is not applied to a live database; duplicate concurrency and near-duplicate behavior remain unverified.


## 2026-12-27: Independent duplicate-candidate reporting

- Reworked duplicate handling to preserve each report as a separate community submission. Exact matches are flagged as candidates, never suppressed.
- The follow-on SQL wrapper normalizes text, includes submitted type and URL, serializes checks with a transaction advisory lock, and still calls the existing atomic ingestion RPC for every submission.
- The response exposes only a boolean candidate flag, not the earlier report ID.
- GitHub Actions run #318 passed typecheck, lint, tests, dependency audit, and production build for the SQL wrapper, API integration, and report UI.
- Expanded public-summary redaction tests for API-key assignments and URL token query parameters; this last test-only change is awaiting CI.


## 2026-12-27: Indicator verification workflow

- Added `verification_status`, `verified_by`, and `verified_at` to the indicator model in the follow-on SQL patch. New indicators default to `extracted`.
- Added transactional `review_indicator` RPC with analyst-role checks, row locking, and append-only indicator audit events.
- Added analyst-only `POST /api/indicators/:id/review` with bounded JSON input.
- Added confirm/reject controls to the private report evidence viewer and included indicator audit events in the report's private timeline.
- GitHub Actions run #351 passed typecheck, lint, regression tests, dependency audit, and production build for the indicator verification workflow and public campaign read-model updates.
- Live database authorization, state transitions, and rollback tests remain pending.


## 2026-12-27: Reproducible dependency installs

- Used a temporary GitHub Actions artifact to capture the npm-generated lockfile, then committed it as `152801ba` (`chore: commit npm lockfile`).
- Switched CI from `npm install` to `npm ci` and enabled npm caching through `actions/setup-node`.
- Updated local setup instructions to use `npm ci`.
- CI run #357 passed with the artifact-export workflow. CI run #367 is queued to verify the final lockfile-backed `npm ci` workflow.


## 2026-12-27: Lockfile-backed CI verified

- GitHub Actions run #367 completed successfully using `npm ci` and the committed `package-lock.json`.
- Dependency caching, blocking npm audit, TypeScript, ESLint, regression tests, and production build all passed.
- Local checks remain unrun because the registered desktop is offline; CI is the verified build environment for this batch.


## 2026-12-27: Public rejected-indicator safeguard

- Public campaign detail now hides the value of indicators marked rejected and shows a generic rejected-indicator label.
- Rejected indicators are excluded from public shared-indicator summaries. Analyst-only evidence and audit history retain the value for review.
- GitHub Actions run #379 passed npm ci, dependency audit, typecheck, lint, regression tests, and production build for the display change.
