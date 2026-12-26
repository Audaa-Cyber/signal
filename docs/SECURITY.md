# Signal security controls

This document distinguishes implemented safeguards from work that is still required. It is not a security certification.

## Implemented in code/schema

- Supabase service-role access is server-side only.
- Row-level security is enabled on the application tables.
- Report request bodies are capped at 16 KB while streaming, before JSON parsing; report text is then bounded to 20–12,000 characters.
- Submitted URLs are validated for an HTTP(S) scheme but are never fetched by the application server.
- AI extraction treats report text as untrusted input and asks the model not to follow embedded instructions.
- Public/server-rendered read models omit raw report content.
- Phone and payment identifiers are masked in campaign summaries.
- Public campaign summaries pass through conservative redaction for email addresses, phone-like strings, credential assignments, and sensitive URL query parameters. This is defense-in-depth, not a substitute for analyst review.
- Report throttling uses an atomic database counter keyed by an HMAC digest made with a dedicated `RATE_LIMIT_HMAC_SECRET`, rather than a stored raw IP address.
- Production ingestion fails closed unless `TRUSTED_CLIENT_IP_HEADER` names a single-IP header supplied by a verified proxy. Comma-separated forwarding chains and invalid IP values are rejected. Local development alone may use loopback fallback.
- The rate-limit RPC uses SECURITY INVOKER, has a fixed empty search path, and is executable only by the Supabase service role.
- The rate-limit table explicitly revokes access from anon and authenticated and grants table access to service_role.
- Application tables revoke access from anon and authenticated and grant required CRUD privileges to service_role.
- Report creation, indicator writes, campaign linking, and evidence creation are grouped in one SECURITY INVOKER transaction.
- Campaign review requires a valid Supabase Auth token and an explicit analyst/admin role assignment.
- The database review functions repeat the role check and write campaign/report status changes plus audit events atomically.
- Report-level actions include review, request-evidence (with a required analyst note), and dismissal. They do not contact anonymous reporters.
- Audit events have no update/delete/truncate grants for the application service role.

## Required before production

- Apply and verify the latest SQL schema in the actual Supabase project.
- Test the rate limit under concurrent requests and across server instances.
- Apply and integration-test the transactional report/correlation function.
- Configure and verify the deployment proxy to overwrite the configured single-IP header before enabling production report ingestion.
- Add edge-level request limits.
- Schedule and verify the service-role-only `cleanup_report_rate_limits` function; it is not automatically scheduled by the SQL migration.
- Add abuse monitoring and alerting.
- Validate the implemented public-summary redaction against a labelled privacy test corpus before showing report-derived summaries publicly.
- Apply and test the campaign and report moderation migration, authorization, audit writes, and rollback behavior against the dedicated Signal database.
- Add dependency, secret, and deployment configuration checks.
- Review trusted proxy behavior for client IP headers in the target hosting environment before setting `TRUSTED_CLIENT_IP_HEADER`.

## Data handling rules

- Do not store raw IP addresses for rate limiting. Keep `RATE_LIMIT_HMAC_SECRET` separate from the Supabase service-role key and never expose either to browser code.
- Do not return raw report text from public endpoints.
- Do not expose service-role keys or AI provider keys to browser code.
- Do not fetch arbitrary user-submitted URLs from the app server.
- Do not publish phone, payment, or personal identifiers without a documented need and safe masking.
- Treat extracted indicators and AI summaries as unverified until reviewed.

## Incident and attribution policy

A shared indicator is evidence of overlap, not proof of a shared operator. Signal must use cautious labels such as **possible connection** and must not claim attacker identity based only on automated correlation.

## Dependency security

GitHub Actions prints a concise npm audit summary and fails the pipeline if any vulnerabilities are reported. The audit identified a moderate Next.js advisory and a high-severity transitive PostCSS advisory. The project was patched to Next.js 15.5.31 and a PostCSS 8.5.35 override without taking the automatic major-version jump to Next.js 16. GitHub Actions run #141 confirmed zero npm audit vulnerabilities after this patch. Continue running the audit on dependency changes. Re-run dependency audit after every dependency update and keep the lockfile committed once it is generated in the project environment.
