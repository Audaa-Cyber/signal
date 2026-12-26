# Signal architecture

## Product flow

1. A person submits a suspicious message, account, or URL.
2. The API validates input size and shape. It does not visit submitted URLs.
3. The extraction layer identifies observable indicators and social-engineering tactics. An optional OpenAI-compatible model can enrich this step; deterministic extraction remains as fallback.
4. Indicators are normalized and stored separately from the report.
5. The correlation layer compares exact indicator matches against previous reports.
6. A strong exact match can link the new report to the strongest matching report's campaign. It does not merge multiple existing campaigns automatically.
7. The result is presented as a possible connection with evidence, never as attribution.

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
- indicators: extracted observables linked to a report.
- campaigns: possible coordinated activity, unverified by default.
- campaign_reports: report membership and match score.
- report_evidence: explicit reasons for an association.

## Read path

- Server components use the Supabase service role only on the server to fetch report metadata, campaign links, indicator summaries, and dashboard counts.
- Raw report text is not returned to dashboard or feed views.
- Phone and payment indicator values are masked in campaign summaries.
- If Supabase environment variables are absent, the UI falls back to explicitly labelled simulated seed data.

## Known MVP limits

- Report throttling now uses an atomic Supabase RPC keyed by an HMAC-SHA256 digest of the client IP. The SQL migration must be applied before this endpoint can run; cross-instance behavior has not yet been integration-tested.
- Extraction is not a trained classifier and needs evaluation against labelled examples.
- Report creation, indicator persistence, exact-match correlation, campaign linking, and evidence creation now run inside one SECURITY INVOKER database function call. PostgreSQL rolls back the complete operation if any step fails.
- Transaction-level advisory locks serialize reports that share exact indicators to reduce duplicate campaign creation under concurrent submissions. This has not yet been integration-tested.
- Expired rate-limit rows do not yet have an automated cleanup policy.
- Human review, durable abuse controls, report redaction, and moderation workflows remain outstanding.
