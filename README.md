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
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`.
4. Never expose the service role key in a `NEXT_PUBLIC_*` variable.

## AI extraction
Set `AI_API_KEY`, `AI_BASE_URL` and `AI_MODEL` to use an OpenAI-compatible chat completions endpoint. Without a key, the API falls back to deterministic pattern extraction. AI output is treated as unverified evidence, not a final verdict.

## Current implementation status
- Dashboard, report form, campaign list, campaign detail and intelligence feed are implemented. Dashboard, campaign and report views now read sanitized records from Supabase when configured; otherwise they clearly label the fallback seed dataset as simulated.
- Dashboard metrics use live database counts. Campaign investigation pages show stored report links and evidence types, not a fabricated relationship graph. Phone and payment indicator values are masked in campaign views.
- `POST /api/reports` validates submissions, applies a basic in-memory rate limit, extracts indicators, saves reports and indicators to Supabase, and correlates exact shared indicators.
- Matching thresholds are based on shared observable identifiers (domain 40, handle 35, phone 35, payment identifier 40, brand 20). Similar wording alone does not create a campaign.
- The in-memory rate limit is a development guard, not production-grade distributed rate limiting.
- Human review/moderation, durable abuse prevention, transactional campaign correlation, report redaction, and automated test coverage remain to be built.

## Trust and safety
- Campaign links are hypotheses supported by explicit evidence.
- Raw report content remains private by default.
- Never fetch arbitrary submitted URLs from the application server.
- Clearly label fictional demo data as simulated.
