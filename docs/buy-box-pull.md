# Buy Box Pull Runbook

This project contains maintainer's recurring Buy Box Pull memory for internal operations.

Full source playbook:
`/path/to/project/Buy Box Pull - source playbook.md`

## Ask First

Every run starts by confirming:

1. County, one county only.
2. Price range. Default: `$50,000-$600,000`.
3. Property types. Default: `Single Family only`.
4. Status. Default: `Active only`.
5. Beds/baths. Default: any beds and any baths unless maintainer says otherwise.
6. Outputs. Default: both `Deal Desk` and `OfferFlow`.

## Outputs

One Matrix raw export becomes three CSV files:

- `[County] OfferFlow YYYY-MM-DD.csv`
  - All rows.
  - OfferFlow's native import format.
  - No truncation.
  - Uses `Current List Price` as `listPrice`; do not let OfferFlow infer price from Matrix's `Original List Price`.

- `[County] Deal Desk Pt 1 of 2 - YYYY-MM-DD.csv`
  - First half of rows.
  - Exact 26-column Deal Desk positional format.
  - Must stay below the browser upload cap target.

- `[County] Deal Desk Pt 2 of 2 - YYYY-MM-DD.csv`
  - Second half of rows.
  - Exact 26-column Deal Desk positional format.
  - Must stay below the browser upload cap target.

## Upload Order And Destinations

- The raw Matrix export is the "5k export" source file. Use it to create the downstream files; do not upload the raw Matrix export directly to Deal Desk.
- Upload the full OfferFlow CSV to OfferFlow MLS Intake.
- Upload both split Deal Desk CSVs to Deal Desk as separate sessions.
- Deal Desk and OfferFlow formats are different. Do not reuse one app's output file for the other app.

## Matrix Reminders

- MLS: Matrix by Cotality at `sef.mlsmatrix.com`.
- Custom export: `Offer App Export`.
- Default storage root: `/path/to/buy-box-pulls`.
- Use one run folder per pull: `YYYY-MM-DD County`, for example `/path/to/buy-box-pulls/2026-05-21 Broward`.
- Raw export rename format inside the run folder: `Offer App Raw Export YYYY-MM-DD.csv`.
- Matrix caps exports at 5,000 records. If count shows `5000+`, split the search by price band before export.
- Ask maintainer for explicit approval before triggering downloads.

## Post-Processing

Use the reusable script:

```bash
python3 scripts/buybox_pull_postprocess.py \
  --county Broward \
  --date 2026-05-08 \
  --source "/path/to/buy-box-pulls/2026-05-08 Broward/Offer App Raw Export 2026-05-08.csv"
```

Optional output folder:

```bash
python3 scripts/buybox_pull_postprocess.py \
  --county Broward \
  --date 2026-05-08 \
  --source "/path/to/raw.csv" \
  --output-folder "/path/to/buy-box-pulls/2026-05-08 Broward"
```

Before handing files back, verify:

- raw source row count;
- Deal Desk files each have 26 columns;
- OfferFlow file has native import headers and uses current list price;
- row totals add up correctly;
- each Deal Desk file is under the cap target.

## Latest Completed Run Memory

Miami-Dade run completed from Matrix on `2026-05-21`.

- Criteria: Miami-Dade County, Active, Single Family only, `$50,000-$600,000`, any beds/baths.
- Matrix result count: `1,102`.
- OfferFlow file: `1,102` rows.
- Deal Desk files: `551` rows each.
- Deal Desk Pt 1 and Pt 2 uploaded successfully.
- OfferFlow imported successfully into the browser local vault. The vault showed `6,098` listings after import.
- OfferFlow preview showed `1,090` send-ready rows and `12` rows needing fixes.
- Important lesson: OfferFlow must receive native headers and current `List Price` as `listPrice`. Do not map or infer from `Original List Price`; this caused a preview row to show `$700,000` even though the current list price was `$600,000`.
- OfferFlow cloud/backend sync did not complete. The no-login backend bridge was reachable and cloud showed `4,997` listings, but production sync failed. A safe vault export was saved in that run folder as `OfferFlow Vault Backup 2026-05-21.json`.
