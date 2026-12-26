# Reporter privacy and abuse controls

## MVP reporter model

Signal accepts reports without creating a reporter account or persistent reporter profile. A report is an evidence record, not a user identity record.

- Do not request a name, email address, wallet address, or account registration for public report submission.
- Do not create a persistent reporter ID, browser fingerprint, or cross-device tracking identifier.
- The raw report text and submitted URL are stored as private report evidence and are not displayed in public feeds.
- Reporters are asked to remove personal details, passwords, and verification codes before submission.
- Submitted URLs are stored as text and are never fetched automatically by the application server.

## Abuse control for the MVP

The current ingestion gate uses a short-lived network-level rate limit:

- Five submissions per 60-second window per client IP.
- The client IP is read only from a single-IP request header configured in `TRUSTED_CLIENT_IP_HEADER`.
- The hosting proxy must overwrite the configured header. Production ingestion fails closed with HTTP 503 if the header is absent, malformed, or contains a comma-separated forwarding chain.
- The application computes an HMAC-SHA256 digest using `RATE_LIMIT_HMAC_SECRET`. The raw IP is not sent to Supabase, stored in the database, or written to application logs.
- The HMAC digest is a temporary rate-limit pseudonym, not a reporter identity. It can correlate requests from the same IP while a rate-limit row exists.
- Rate-limit rows are intended to be removed after two days by the service-role-only `cleanup_report_rate_limits` function. The scheduler still needs to be configured and verified.

## Known limitations

- Shared networks (schools, offices, public Wi-Fi, carrier NAT) share a rate-limit bucket. This can affect multiple people behind one public IP.
- IP-based limits do not reliably stop distributed bot traffic or attackers using proxy networks.
- A missing or misconfigured trusted proxy header intentionally blocks production submissions instead of silently falling back to an attacker-controlled value.
- There is no reporter account, reporter messaging channel, self-service report deletion, or identity recovery process.
- Report text may contain personal data even when the form asks reporters to remove it. Public redaction is defense-in-depth and does not guarantee complete anonymization.

## Before public launch

- Verify the deployment provider overwrites the configured single-IP header.
- Schedule and verify rate-limit cleanup.
- Add edge-level quotas and bot detection appropriate to the selected hosting provider.
- Approve the proposed schedule in [RETENTION_POLICY_DRAFT.md](RETENTION_POLICY_DRAFT.md) with the product owner and applicable legal requirements before enabling automated deletion.
- Add a privacy-reviewed feedback mechanism only after abuse controls are sufficient to prevent vote manipulation.
