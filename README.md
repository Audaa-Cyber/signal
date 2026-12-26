# Signal

Signal is an AI-assisted community cyber threat intelligence platform. It turns individual suspicious-activity reports into evidence-backed connections between possible scam campaigns.

> See the pattern. Stop the spread.

## Stack
- Next.js App Router + TypeScript
- Tailwind CSS
- Supabase PostgreSQL
- Deterministic indicator extraction starter
- Evidence-first campaign correlation (in progress)

## Run locally
```bash
npm install
cp .env.example .env.local
npm run dev
```

Set `REACTBITS_LICENSE_KEY` in `.env.local`, then install the licensed Circuit Flash component:
```bash
npx shadcn@latest add @reactbits-starter/circuit-flash-tw
```
The current visual in `components/circuit-flash.tsx` is a temporary local stand-in, not the licensed React Bits source. The registry configuration is already in `components.json`. Do not commit `.env.local` or your key.

## Supabase setup
1. Create a Supabase project.
2. Run `supabase/schema.sql` in the SQL editor.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`.
4. Never expose the service role key in a `NEXT_PUBLIC_*` variable.

## Current implementation status
- Dashboard, report form, campaign list and intelligence feed are UI prototypes with clearly labelled simulated seed data.
- `POST /api/reports` validates submissions, applies a basic in-memory rate limit, extracts simple indicators and saves reports to Supabase.
- Indicator extraction is deterministic and preliminary. It is not yet an AI model and campaign correlation is not yet wired into the submission pipeline.
- The in-memory rate limit is a development guard, not production-grade distributed rate limiting.

## Trust and safety
- Campaign links must be presented as hypotheses supported by explicit evidence.
- Similar wording alone must never automatically merge reports.
- Raw report content must remain private by default.
- Never fetch arbitrary submitted URLs from the application server.
- Clearly label fictional demo data as simulated.
