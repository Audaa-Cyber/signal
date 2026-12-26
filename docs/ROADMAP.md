# Signal roadmap

This roadmap is ordered by dependency and risk, not by visual feature appeal.

## Phase 1: reliable ingestion

- [x] Add Supabase-backed atomic rate limiting.
- [ ] Apply and verify the rate-limit SQL migration.
- [ ] Add automated API and database tests.
- [x] Move report, indicator, correlation, and evidence writes into one transaction.
- [ ] Verify transaction rollback and advisory-lock behavior against the live database.
- [ ] Add bounded request-body handling and structured operational errors.
- [ ] Add rate-limit record retention.

## Phase 2: trustworthy intelligence

- [ ] Build a labelled evaluation dataset.
- [ ] Improve indicator extraction and normalization.
- [ ] Add deduplication and conflict handling.
- [ ] Evaluate match weights and threshold using labelled cases.
- [ ] Keep heuristic scores separate from calibrated confidence.
- [ ] Add indicator provenance and extraction method metadata.

## Phase 3: investigation workflow

- [x] Add analyst roles and authorization.
- [x] Add review, confirm, and dismiss campaign actions.
- [x] Add append-only campaign audit history.
- [ ] Apply and verify the moderation schema and API against the live database.
- [ ] Add report-level review and request-evidence actions.
- [ ] Add evidence inspection and timeline views.
- [ ] Add safe redaction for public summaries.

## Phase 4: community intelligence

- [ ] Add privacy-preserving reporter feedback.
- [ ] Add contribution quality signals after moderation is operational.
- [ ] Add report retention and deletion workflows.
- [ ] Add community-facing campaign subscriptions or alerts only after abuse controls are mature.

## Phase 5: production readiness

- [ ] Automated CI and test coverage.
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
