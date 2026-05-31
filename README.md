# OfferFlow

OfferFlow is a workflow tool for small real estate operators who need to turn MLS exports into controlled offer workflows without losing auditability. It combines MLS intake, offer staging, contract/PDF generation, GoHighLevel handoff, duplicate-send safety checks, Supabase-backed production search/sync, and Buy Box CSV post-processing.

The project is currently tailored to internal operations operations in South Florida, but the core patterns are reusable for other operators with similar MLS-to-offer workflows.

## What It Does

- Imports MLS and Deal Desk style CSVs into a searchable local vault.
- Separates lead-ready rows from rows missing contract-critical data.
- Generates offer packets from mapped contract templates.
- Stages Fire Offer runs with ARV, rehab math, manual offer amount, and read-back checks.
- Sends through a GoHighLevel bridge only after duplicate, price, field, and preview safety gates pass.
- Syncs listings, offers, send events, and duplicate memory through a Supabase production bridge.
- Produces Buy Box Pull outputs from one Matrix raw export: one OfferFlow CSV and two split Deal Desk CSV files.

## Safety Model

OfferFlow treats live sends as high-risk actions. The app includes hard stops for duplicate production memory, live send locks, prior GHL opportunities, missing contract fields, stale import warnings, and offers at or above list price. Preview verification is the authority before a real send.

Generated local vault backups intentionally exclude private integration tokens. Server-side credentials belong in deployment environment variables, not browser code or committed files.

## Tech Stack

- React 19 and Vite
- TypeScript
- Supabase
- GoHighLevel API bridge
- PDF generation with `pdf-lib`
- Node-based regression and pre-live smoke checks
- Python Buy Box post-processor for Matrix exports

## Local Setup

Install dependencies:

```bash
npm install
```

Start the local app:

```bash
npm run dev
```

Run the main validation gates:

```bash
npm run build
npm run lint
npm run test:import
npm run smoke
```

The combined local check is:

```bash
npm run check
```

## Environment

Copy `.env.example` to `.env.local` for local private values. Never commit real GHL tokens, Supabase service role keys, private access passwords, MLS exports, generated vaults, screenshots, or video analysis files.

Key server-side variables are documented in [docs/production-env.md](docs/production-env.md).

## Buy Box Pulls

The reusable Matrix export post-processor is:

```bash
python3 scripts/buybox_pull_postprocess.py --county Broward --date 2026-05-08 --source /path/to/raw-matrix-export.csv
```

See [docs/buy-box-pull.md](docs/buy-box-pull.md) for the full runbook and output contracts.

## Public Release Checklist

Before publishing a GitHub repository publicly:

- Keep `.env.local`, `*.local`, local vaults, generated offer artifacts, MLS exports, screenshots, and video analysis out of Git.
- Replace business-specific defaults with deployer-owned settings where needed.
- Verify the app with `npm run build`, `npm run lint`, `npm run test:import`, and `npm run smoke`.
- Bring your own licensed contract template PDF. The public repo does not include contract forms with separate redistribution rights.

## License

OfferFlow source code is released under the MIT License. Contract templates, MLS exports, generated offer files, and third-party service data are not included in that license unless explicitly stated by their owners.
