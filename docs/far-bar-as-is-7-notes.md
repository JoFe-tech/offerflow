# FAR/BAR AS IS 7 Template Notes

Source file received from:

`/path/to/licensed-contract-template.pdf`

Project copy:

`public/templates/far-bar-as-is-7.pdf`

This PDF is intentionally ignored for public GitHub publishing. Use a licensed local copy when running the default mapper.

## Inspection Result

- PDF version: 1.3
- Page count: 13
- Size: about 307 KB
- Fillable AcroForm fields found by `pdf-lib`: 0

## Build Implication

This contract should be handled as a flattened PDF. The fast internal-tool approach is to draw mapped text and an adopted buyer signature onto the PDF pages using coordinates, then save a new PDF.

The current app now uses `pdf-lib` to load `/templates/far-bar-as-is-7.pdf` and draw the starter mapped fields. Buyer signatures are adopted inside the app, rendered as a signature image, and embedded automatically wherever the template maps `buyer.signature`.

The template screen now includes an offer pipeline-style visual mapper: page controls, blue field boxes, drag-to-place behavior, resize handles, and a selected-field inspector. The coordinate table is still available below the canvas for fine tuning.

The starter import now uses a fuller FAR/BAR field inventory covering buyer/seller, property details, parcel/legal description, purchase price, deposits, escrow/title contacts, closing/acceptance dates, inspection period, HOA, commission, buyer email/signature, and buyer initials across the contract pages.

The next accuracy step is visual calibration: compare the generated PDF against the actual contract and adjust each field's page/x/y/width values.
