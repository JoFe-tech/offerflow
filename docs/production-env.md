# OfferFlow Production Environment

Use these server-side environment variables when deploying the API bridge. Do not put the GHL private token in browser code.

## Required for GHL Sending

- `OFFERFLOW_GHL_TOKEN` - GoHighLevel private integration token.
- `OFFERFLOW_GHL_LOCATION_ID` - GoHighLevel location ID.
- `OFFERFLOW_GHL_PIPELINE` - Pipeline name.
- `OFFERFLOW_GHL_STAGE` - Stage name, currently `Offer Sent`.

## Required Before Sharing a Hosted URL

OfferFlow is a private internal tool. Before a deployed URL is shared or bookmarked, set both hosted-access variables in Vercel:

- `OFFERFLOW_ACCESS_USER` - the username for the browser password prompt.
- `OFFERFLOW_ACCESS_PASSWORD` - a strong private password.

`middleware.ts` checks those variables on every hosted request. If either value is blank, the deployed app stays unprotected by this middleware, which is useful for local development but not acceptable for launch.

For a send-only partner login, also set:

- `OFFERFLOW_PARTNER_ACCESS_USER` - partner username for the same browser password prompt.
- `OFFERFLOW_PARTNER_ACCESS_PASSWORD` - partner password. This role can search, preview, generate, and send offers, but the app hides admin setup, MLS intake/import, templates, email templates, buy-box, and full Supabase sync controls.

Partner sends still write the offer, send event, and duplicate-offer memory through the backend production bridge, so the warning triangle remains shared with the admin account.

The in-app PIN is only a convenience guard. Hosted privacy should come from this middleware, Vercel Deployment Protection, or both.

The code also accepts these fallback names if needed:

- `GHL_PRIVATE_TOKEN`
- `GHL_LOCATION_ID`
- `GHL_PIPELINE`
- `GHL_STAGE`

## API Routes

- `/api/ghl/test` - non-sending connection test.
- `/api/ghl/dry-run-offer` - non-sending field/pipeline dry run.
- `/api/ghl/send-offer` - creates/updates contact, opportunity, note, conversation, email, and PDF attachment.
- `/api/access-role` - reports whether the current hosted login is admin or partner so the browser can enforce send-only UI permissions.
- `/api/listing-lookup` - online listing lookup with address-mismatch protection.
- `/api/local-settings` - local development helper. In production, prefer environment variables.

## Vercel

This repo includes `vercel.json` for a cheap Vite + serverless deployment. Add the GHL variables above in the Vercel project settings before testing `/api/ghl/test`.

Also add `OFFERFLOW_ACCESS_USER` and `OFFERFLOW_ACCESS_PASSWORD` before sharing the hosted URL. Keep Vercel Deployment Protection enabled for preview deployments if available.

`/api/local-settings` is intentionally local-only. On a cloud host it refuses to save secrets to the filesystem and tells you to use environment variables instead.

## Go-Live Rule

Do not deploy live until the maintainer explicitly approves go-live. Before the first live batch, run:

```bash
npm run check
npm run smoke
```

Then run the in-app safe checks and one controlled send test.
