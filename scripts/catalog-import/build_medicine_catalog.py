#!/usr/bin/env python3
"""Build a normalized medicine catalogue staging file from the Indian medicine dataset.

Reads the CSV, drops discontinued and nameless rows, deduplicates on
(normalized name, manufacturer, pack size), and writes a JSON array plus a
summary text file to the scratchpad directory. Nothing is written to a
database or the repository.
"""

import csv
import json
import os
import re
import sys

INPUT_CSV = os.environ.get("MEDICINE_CSV", "data/updated_indian_medicine_data.csv")
OUT_DIR = os.environ.get("CATALOG_OUT", "out")
OUT_JSON = os.path.join(OUT_DIR, "medicine_catalog.json")
OUT_SUMMARY = os.path.join(OUT_DIR, "summary.txt")
DESC_MAX = 300

csv.field_size_limit(sys.maxsize)

_NON_ALNUM = re.compile(r"[^0-9a-z]+")


def norm_key(value):
    """Lowercase, replace punctuation/whitespace runs with a single space, trim."""
    if value is None:
        return ""
    return _NON_ALNUM.sub(" ", value.lower()).strip()


def clean(value):
    """Collapse internal whitespace and trim; None -> ''."""
    if value is None:
        return ""
    return re.sub(r"\s+", " ", value).strip()


def parse_price(value):
    v = clean(value).replace(",", "")
    if not v:
        return None
    try:
        return round(float(v), 2)
    except ValueError:
        return None


def is_discontinued(value):
    return clean(value).lower() in ("true", "1", "yes", "y", "t")


def main():
    if not os.path.isdir(OUT_DIR):
        os.makedirs(OUT_DIR, exist_ok=True)

    counts = {
        "input_rows": 0,
        "dropped_discontinued": 0,
        "dropped_empty_name": 0,
        "kept_before_dedup": 0,
        "duplicates_removed": 0,
        "output_rows": 0,
        "price_unparseable_or_empty": 0,
    }
    discontinued_values = {}

    seen = set()
    records = []

    with open(INPUT_CSV, "r", encoding="utf-8", newline="") as fh:
        reader = csv.DictReader(fh)
        for row in reader:
            counts["input_rows"] += 1

            raw_disc = clean(row.get("Is_discontinued"))
            discontinued_values[raw_disc] = discontinued_values.get(raw_disc, 0) + 1
            if is_discontinued(raw_disc):
                counts["dropped_discontinued"] += 1
                continue

            name = clean(row.get("name"))
            if not name:
                counts["dropped_empty_name"] += 1
                continue

            counts["kept_before_dedup"] += 1

            manufacturer = clean(row.get("manufacturer_name"))
            pack_size = clean(row.get("pack_size_label"))

            key = (norm_key(name), norm_key(manufacturer), norm_key(pack_size))
            if key in seen:
                counts["duplicates_removed"] += 1
                continue
            seen.add(key)

            price = parse_price(row.get("price"))
            if price is None:
                counts["price_unparseable_or_empty"] += 1

            description = clean(row.get("medicine_desc"))
            if len(description) > DESC_MAX:
                description = description[:DESC_MAX].rstrip()

            records.append({
                "source": "indian-medicine-dataset",
                "source_id": clean(row.get("id")),
                "name": name,
                "brand_manufacturer": manufacturer,
                "price_mrp_inr": price,
                "pack_size": pack_size,
                "salt_composition": clean(row.get("salt_composition")),
                "category": "pharmacy",
                "is_prescription": None,
                "description": description,
            })

    counts["output_rows"] = len(records)

    with open(OUT_JSON, "w", encoding="utf-8") as fh:
        json.dump(records, fh, ensure_ascii=False, indent=2)
        fh.write("\n")

    lines = [
        "Indian medicine dataset -> normalized catalogue staging",
        f"Input: {INPUT_CSV}",
        f"Output: {OUT_JSON}",
        "",
        f"Input rows:                       {counts['input_rows']}",
        f"Dropped (Is_discontinued TRUE):   {counts['dropped_discontinued']}",
        f"Dropped (empty name, not disc.):  {counts['dropped_empty_name']}",
        f"Kept before dedup:                {counts['kept_before_dedup']}",
        f"Duplicates removed:               {counts['duplicates_removed']}",
        f"Output rows:                      {counts['output_rows']}",
        "",
        f"Output rows with null price:      {counts['price_unparseable_or_empty']}",
        "",
        "Distinct Is_discontinued values seen (count):",
    ]
    for val, cnt in sorted(discontinued_values.items(), key=lambda kv: -kv[1]):
        lines.append(f"  {val!r}: {cnt}")
    lines.append("")
    lines.append("Dedup key: normalized name + normalized manufacturer + normalized pack_size_label (first kept).")
    lines.append("Description truncated to 300 chars. is_prescription set to null.")

    with open(OUT_SUMMARY, "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")

    print("\n".join(lines))


if __name__ == "__main__":
    main()
