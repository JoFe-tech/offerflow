#!/usr/bin/env python3
"""Buy Box Pull post-processor: one Matrix raw export -> Deal Desk + OfferFlow CSVs."""

from __future__ import annotations

import argparse
import csv
from pathlib import Path

DEAL_DESK_CAP_BYTES = int(3.9 * 1024 * 1024)

DEAL_DESK_HEADERS = [
    "MLS Number",
    "House Number",
    "Compass/Direction",
    "Street Name",
    "Street Suffix",
    "Unit Number",
    "City",
    "Zip Code",
    "Bedrooms",
    "Bedrooms Plus",
    "Bathrooms",
    "Square Footage",
    "Lot Square Footage",
    "Pool",
    "Year Built",
    "Price Per Square Foot",
    "Original List Price",
    "Current List Price",
    "Agent Days on Market",
    "Fall Through Date",
    "Property Type",
    "Number of Interior Levels",
    "Taxes",
    "Tax Year",
    "Public Remarks",
    "Private Remarks",
]

OFFERFLOW_HEADERS = [
    "mlsId",
    "address",
    "unit",
    "city",
    "county",
    "state",
    "zip",
    "apn",
    "status",
    "listPrice",
    "beds",
    "baths",
    "sqft",
    "yearBuilt",
    "dom",
    "agentName",
    "agentEmail",
    "agentPhone",
    "brokerage",
    "legalDescription",
    "hoaName",
    "hoaFee",
    "hoaFrequency",
    "remarks",
]


def clean_text(value: str) -> str:
    return value.replace("\r", " ").replace("\n", " ").strip()


def trunc(text: str, max_length: int | None) -> str:
    text = clean_text(text)
    if not text or max_length is None or len(text) <= max_length:
        return text
    return text[: max_length - 1].rstrip() + "..."


def field(row: dict[str, str], key: str) -> str:
    return (row.get(key) or "").strip()


def clean_address(row: dict[str, str]) -> str:
    address = field(row, "Address Line").split(",", 1)[0].strip()
    address = " ".join(address.split())
    compass = field(row, "Compass Point")
    street_number = field(row, "Street Number")

    if address and compass:
        parts = address.split()
        if parts and parts[0] == street_number and compass not in parts[1:3]:
            address = " ".join([street_number, compass, *parts[1:]])

    if address:
        return address

    return " ".join(
        part
        for part in [
            street_number,
            compass,
            field(row, "Street Name"),
        ]
        if part
    )


def compute_bathrooms(full_baths: str, half_baths: str) -> str:
    try:
        full = float(full_baths.strip()) if full_baths.strip() else 0
        half = float(half_baths.strip()) if half_baths.strip() else 0
    except ValueError:
        return ""
    total = full + 0.5 * half
    return str(int(total)) if total == int(total) else str(total)


def build_deal_desk_row(row: dict[str, str], pub_max: int | None, priv_max: int | None) -> list[str]:
    return [
        field(row, "ML#"),
        field(row, "Street Number"),
        field(row, "Compass Point"),
        field(row, "Street Name"),
        "",
        field(row, "Unit Number"),
        field(row, "City Name"),
        field(row, "Zip Code"),
        field(row, "#Beds"),
        field(row, "Bedroom Description"),
        compute_bathrooms(field(row, "#FBaths"), field(row, "#HBaths")),
        field(row, "SqFt Liv Area"),
        field(row, "Lot Sq Footage"),
        field(row, "Pool YN"),
        field(row, "Year Built"),
        field(row, "LP$/SqFt"),
        field(row, "Original List Price"),
        field(row, "List Price"),
        field(row, "DOM"),
        field(row, "Status Change Date"),
        field(row, "Property Type"),
        field(row, "#Interior Levels"),
        field(row, "Real Estate Taxes"),
        field(row, "Tax Year"),
        trunc(field(row, "Remarks"), pub_max),
        trunc(field(row, "Broker Remarks"), priv_max),
    ]


def build_offerflow_row(row: dict[str, str]) -> list[str]:
    remarks = field(row, "Remarks")
    broker_remarks = field(row, "Broker Remarks")
    if broker_remarks:
        remarks = f"{remarks} Private remarks: {broker_remarks}" if remarks else broker_remarks

    return [
        field(row, "ML#"),
        clean_address(row),
        field(row, "Unit Number"),
        field(row, "City Name"),
        field(row, "County"),
        "FL",
        field(row, "Zip Code"),
        field(row, "Folio Number"),
        field(row, "Status"),
        field(row, "List Price"),
        field(row, "#Beds"),
        compute_bathrooms(field(row, "#FBaths"), field(row, "#HBaths")),
        field(row, "SqFt Liv Area"),
        field(row, "Year Built"),
        field(row, "DOM"),
        field(row, "Listing Agent's Name"),
        field(row, "Agent Email Address"),
        field(row, "Agent Phone"),
        field(row, "Office Name"),
        field(row, "Legal Description"),
        field(row, "Management Company"),
        field(row, "Association Fee"),
        "",
        clean_text(remarks),
    ]


