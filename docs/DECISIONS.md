# Signal engineering decisions

This is the decision record. New decisions should include context, the chosen approach, alternatives considered, and consequences.

## D-001: Exact indicators before language similarity

**Decision:** Campaign correlation begins with exact shared observable indicators.

**Reason:** Similar wording and generic scam tactics are common across unrelated incidents. They are not sufficient evidence of a shared campaign.

**Consequence:** The MVP may miss related reports that use different infrastructure, but it avoids silently merging unrelated reports based on text similarity.

## D-002: Campaign links are hypotheses

**Decision:** Automated matches are labelled as possible connections and campaigns begin unverified.

**Reason:** Shared indicators establish overlap, not operator identity or intent.

**Consequence:** Human review is required before a campaign can be described as confirmed.

## D-003: Keep raw reports private

**Decision:** Dashboard, feed, and campaign read models expose sanitized metadata rather than raw report content.

**Reason:** Reports may contain victim names, credentials, private messages, phone numbers, and payment details.

**Consequence:** Investigation tools need controlled access and a redaction strategy before raw content can be viewed.

## D-004: Do not fetch user-submitted URLs

**Decision:** The application validates submitted URL schemes but does not request the URLs.

**Reason:** Server-side URL fetching creates SSRF, malware, and egress risks.

**Consequence:** Any future URL analysis must run in an isolated service with strict network egress controls.

## D-005: Database-backed rate limiting

**Decision:** Use an atomic Supabase RPC keyed by an HMAC-SHA256 digest of the client IP. The function runs as SECURITY INVOKER with an empty search path and is executable only by service_role; the internal table is inaccessible to anon and authenticated roles.

**Reason:** An in-memory map does not share state across serverless instances and is not durable.

**Consequence:** Supabase availability is required for report throttling. Raw IP addresses are not stored in the rate-limit table. Rotating the HMAC secret changes the key namespace.

## D-006: Service-role access stays server-side

**Decision:** Supabase service-role access is used only by server-side code, with RLS enabled and no public table policies.

**Reason:** Reports and extracted indicators contain sensitive information.

**Consequence:** Browser access must go through carefully designed server endpoints and analyst authorization.


## D-007: Transactional report ingestion

**Decision:** Persist a report, its indicators, exact-match campaign relationship, and evidence through one PostgreSQL function call using SECURITY INVOKER.

**Reason:** The previous sequence of independent REST writes could leave orphaned reports or incomplete campaign state when an intermediate request failed.

**Concurrency:** Acquire transaction-level advisory locks in stable indicator order before matching, reducing the chance that concurrent reports with shared indicators create duplicate campaigns.

**Consequence:** The database schema must be applied before the API can use the new RPC. Rollback and concurrency behavior still require integration tests.


## D-008: Analyst-only moderation with append-only audit

**Decision:** Campaign review actions require a valid Supabase Auth access token and an explicit analyst/admin role record. The database function checks the role again and writes the campaign status change and audit event in one transaction.

**Reason:** Authentication alone must not grant moderation privileges, and moderation decisions need traceability.

**Audit controls:** The application service role can select and insert audit events but is not granted update, delete, or truncate privileges. Demo campaigns and dismissed campaigns cannot be moderated through this workflow.

**Consequence:** The analyst schema must be applied and the first admin must be provisioned through a trusted SQL session. Live authorization and rollback tests remain required.


## D-009: Duplicate candidates do not suppress community evidence

**Decision:** Flag exact duplicate candidates using normalized report text plus submitted type and URL, but still persist each submission as a separate report.

**Reason:** Two people submitting the same scam message are two independent observations. Suppressing identical text would destroy evidence of spread.

**Consequence:** The database uses a transient digest and transaction advisory lock to flag exact matches. Similar wording is never used, and the previous report ID is not exposed to the submitter.

## D-010: Separate extracted indicators from analyst-confirmed observables

**Decision:** Every indicator starts as extracted; analysts can mark it confirmed or rejected with an append-only audit event.

**Reason:** AI and deterministic extraction identify candidates, not verified facts.

**Consequence:** Public campaign views exclude rejected indicators from shared-indicator summaries and hide rejected values. Analyst views retain the source and audit history.

## D-011: Fail closed on unverified client IP headers

**Decision:** Production report ingestion accepts a client IP only from a configured single-IP header that the deployment proxy is known to overwrite. Missing, malformed, or comma-separated values return HTTP 503.

**Reason:** Blindly trusting arbitrary x-forwarded-for input allows spoofed IPs to bypass rate limits.

**Consequence:** TRUSTED_CLIENT_IP_HEADER must remain unset until the hosting provider is selected and its behavior verified. Local development may use loopback fallback.

## D-012: Anonymous reporting without persistent reporter identity

**Decision:** Do not create reporter accounts, persistent IDs, or browser fingerprints for public submissions. Use only a short-lived HMAC IP pseudonym for rate limiting.

**Reason:** Minimize collection of victim identity data while keeping basic abuse controls.

**Consequence:** Shared networks share a rate-limit bucket; stronger bot controls and an approved retention policy are still needed before launch.
