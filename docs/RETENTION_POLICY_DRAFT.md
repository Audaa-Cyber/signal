# Report retention policy draft

<badge>Proposed only · requires product-owner and legal review</badge>

This document is a proposal, not an active deletion policy. Do not schedule report deletion until the retention periods and applicable legal requirements have been approved.

## Proposed retention schedule

| Data | Proposed period | Rationale |
|---|---:|---|
| Raw report text and submitted URL | 180 days from submission | Keep enough source context for investigation while limiting long-term exposure of personal data. |
| Extracted, unconfirmed indicators | 180 days from submission | Retain machine-extracted observables only while the source evidence is reasonably current. |
| Analyst-confirmed indicators and campaign evidence | 365 days from last campaign activity | Preserve reviewed threat intelligence for a useful investigation window. |
| Campaign and report audit events | 2 years | Preserve accountability for analyst decisions without retaining the original report body in the audit log. |
| HMAC rate-limit keys | 2 days | Support abuse throttling while limiting the lifetime of the pseudonymous network identifier. |

## Deletion behavior to implement after approval

1. Expired raw report content and submitted URLs should be deleted or irreversibly redacted.
2. Expired extracted indicators and their evidence links should be removed unless they are part of an approved active-investigation hold.
3. Confirmed indicators may be retained only while their campaign evidence remains within the approved retention window.
4. Audit events should remain append-only during their retention period. They must not contain raw report text, submitted URLs, IP addresses, or unnecessary personal data.
5. Any legal hold or active-investigation exception must be explicit, time-bounded, and recorded in the audit history.
6. Deletion must be transactional and tested for foreign-key/cascade behavior before a scheduler is enabled.

## Current implementation

- Rate-limit cleanup exists as `cleanup_report_rate_limits(interval)`, defaulting to two days. It is not scheduled yet.
- There is no report-content or indicator purge function.
- There are no reporter accounts, so there is no self-service reporter deletion flow or verified reporter-to-report lookup.
- Analysts can inspect private source reports. Public views use sanitized metadata and conservative redaction.

## Decisions required

- Approve or change the proposed 180-day raw report period.
- Approve or change the 365-day confirmed-intelligence period.
- Approve or change the 2-year audit period.
- Define who can place and release an investigation hold.
- Confirm the applicable legal requirements for the launch jurisdiction(s).

Until these decisions are approved, retain report data according to the current database behavior and do not claim that automatic report deletion is active.
