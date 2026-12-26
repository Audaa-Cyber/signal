# Signal

Signal is an AI-assisted community cyber threat intelligence platform. It turns individual suspicious-activity reports into evidence-backed connections between possible scam campaigns.

> See the pattern. Stop the spread.

## Stack
- Next.js App Router + TypeScript
- Tailwind CSS
- Supabase PostgreSQL
- Optional OpenAI-compatible structured extraction
- Exact-indicator correlation with evidence records

## Run locally
```bash
npm install
cp .env.example .env.local
npm run dev
```

Set `REACTBITS_LICENSE_KEY` in `.env.local`, then install the licensed React Bits components:
```bash
npx shadcn@latest add @reactbits-starter/circuit-flash-tw
npx shadcn@latest add @reactbits-starter/contour-tide-tw
```
The registry configuration is already in `components.json`, including the Bearer authorization header. The current `components/contour-tide.tsx` and `components/circuit-flash.tsx` files are local visual stand-ins until the licensed CLI installs replace them. Contour Tide is used in the dashboard footer with a crystal-silver palette. Do not commit `.env.local` or your key.

## Supabase setup
1. Create a Supabase project.
2. Run `supabase/schema.sql` in the SQL editor.
3. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`.
4. Set a strong `RATE_LIMIT_HMAC_SECRET` separately from the service-role key (generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
5. Set `TRUSTED_CLIENT_IP_HEADER` only to a single-IP header that your deployment proxy overwrites and you have verified. Production report submissions fail closed with HTTP 503 when this header is missing or invalid. Local development uses loopback when no proxy header is present.
6. For an existing project, apply the base schema, then generate a tracked migration with `supabase migration new report_moderation_and_retention` and copy in the reviewed SQL from `supabase/patches/report_moderation_and_retention.sql` before applying it.
7. Never expose the service role key or HMAC secret in a `NEXT_PUBLIC_*` variable.

## AI extraction
Set `AI_API_KEY`, `AI_BASE_URL` and `AI_MODEL` to use an OpenAI-compatible chat completions endpoint. Without a key, the API falls back to deterministic pattern extraction. AI output is treated as unverified evidence, not a final verdict.

## Current implementation status
- Dashboard, report form, campaign list, campaign detail and intelligence feed are implemented. Dashboard, campaign and report views now read sanitized records from Supabase when configured; otherwise they clearly label the fallback seed dataset as simulated.
- Dashboard metrics use live database counts. Campaign investigation pages show stored report links and evidence types, not a fabricated relationship graph. Phone and payment indicator values are masked in campaign views.
- `POST /api/reports` enforces a 16 KB streaming body limit, validates submissions, calls a Supabase-backed atomic rate-limit RPC, extracts indicators, and calls a transactional RPC to save the report, indicators, campaign links, and evidence together. The follow-on SQL patch flags exact duplicate candidates using normalized content plus submitted type/URL, but still stores each submission independently so separate reporters remain separate evidence. Wording similarity is never used.
- The rate limit allows five requests per 60 seconds per HMAC-hashed client IP. In production, the client IP is accepted only from the explicitly configured `TRUSTED_CLIENT_IP_HEADER`; the value must be a single valid IP supplied by a proxy that overwrites that header. Do not configure this until the hosting provider's behavior is verified. Raw IP addresses are not written to the rate-limit table; the HMAC uses a dedicated `RATE_LIMIT_HMAC_SECRET`. The RPC is restricted to the service role.
- Both the base `supabase/schema.sql` and the follow-on SQL patch must be applied before the current report API can work. The patch adds the duplicate-candidate wrapper used by ingestion, report moderation, and rate-limit cleanup. Production report ingestion also requires a verified trusted proxy header configuration. Runtime verification is still pending.
- Matching thresholds are based on shared observable identifiers (domain 40, handle 35, phone 35, payment identifier 40, brand 20). Similar wording alone does not create a campaign.
- Campaign and report moderation use analyst-only APIs with 4 KB bounded JSON bodies and append-only transactional audit events. The private report viewer supports report review, request-more-evidence, dismissal, and per-indicator confirm/reject actions. Extracted indicators remain explicitly unverified until an analyst confirms them.
- Public campaign summaries pass through conservative redaction. This is a safeguard, not a guarantee; review summaries before publication.
- A service-role-only cleanup function removes expired rate-limit rows. Schedule it daily using the target platform's scheduler.
- SQL patches, live authorization, throttling, transaction rollback, and browser end-to-end flows still require verification against the dedicated Signal Supabase project.

## Analyst moderation and retention

- `POST /api/reports/:id` supports analyst-only `review`, `request_evidence`, and `dismiss` actions. `POST /api/indicators/:id/review` supports analyst-only `confirm_indicator` and `reject_indicator` actions. Request-evidence actions require a note and are recorded for analysts; Signal does not currently send a message to the anonymous reporter.
- Apply `supabase/patches/report_moderation_and_retention.sql` after the base schema (and after generating the corresponding Supabase CLI migration locally). The patch extends audit events to report records and adds `review_report` plus `cleanup_report_rate_limits`.
- Schedule `select public.cleanup_report_rate_limits(interval '2 days');` daily. The function rejects retention intervals outside one hour to 90 days.

## Trust and safety
- Campaign links are hypotheses supported by explicit evidence.
- Raw report content remains private by default.
- Never fetch arbitrary submitted URLs from the application server.
- Clearly label fictional demo data as simulated.

## Project documentation

- [Product requirements](docs/PRD.md)
- [Architecture](docs/architecture.md)
- [Database design](docs/DATABASE.md)
- [Security controls](docs/SECURITY.md), [reporter privacy](docs/REPORTER_PRIVACY.md), [retention policy draft](docs/RETENTION_POLICY_DRAFT.md), and [threat model](docs/threat-model.md)
- [Analyst review workflow](docs/ANALYST_WORKFLOW.md)
- [Testing plan](docs/TESTING.md)
- [Roadmap](docs/ROADMAP.md)
- [Engineering decisions](docs/DECISIONS.md)
- [Build log](docs/BUILD_LOG.md)
- [Project journal](journal.md)
- [Active TODO list](TODO.md)
- [Changelog](CHANGELOG.md)
