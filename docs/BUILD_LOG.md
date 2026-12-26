# Signal technical build log

This file records implementation milestones. Git commit history remains the canonical source for exact code changes.

## 2026-12-26: Project foundation

- Created the Next.js, TypeScript, Tailwind, and Supabase project foundation.
- Added report submission, campaign, feed, and dashboard surfaces.
- Added initial database schema and deterministic/optional AI extraction.
- Added exact-indicator correlation with evidence records.
- Added first-pass threat model and architecture notes.
- Added local visual stand-ins for the licensed Circuit Flash and Contour Tide components.

## 2026-12-27: Live intelligence read path

- Added server-side Supabase read models for dashboard, feed, campaign list, and campaign detail.
- Replaced placeholder dashboard counts with database-backed metrics.
- Removed the fabricated campaign relationship diagram in favor of stored evidence relationships.
- Masked phone and payment indicator values in campaign views.
- Clearly labelled simulated fallback data.

## 2026-12-27: Secure ingestion foundation

- Replaced the process-local rate limiter with a Supabase RPC call.
- HMAC-hashed the client IP with the server-side service-role key before persistence.
- Added an atomic rate-limit table/function to the schema.
- Restricted function execution to the Supabase service role, used SECURITY INVOKER with an empty search path, and explicitly restricted table grants.
- Added controlled 503 behavior when Supabase or the rate-limit RPC is unavailable.
- Added TODO, PRD, database, security, testing, roadmap, decisions, changelog, and journal documentation.
- Updated README, architecture, and threat-model documentation.

## Verification notes

The repository changes above were committed through GitHub. No local build, lint, typecheck, live Supabase migration, or end-to-end test has been run as part of this work. Implementation is not equivalent to verified behavior.
