# Contributing

OfferFlow is early-stage and safety-sensitive. Changes should preserve the existing operating discipline around import formats, duplicate prevention, contract-field completeness, and live-send approval.

## Development

Run these checks before proposing changes:

```bash
npm run build
npm run lint
npm run test:import
npm run smoke
```

For CSV import changes, add or update coverage in `scripts/import-regression.mjs`. For launch, GHL, Supabase, PDF, or send-safety behavior, update `scripts/prelive-smoke.mjs` when a new invariant matters.

## Data Hygiene

Do not commit:

- `.env.local` or any private `.env` file
- `*.local` bridge/config files
- `offerflow-local-vault.json`
- MLS exports or generated offer files
- GoHighLevel private tokens
- Supabase service role keys
- screenshots, videos, or workflow-analysis artifacts containing live business data

## Pull Request Expectations

Describe the workflow affected, the safety gates preserved, and the validation commands run. For live-send behavior, include whether the change affects preview generation, duplicate memory, GHL opportunity creation, or final send authorization.
