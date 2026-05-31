# Security Policy

OfferFlow handles private CRM credentials, real estate workflow data, generated contracts, and send-history audit trails. Treat security issues as private until reviewed.

## Reporting

Use GitHub private vulnerability reporting if it is enabled for the repository. If it is not enabled, contact the maintainer privately through GitHub before opening a public issue.

Do not include live tokens, private MLS exports, generated contracts, customer data, or screenshots with sensitive data in a public report.

## Sensitive Areas

Security review should focus on:

- GoHighLevel token handling
- Supabase service role key handling
- hosted access middleware
- partner send-only access
- duplicate-send locks and offer memory
- generated PDF and vault backup behavior
- CSV import paths that could expose private listing or agent data
