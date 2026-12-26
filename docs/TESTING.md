# Signal testing plan

## Current verification status

GitHub Actions run #73 passed dependency installation, typecheck, lint, and production build for the pre-moderation baseline. GitHub Actions run #83 passed typecheck, lint, and production build for the analyst moderation implementation. GitHub Actions run #105 passed dependency installation, typecheck, lint, and production build after the dedicated HMAC secret and streaming request-body limit were added. No local checks or live Supabase integration tests have been recorded. The intelligence test suite is part of GitHub Actions. Run #137 passed typecheck, lint, tests, and production build. Run #141 passed the same checks and reported zero npm audit vulnerabilities after the Next.js/PostCSS patch. Run #178 passed with the dependency audit configured as a blocking CI step. Run #194 passed after the evidence-backed campaign indicator read-model correction; run #199 also passed the full pipeline on the updated repository state. Do not treat implementation as verified until these checks run.

## Local checks

GitHub Actions run #351 passed typecheck, lint, tests, dependency audit, and production build for the indicator verification changes. Local checks have not been run because the user's registered desktop is currently offline. The user's registered desktop is currently offline, so do not mark these checks complete until the project workspace is reachable.

- npm install
- npm run typecheck
- npm run lint
- npm run build

## Intelligence extraction regression tests

Run `npm test`. The current suite covers URL/domain normalization, phone normalization and short-number rejection, email-versus-handle detection, repeated-domain deduplication, and cautious preliminary classification. A labelled fixture now covers domains, handles, international phone values, payment IDs, and brands. Payment and brand cases currently test source-evidence validation rather than deterministic extraction. Expand with additional international, false-positive, and real-world examples. Source-evidence validation now has domain and handle regression tests.

## Report API cases

- Reject invalid JSON with HTTP 400.
- Unit-test malformed payload objects, short/long content, invalid URL schemes, oversized URLs, and valid payloads.
- Reject request bodies larger than 16 KB before JSON parsing.
- Reject non-object JSON payloads.
- Reject content shorter than 20 characters.
- Reject content longer than 12,000 characters.
- Reject non-HTTP(S) submitted URL schemes.
- Unit-test report payload validation for malformed JSON objects, content bounds, URL bounds, and valid values.
- Test shared streaming JSON parsing for malformed JSON, arrays/non-object payloads, oversized bodies, and valid objects.
- Confirm report ingestion uses a 16 KB body limit and campaign/report moderation uses a 4 KB limit.
- Accept valid report payloads when Supabase is configured.
- Return a safe service-unavailable response when database configuration or the rate-limit RPC is unavailable.
- Accept the first five submissions in a window.
- Reject the sixth submission in the same 60-second window with HTTP 429.
- Allow requests again after the window expires.
- Verify concurrent submissions cannot exceed the configured counter.
- Verify raw IP addresses are never inserted into the rate-limit table.
- Production report submission returns 503 when `TRUSTED_CLIENT_IP_HEADER` is missing, invalid, or absent from the request.
- Accept only a single valid IP value from the explicitly configured proxy-controlled header; reject comma-separated forwarding chains.
- Local development uses loopback only when the trusted proxy header is absent.
- Verify production returns HTTP 503 when `TRUSTED_CLIENT_IP_HEADER` is missing, invalid, or absent from the request.
- Verify a configured single-IP proxy header is accepted and comma-separated forwarding chains are rejected.
- Verify local development uses loopback only when the trusted header is absent.

## Correlation cases

- Exact domain match produces evidence-backed possible correlation.
- Exact handle, phone, and payment matches are handled consistently.
- Similar wording without shared exact indicators does not create a campaign.
- A new report is not silently merged into multiple unrelated campaigns.
- Evidence records point to the current report and the matching indicator.
- Campaign list/detail shared-indicator displays include only indicators referenced by stored report_evidence rows, not every indicator found in linked reports.
- Force a failure during campaign/evidence insertion and verify the report and indicators are rolled back.
- Submit concurrent reports with a shared exact indicator and verify they do not create duplicate campaign clusters.

## Report moderation cases

- Anonymous report moderation requests receive HTTP 401.
- Invalid or expired Supabase access tokens receive HTTP 401.
- Authenticated non-analysts receive HTTP 403.
- Analysts can start review, request more evidence with a note, or dismiss a live report.
- Request-evidence without a meaningful note is rejected.
- Simulated reports cannot be moderated.
- Dismissed reports cannot be changed.
- Every successful report action writes an append-only audit event in the same transaction as the status change.
- A forced audit insert failure rolls back the report status change.
- Report audit history is visible only to approved analysts and returned with private/no-store caching.

## Indicator verification cases

- New extracted indicators default to `extracted`.
- Anonymous and non-analyst requests receive 401/403.
- Approved analysts can confirm or reject an indicator.
- Every status change writes an append-only audit event in the same transaction.
- Failed audit insertion rolls back the indicator status update.
- Indicator audit notes appear only in the private analyst report timeline.

These are live database integration cases and remain unverified until the dedicated Signal Supabase project is configured.

## Exact duplicate report cases

- Repeating the same normalized report text, submitted type, and URL returns `duplicateCandidate: true` and still creates a separate report.
- Whitespace/case-only changes are normalized and treated as exact duplicates.
- A different submitted type or URL is not suppressed.
- Near-duplicate wording is not suppressed.
- Concurrent identical submissions are serialized for duplicate-candidate detection but each is stored as a separate report.
- The duplicate-candidate response does not reveal the existing report ID to the submitter.

These are live database integration cases and remain unverified until the dedicated Signal Supabase project is configured.

## Analyst moderation cases

- Anonymous review API requests receive HTTP 401.
- Invalid or expired Supabase access tokens receive HTTP 401.
- Authenticated users without an analyst profile receive HTTP 403.
- An analyst can move a live campaign to under review, confirm it, or dismiss it.
- Demo campaigns cannot be moderated.
- Dismissed campaigns cannot be changed through the review API.
- Every successful action creates an audit event with actor, previous/new state, note, and timestamp.
- A forced audit insert failure rolls back the campaign status update.
- Anonymous users cannot read audit events, analyst profiles, or raw report details.
- Authenticated non-analysts cannot read raw report details.
- Approved analysts can view source report content and extracted indicators.
- Phone and payment values are masked by default in the analyst report view.
- Report moderation actions and their notes appear in the report audit timeline.
- Campaign investigation timeline orders evidence records and analyst moderation events by timestamp.
- Private report and audit-history responses include `Cache-Control: private, no-store` and are not cached by the browser.
- The application role cannot update or delete existing audit events.

## Public summary redaction cases

- Email addresses are replaced with a redaction marker.
- Phone-like values are replaced with a redaction marker.
- Credential assignments (including API-key assignments) and sensitive URL query values (including tokens) are redacted.
- Validate false positives and international formatting against a labelled privacy corpus before public launch.

## Privacy and authorization cases

- Browser code and bundles do not contain the service-role key.
- Anonymous clients cannot read or write private tables.
- Dashboard and feed responses never include raw report content.
- Phone and payment values are masked in campaign views.
- Simulated records are visibly labelled.

## Manual UI checks

- Shared loading and service-error states.
- Dashboard, campaign list, and feed empty states.

- Report submission success and error states.
- Rate-limit error state.
- Empty feed and campaign states.
- Campaign detail with no evidence.
- Mobile layout and keyboard navigation.
- Reduced-motion behavior for decorative animation.
