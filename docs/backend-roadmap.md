# OfferFlow Backend Roadmap

## Current Cheap Mode

- Browser local vault stores listings, buyers, offers, offer memory, templates, email templates, buy box settings, and safe backups.
- Export vault creates a JSON backup without private tokens.
- Import vault restores the working database while preserving the current GHL private token.
- MLS intake supports CSV upload as the primary source and online/pasted listing lookup as the fallback.

## Production Database

Use Supabase Postgres plus Supabase Storage.

- Postgres stores listings, imports, offer history, address memory, buyers, templates, fields, and integration metadata.
- Listing ARV, MAO, and analysis notes are first-class columns as well as part of the listing JSON, so the maintainer can search/report on deal analysis over years of offers.
- Storage stores generated offer PDFs and uploaded contract PDFs.
- GHL private tokens should move out of browser storage and into encrypted server-side storage or environment variables.
- The current production SQL is in `docs/supabase-vault-schema.sql` and is also exposed to the app as `/supabase-vault-schema.sql`.

## Capacity Target

the maintainer's stated volume is about 400 offers per month.

- 1 year: 4,800 offer rows.
- 5 years: 24,000 offer rows.
- This is small for Postgres. The only storage-heavy part is generated PDFs, which belong in object storage.

## Build Order

1. Keep local vault active while the product flow is still changing.
2. Create a Supabase project.
3. Run `docs/supabase-vault-schema.sql`.
4. Add auth for the maintainer, Sender, and any VA.
5. Move listings/offers/memory from local state to Supabase tables.
6. Move generated PDFs to Supabase Storage.
7. Move GHL token handling to the backend.
