# Signal architecture

## Product flow

1. A person submits a suspicious message, account, or URL.
2. The API validates input size and shape. It does not visit submitted URLs.
3. The extraction layer identifies observable indicators and social-engineering tactics. An optional OpenAI-compatible model can enrich this step; deterministic extraction remains as fallback. AI-suggested values must be present in source evidence and use exact token/domain/phone matching.
4. Indicators are normalized and stored separately from the report with verification status extracted by default.
5. The correlation layer compares exact indicator matches against previous reports.
6. A strong exact match can link the new report to the strongest matching report's campaign. It does not merge multiple existing campaigns automatically.
7. Exact duplicate candidates are flagged by normalized text/type/URL, but every submission is still stored as independent community evidence. 8. The result is presented as a possible connection with evidence, never as attribution.

## Correlation policy

| Indicator | Initial weight |
| --- | ---: |
| Exact domain | 40 |
| Exact contact handle | 35 |
| Exact phone number | 35 |
| Exact payment identifier | 40 |
| Exact brand identifier | 20 |

The current threshold is 35. These are engineering weights, not probabilities or calibrated confidence scores. Similar wording and broad tactic overlap do not independently create campaign links.

## Data model

- reports: private submitted incident text and metadata.
- indicators: extracted observables linked to a report, with extracted, confirmed, or rejected verification status.
- analyst_profiles: explicit analyst/admin roles.
- audit_events: append-only campaign, report, and indicator moderation history.
- campaigns: possible coordinated activity, unverified by default.
- campaign_reports: report membership and match score.
- report_evidence: explicit reasons for an association.

## Read path

- Server components use the Supabase service role only on the server to fetch report metadata, campaign links, indicator summaries, and dashboard counts.
- Raw report text is not returned to dashboard or feed views.
- Phone and payment indicator values are masked in campaign summaries; rejected indicator values are hidden from public campaign detail.
- Public campaign summaries pass through conservative redaction for email, phone-like strings, credential assignments, and sensitive URL query parameters.
- Campaign audit notes and report source content are returned only through analyst-authorized no-store endpoints.
- If Supabase environment variables are absent, the UI falls back to explicitly labelled simulated seed data.

## Known MVP limits

- Report throttling uses an atomic Supabase RPC keyed by an HMAC-SHA256 digest of the client IP. Production ingestion requires TRUSTED_CLIENT_IP_HEADER to name a single-IP header overwritten by the deployment proxy; missing or invalid values fail closed. The schema and SQL patch still need to be applied and integration-tested.
- Extraction is not a trained classifier and needs evaluation against labelled examples.
- Report creation, indicator persistence, exact-match correlation, campaign linking, and evidence creation now run inside one SECURITY INVOKER database function call. PostgreSQL rolls back the complete operation if any step fails.
- Transaction-level advisory locks serialize reports that share exact indicators to reduce duplicate campaign creation under concurrent submissions. This has not yet been integration-tested.
- A service-role-only rate-limit cleanup function exists, but scheduling and live verification remain pending.
- Report-level review, request-evidence, dismissal, and indicator confirm/reject actions use transactional audit events. The SQL patch is not yet applied to a live Signal database.
- Exact duplicate-candidate detection uses a transient digest and advisory lock, but preserves every submission as a separate report.
- A shared bounded JSON parser enforces 16 KB report and 4 KB analyst action request limits.
- Production structured logs use allowlisted metadata and omit raw report content, URLs, IPs, tokens, and indicator values.
- Live Supabase integration, report retention/deletion policy approval, bot detection, edge quotas, privacy-corpus review, and production deployment remain outstanding.
