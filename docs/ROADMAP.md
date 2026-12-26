# Signal roadmap

This roadmap is ordered by dependency and risk, not by visual feature appeal.

## Phase 1: reliable ingestion

- [x] Add Supabase-backed atomic rate limiting.
- [ ] Apply and verify the rate-limit SQL migration.
- [ ] Add automated API and database tests.
- [x] Move report, indicator, correlation, and evidence writes into one transaction.
- [ ] Verify transaction rollback and advisory-lock behavior against the live database.
- [x] Add bounded request-body handling and controlled service-unavailable responses.
- [x] Add a service-role-only rate-limit cleanup function; scheduling and live verification remain pending.

## Phase 2: trustworthy intelligence

- [x] Add an initial labelled evaluation dataset for domains, handles, international phones, payment identifiers, and brands; expand it before calibration.
- [ ] Continue improving indicator extraction and normalization; malformed domain-label filtering and payload validation are now covered by regression tests.
- [ ] Add exact duplicate-report detection and conflict handling.
- [ ] Evaluate match weights and threshold using labelled cases.
- [ ] Keep heuristic scores separate from calibrated confidence.
- [ ] Add indicator provenance and extraction method metadata.

## Phase 3: investigation workflow

- [x] Add analyst roles and authorization.
- [x] Add review, confirm, and dismiss campaign actions.
- [x] Add append-only campaign audit history.
- [ ] Apply and verify the moderation schema and API against the live database.
- [x] Implement report-level review, request-evidence, and dismissal actions with transactional audit writes.
- [x] Add evidence inspection and campaign/report moderation timelines.
- [x] Add conservative redaction for public campaign summaries; validate against a broader privacy corpus before production.

## Phase 4: community intelligence

- [ ] Add privacy-preserving reporter feedback.
- [ ] Add contribution quality signals after moderation is operational.
- [ ] Add report retention and deletion workflows.
- [ ] Add community-facing campaign subscriptions or alerts only after abuse controls are mature.

## Phase 5: production readiness

- [x] Add CI for typecheck, lint, intelligence/payload/redaction regression tests, dependency audit, and production build. Live database integration tests remain pending.
- [ ] Dependency and secret scanning.
- [ ] Structured monitoring and alerting.
- [ ] Load and abuse testing.
- [ ] Accessibility and mobile QA.
- [ ] Production deployment and end-to-end verification.

## Deferred

- Automated URL crawling.
- Automatic attacker attribution.
- Public raw-report access.
- Reputation scoring before moderation.
