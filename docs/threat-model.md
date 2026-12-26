# Signal platform threat model (STRIDE)

This is a first-pass design review, not a claim that every control is already deployed.

| STRIDE category | Example threat to Signal | Initial mitigation | Status |
| --- | --- | --- | --- |
| Spoofing | A user submits reports pretending to be another person or organization. | Anonymous reporting without identity claims; validate future authenticated identity server-side; mark reports unverified. | Partial |
| Tampering | A malicious user changes reports or indicators to create false campaign links. | Store normalized indicators separately; retain evidence records; exact-match scoring; review campaign changes. | Partial |
| Repudiation | A user disputes a report or an analyst change cannot be reconstructed. | Append-only audit events for campaign, report, and indicator moderation; actor, previous/new state, note, timestamp. | Implemented in code; live DB verification pending |
| Information disclosure | Raw report text exposes victim names, phone numbers, private messages, or credentials. | Keep reports server-side; never expose service-role credentials; redact PII before public summaries; do not publish raw messages. | Partial |
| Denial of service | Automated submissions overwhelm the report API or AI provider. | Bounded streaming request parsing, Supabase-backed atomic rate limiting keyed by an HMAC digest, bounded AI input/response, timeout, and future edge quotas/monitoring. | Partial |
| Elevation of privilege | A public client obtains privileged access to reports or administration. | Keep service-role key server-side; RLS; Supabase Auth token validation; explicit analyst/admin role checks in API and database RPCs; private/no-store evidence and audit endpoints. | Implemented in code; live DB verification pending |

## Immediate security requirements

1. Do not fetch or crawl arbitrary submitted URLs from the server. Any future URL analysis needs an isolated service with strict egress controls.
2. Never return raw report content from public endpoints.
3. Treat user-submitted text as untrusted data, including when sent to an AI model. The extraction prompt must not follow instructions inside a report, and AI indicators must be source-evidenced with exact boundaries.
4. Do not let AI alone create or merge campaigns. Relationships must be grounded in stored indicators and explicit evidence.
5. Do not publish campaign attribution or identify alleged perpetrators from weak evidence.
6. Apply the base schema and SQL patch to a dedicated Signal Supabase project; verify rate limits, exact duplicate candidates, indicator/report/campaign moderation, transaction rollback, and schedule expired-key cleanup.
7. Keep campaign/report/indicator review behind analyst authorization and append-only audit events; complete live integration testing.

## Reporter and proxy privacy

- Public reporters have no persistent identity. Rate-limit pseudonyms are HMAC-derived and retained only until cleanup runs.
- Production rate limiting fails closed unless a single-IP proxy header is explicitly configured and verified.
- Do not expose rejected indicator values, raw report text, or analyst audit notes in public read models.
- The report retention schedule is a proposal only. No automated report deletion should be enabled until approved.

## Keep STRIDE separate from correlation

STRIDE helps identify ways Signal itself could be attacked. Entity matching and evidence scoring answer whether two incidents share observable indicators. These are separate concerns and should remain separate in the codebase.