def write_csv(path: Path, headers: list[str], rows: list[list[str]]) -> int:
    with path.open("w", newline="", encoding="utf-8") as file:
        writer = csv.writer(file)
        writer.writerow(headers)
        writer.writerows(rows)
    return path.stat().st_size


def read_rows(path: Path) -> list[dict[str, str]]:
    with path.open("r", newline="", encoding="utf-8-sig") as file:
        return list(csv.DictReader(file))


def output_paths(county: str, date: str, output_folder: Path) -> tuple[Path, Path, Path]:
    return (
        output_folder / f"{county} Deal Desk Pt 1 of 2 - {date}.csv",
        output_folder / f"{county} Deal Desk Pt 2 of 2 - {date}.csv",
        output_folder / f"{county} OfferFlow {date}.csv",
    )


def process(source: Path, county: str, date: str, output_folder: Path) -> list[str]:
    if not source.exists():
        raise SystemExit(f"Source not found: {source}")

    output_folder.mkdir(parents=True, exist_ok=True)
    deal_desk_pt1, deal_desk_pt2, offerflow_path = output_paths(county, date, output_folder)
    rows_in = read_rows(source)
    messages = [f"Read {len(rows_in)} source rows from {source}"]

    half = len(rows_in) // 2
    parts = [
        ("Pt 1", deal_desk_pt1, rows_in[:half]),
        ("Pt 2", deal_desk_pt2, rows_in[half:]),
    ]

    for label, destination, rows_part in parts:
        csv_rows = [build_deal_desk_row(row, None, None) for row in rows_part]
        size = write_csv(destination, DEAL_DESK_HEADERS, csv_rows)
        trimmed = ""

        if size > DEAL_DESK_CAP_BYTES:
            for pub_max, priv_max in [(2000, 800), (1500, 600), (1000, 500), (700, 400), (500, 300)]:
                csv_rows = [build_deal_desk_row(row, pub_max, priv_max) for row in rows_part]
                size = write_csv(destination, DEAL_DESK_HEADERS, csv_rows)
                if size <= DEAL_DESK_CAP_BYTES:
                    trimmed = f", re-trimmed Public={pub_max}/Private={priv_max}"
                    break

        messages.append(
            f"[Deal Desk {label}] {destination.name}: {len(rows_part)} rows, "
            f"26 cols, {size / 1024 / 1024:.2f} MB, fits<3.9MB={size <= DEAL_DESK_CAP_BYTES}{trimmed}"
        )

    offerflow_size = write_csv(offerflow_path, OFFERFLOW_HEADERS, [build_offerflow_row(row) for row in rows_in])
    messages.append(
        f"[OfferFlow] {offerflow_path.name}: {len(rows_in)} rows, {len(OFFERFLOW_HEADERS)} cols, "
        f"{offerflow_size / 1024 / 1024:.2f} MB, no truncation"
    )

    c0 = DEAL_DESK_HEADERS[0].lower()
    c24 = DEAL_DESK_HEADERS[24].lower()
    c25 = DEAL_DESK_HEADERS[25].lower()
    validator_ok = (
        len(DEAL_DESK_HEADERS) >= 25
        and any(token in c0 for token in ("mls", "listing", "id"))
        and ("remarks" in c24 or "remarks" in c25)
    )
    messages.append(f"Deal Desk validator self-check: {'PASS' if validator_ok else 'FAIL'}")

    return messages


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Transform a Matrix Buy Box raw export for Deal Desk and OfferFlow.")
    parser.add_argument("--county", required=True, help="County label for output filenames, for example Broward.")
    parser.add_argument("--date", required=True, help="Date suffix for output filenames, YYYY-MM-DD.")
    parser.add_argument("--source", type=Path, required=True, help="Path to Offer App Raw Export YYYY-MM-DD.csv.")
    parser.add_argument(
        "--output-folder",
        type=Path,
        help="Where to write outputs. Defaults to the source file's folder.",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    output_folder = args.output_folder or args.source.expanduser().resolve().parent
    messages = process(args.source.expanduser().resolve(), args.county, args.date, output_folder.expanduser().resolve())
    print("\n".join(messages))


if __name__ == "__main__":
    main()
