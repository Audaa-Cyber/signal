# Signal testing plan

## Current verification status

No local typecheck, lint, production build, Supabase integration test, or browser end-to-end test has been recorded for the latest ingestion changes. Do not treat implementation as verified until these checks run.

## Local checks

- npm install
- npm run typecheck
- npm run lint
- npm run build

## Report API cases

- Reject invalid JSON with HTTP 400.
- Reject content shorter than 20 characters.
- Reject content longer than 12,000 characters.
- Reject non-HTTP(S) submitted URL schemes.
- Accept valid report payloads when Supabase is configured.
- Return a safe service-unavailable response when database configuration or the rate-limit RPC is unavailable.
- Accept the first five submissions in a window.
- Reject the sixth submission in the same 60-second window with HTTP 429.
- Allow requests again after the window expires.
- Verify concurrent submissions cannot exceed the configured counter.
- Verify raw IP addresses are never inserted into the rate-limit table.

## Correlation cases

- Exact domain match produces evidence-backed possible correlation.
- Exact handle, phone, and payment matches are handled consistently.
- Similar wording without shared exact indicators does not create a campaign.
- A new report is not silently merged into multiple unrelated campaigns.
- Evidence records point to the current report and the matching indicator.
- Force a failure during campaign/evidence insertion and verify the report and indicators are rolled back.
- Submit concurrent reports with a shared exact indicator and verify they do not create duplicate campaign clusters.

## Privacy and authorization cases

- Browser code and bundles do not contain the service-role key.
- Anonymous clients cannot read or write private tables.
- Dashboard and feed responses never include raw report content.
- Phone and payment values are masked in campaign views.
- Simulated records are visibly labelled.

## Manual UI checks

- Report submission success and error states.
- Rate-limit error state.
- Empty feed and campaign states.
- Campaign detail with no evidence.
- Mobile layout and keyboard navigation.
- Reduced-motion behavior for decorative animation.
