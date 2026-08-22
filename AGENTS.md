# AGENTS.md

## Cursor Cloud specific instructions

OfferFlow is a single React 19 + Vite + TypeScript SPA (no monorepo). Standard commands
live in `README.md` and `package.json` scripts; this section only captures the non-obvious
context for working in a Cloud Agent VM after `npm install` has already run.

### Services / how to run
- Web app (the only long-running service): `npm run dev` starts Vite on `0.0.0.0:5173`.
  It serves both the SPA and a dev-only API bridge.
- The `/api/*` routes in local dev are handled by a Vite plugin in
  `src/server/offerflowBridge.ts` — **not** by the files under `api/`. The `api/` folder
  holds Vercel serverless functions used only in production deploys. In dev, only the routes
  listed by `GET /api/health` are bridged; other `api/*.ts` files may be served as raw ES
  modules by Vite, which is expected and not a bug.
- No login, PIN, or secrets are required for local development: the app defaults to the
  `admin` role locally, and all GoHighLevel / Supabase integrations are optional. Their env
  vars (see `.env.example` / `docs/production-env.md`) are only needed for live GHL sends and
  Supabase production sync — do not configure them just to run or test the app.

### Data / state
- App state persists in browser `localStorage` (the "vault"), plus an optional
  `offerflow-local-vault.json` at the repo root. Imports done in one browser session persist
  for that origin; there is no database to seed.

### Testing / validation gates
- Gates are `npm run build`, `npm run lint`, `npm run test:import`, `npm run smoke`
  (or `npm run check` for build+lint+test:import). All are pure Node/ESLint and need no
  external services or network.
- `npm run lint` prints a `[BABEL] ... deoptimised the styling of src/main.tsx as it exceeds
  the max of 500KB` note. This is harmless — the entire app UI lives in the very large
  `src/main.tsx`.
- The Python Buy Box post-processor (`scripts/buybox_pull_postprocess.py`) uses only the
  Python 3 standard library. Run it with `python3`; it needs no pip install. Input is a raw
  Matrix MLS CSV export (see `docs/buy-box-pull.md` for the expected columns).

### Safety
- Never trigger a live "Fire Offer" / send action during testing — live sends contact
  GoHighLevel, are gated behind hard stops, and require secrets. CSV import + viewing/searching
  listings is the safe way to exercise core functionality end to end.
