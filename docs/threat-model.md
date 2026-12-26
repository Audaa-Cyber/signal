# Signal platform threat model (STRIDE)

This is a first-pass design review, not a claim that every control is already deployed.

| STRIDE category | Example threat to Signal | Initial mitigation | Status |
| --- | --- | --- | --- |
| Spoofing | A user submits reports pretending to be another person or organization. | Anonymous reporting without identity claims; validate future authenticated identity server-side; mark reports unverified. | Partial |
| Tampering | A malicious user changes reports or indicators to create false campaign links. | Store normalized indicators separately; retain evidence records; exact-match scoring; review campaign changes. | Partial |
| Repudiation | A user disputes a report or an analyst change cannot be reconstructed. | Add append-only audit events for moderation and campaign changes. | Planned |
| Information disclosure | Raw report text exposes victim names, phone numbers, private messages, or credentials. | Keep reports server-side; never expose service-role credentials; redact PII before public summaries; do not publish raw messages. | Partial |
| Denial of service | Automated submissions overwhelm the report API or AI provider. | Request validation, Supabase-backed atomic rate limiting keyed by an HMAC digest, bounded AI input, and future quotas/monitoring. | Partial |
| Elevation of privilege | A public client obtains privileged access to reports or administration. | Keep Supabase service-role key server-side; enable RLS; add least-privilege policies before browser reads or writes. | Partial |

## Immediate security requirements

1. Do not fetch or crawl arbitrary submitted URLs from the server. Any future URL analysis needs an isolated service with strict egress controls.
2. Never return raw report content from public endpoints.
3. Treat user-submitted text as untrusted data, including when sent to an AI model. The extraction prompt must not follow instructions inside a report.
4. Do not let AI alone create or merge campaigns. Relationships must be grounded in stored indicators and explicit evidence.
5. Do not publish campaign attribution or identify alleged perpetrators from weak evidence.
6. Apply and integration-test the Supabase rate-limit migration; add monitoring and cleanup for expired keys.
7. Add an auditable human review path before campaign status can become confirmed.

## Keep STRIDE separate from correlation

STRIDE helps identify ways Signal itself could be attacked. Entity matching and evidence scoring answer whether two incidents share observable indicators. These are separate concerns and should remain separate in the codebase.
