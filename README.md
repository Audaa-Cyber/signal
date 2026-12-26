# Signal

Signal is an AI-assisted community cyber threat intelligence platform. It turns individual suspicious-activity reports into evidence-backed connections between possible scam campaigns.

> See the pattern. Stop the spread.

## Project status
Initial project scaffold is being established. The first milestone is a working dashboard and threat-reporting flow, followed by structured extraction, evidence-based correlation, and STRIDE-informed platform security.

## Stack
- Next.js App Router + TypeScript
- Tailwind CSS
- shadcn/ui conventions
- Supabase (planned backend)
- AI-assisted indicator extraction (provider configurable)
- Deterministic evidence scoring for report correlation

## Local development
```bash
npm install
cp .env.example .env.local
npm run dev
```

Set `REACTBITS_LICENSE_KEY` in `.env.local` before installing the licensed Circuit Flash component:
```bash
npx shadcn@latest add @reactbits-starter/circuit-flash-tw
```

Do not commit `.env.local` or your license key.

## Safety and trust
- Campaign links are hypotheses backed by explicit evidence, not claims about an identified actor.
- Similar wording alone must not automatically merge reports.
- Raw report content is not intended for public display.
- Submitted URLs must never be fetched directly by the application server.
- Demo incidents must be clearly marked as simulated.
