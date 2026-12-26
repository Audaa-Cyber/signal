# Signal product requirements

## Product summary

Signal is a community-powered cyber threat intelligence platform that connects individual suspicious-activity reports into possible coordinated scam campaigns.

**Tagline:** See the pattern. Stop the spread.

## Problem

A person often sees one suspicious message, URL, account, or payment request without knowing that other people have encountered related activity. Single-message scam checkers can assess one artifact, but they do not necessarily connect independent reports into a shared intelligence picture.

## Product approach

Signal collects reports, extracts observable indicators, and links reports when concrete evidence supports a relationship. It presents a relationship as a hypothesis until a human review process confirms it.

## Primary users

- People reporting suspicious messages, URLs, accounts, and payment requests.
- Analysts or moderators reviewing patterns and possible campaigns.
- Community members browsing sanitized threat intelligence.

## MVP requirements

1. Submit suspicious text, a URL, an account/handle, or a payment request.
2. Extract indicators, category, tactics, and a cautious summary.
3. Normalize indicators and store them separately from raw reports.
4. Correlate reports using exact shared indicators as the first signal.
5. Explain every proposed relationship with explicit evidence.
6. Display a threat feed, campaign list, and campaign investigation view.
7. Keep raw report text and reporter-identifying information private by default.
8. Clearly label simulated demo records.
9. Never fetch arbitrary submitted URLs from the application server.

## Correlation policy

- Exact domains, handles, phone numbers, payment identifiers, and brand indicators may contribute to a match.
- Similar wording or generic tactics alone must not create a campaign.
- A match score is a heuristic engineering score, not a probability.
- A campaign link is labelled as a possible connection until reviewed.
- The system must not infer or publish attacker identity without strong, independently verified evidence.

## Non-functional requirements

- Server-only access to the Supabase service-role key.
- Row-level security enabled on database tables.
- Bounded report size and abuse protection.
- Safe handling of untrusted user text and AI output.
- Sanitized read models; no raw report content in public feed responses.
- Mobile-friendly, accessible reporting and investigation flows.

## Out of scope for the MVP

- Automatic crawling or visiting of submitted URLs.
- Automatic attribution to a person, group, or organization.
- Public exposure of raw reports or private reporter details.
- Fully automated campaign confirmation.
- Reputation scores before moderation and abuse controls are operational.

## Success criteria

- A report can be submitted and persisted.
- Extracted indicators can be inspected internally.
- Exact shared indicators can produce a possible campaign relationship with evidence.
- Unrelated reports are not grouped solely because their wording is similar.
- Users can distinguish live database data from simulated demo data.
- Security and quality claims are backed by test or deployment evidence.


## Analyst moderation

Automated campaign groupings remain unverified until reviewed. Approved analysts authenticate through Supabase Auth and receive an explicit analyst/admin role assignment. Analysts can move a campaign into review, confirm a finding, or dismiss a campaign. Demo campaigns cannot be moderated. Each decision records the actor, action, previous/new state, optional note, and timestamp in an append-only audit history. Anonymous users cannot invoke these actions or read the audit trail.


## Analyst investigation workflow

- Analysts authenticate through Supabase Auth and must have an explicit analyst/admin profile.
- Analysts can review, request more evidence for, or dismiss individual reports. Request-evidence notes are internal only; the anonymous reporter is not contacted.
- Analysts can confirm or reject each extracted indicator. Machine-extracted indicators remain extracted until reviewed.
- Campaign, report, and indicator actions write append-only audit events in the same transaction as the state change.
- Raw report content and audit notes are available only through analyst-authorized, private/no-store endpoints.

## Duplicate submissions and reporter privacy

- Exact duplicate candidates are identified from normalized report text plus submitted type and URL.
- Every submission is still stored independently. Identical messages from different people are independent evidence and must not be discarded.
- Public reporting is anonymous and does not create persistent reporter accounts or browser fingerprints. HMAC IP pseudonyms are used only for short-lived rate limiting.
- The retention schedule is a draft and requires product-owner/legal approval before automated deletion.
