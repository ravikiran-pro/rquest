#!/usr/bin/env python3
"""Generate psql-ready SQL to load the staged medicine catalogue into catalog.*.

Defaults applied (from the user's "use defaults"):
  - license            MIT (junioralive/indian-medicine-dataset LICENSE)
  - taxonomy node      ondc:RET19 (Pharma)
  - hsn_code           NULL
  - description        not stored (no catalogue column or registry key)
  - composition        stored in attributes.composition
  - prescription flag  not stored (null in all rows)
  - exclusions         rows with missing or zero MRP (vaccines)
  - duplicates         kept as separate items
  - status             incomplete, quality_score 0
  - as_of              import date (2026-12-04)
  - batch size         5000

Outputs (in OUT_DIR):
  batches/batch_NNNN.sql      one INSERT block per chunk
  medicine_dry_run.sql        whole load wrapped in BEGIN ... ROLLBACK
  medicine_real_run.sql       whole load wrapped in BEGIN ... COMMIT (do not run without approval)
  review_prices_over_10000.csv  prices to double-check

Run with:  python3 -I gen_medicine_import.py
"""
import csv
import json
import os
import hashlib

SCRATCH = os.environ.get("CATALOG_OUT", "out")
INPUT = os.path.join(SCRATCH, "medicine_catalog.json")
OUT_DIR = os.path.join(SCRATCH, "import")
BATCH_DIR = os.path.join(OUT_DIR, "batches")
BATCH_SIZE = 5000
LICENSE = "MIT"
TAXONOMY_NODE = "ondc:RET19"
AS_OF = "2026-12-04"
SOURCE = "indian-medicine-dataset"

ITEM_SQL = """
WITH r AS (
  SELECT * FROM jsonb_to_recordset({json}::jsonb) AS x(
    source text, source_id text, name text, brand_manufacturer text,
    price_mrp_inr numeric, pack_size text, salt_composition text)
)
INSERT INTO catalog.items (
  id, gtin, kind, name, name_key, brand_key, net_quantity, unit, quantity_text,
  taxonomy_node_id, classification_basis, hsn_code, country_of_origin, manufacturer,
  image_url, attributes, dedupe_key, status, quality_score, primary_source,
  content_hash, is_active, first_run_id, last_changed_run_id, family_id, variant_values,
  created_at, updated_at)
SELECT
  'src:{source}:' || r.source_id, NULL, 'product',
  btrim(r.name), lower(regexp_replace(btrim(r.name), '\\s+', ' ', 'g')),
  NULL, NULL, NULL, r.pack_size,
  '{node}', 'source_category', NULL, NULL, btrim(r.brand_manufacturer),
  NULL,
  jsonb_strip_nulls(jsonb_build_object('composition', r.salt_composition, 'pack_size', r.pack_size)),
  NULL, 'incomplete', 0, '{source}',
  encode(sha256(convert_to(to_jsonb(r)::text, 'UTF8')), 'hex'),
  true, :run_id, :run_id, NULL, '{{}}'::jsonb, now(), now()
FROM r
ON CONFLICT (id) DO NOTHING;
"""

SOURCES_SQL = """
WITH r AS (
  SELECT * FROM jsonb_to_recordset({json}::jsonb) AS x(
    source text, source_id text, name text, brand_manufacturer text,
    price_mrp_inr numeric, pack_size text, salt_composition text)
)
INSERT INTO catalog.item_sources (
  source, source_id, item_id, license, source_url, source_modified_at, raw,
  content_hash, is_active, first_run_id, last_changed_run_id, created_at, updated_at)
SELECT '{source}', r.source_id, 'src:{source}:' || r.source_id, '{license}', NULL, NULL,
  to_jsonb(r), encode(sha256(convert_to(to_jsonb(r)::text, 'UTF8')), 'hex'),
  true, :run_id, :run_id, now(), now()
FROM r
ON CONFLICT (source, source_id) DO NOTHING;
"""

PRICES_SQL = """
WITH r AS (
  SELECT * FROM jsonb_to_recordset({json}::jsonb) AS x(
    source text, source_id text, price_mrp_inr numeric, pack_size text)
)
INSERT INTO catalog.item_prices (
  item_id, price_kind, amount, currency, pack_basis, source, source_url, as_of,
  confidence, content_hash, is_active, first_run_id, last_changed_run_id, created_at, updated_at)
SELECT 'src:{source}:' || r.source_id, 'mrp', r.price_mrp_inr, 'INR', r.pack_size,
  '{source}', NULL, '{as_of}', 80,
  encode(sha256(convert_to(r.price_mrp_inr::text || r.pack_size, 'UTF8')), 'hex'),
  true, :run_id, :run_id, now(), now()
FROM r
WHERE r.price_mrp_inr > 0
ON CONFLICT (item_id, price_kind, source) DO NOTHING;
"""


def dq(text):
    """Dollar-quote text using a tag that does not occur in the payload."""
    tag = "rq"
    i = 0
    while f"${tag}$" in text:
        i += 1
        tag = f"rq{i}"
    return f"${tag}${text}${tag}$"


def main():
    os.makedirs(BATCH_DIR, exist_ok=True)
    with open(INPUT, encoding="utf-8") as f:
        records = json.load(f)

    # Apply exclusions: missing or zero MRP (vaccines and similar)
    kept, excluded = [], 0
    for r in records:
        price = r.get("price_mrp_inr")
        if price is None or price <= 0:
            excluded += 1
            continue
        kept.append({
            "source": SOURCE,
            "source_id": str(r["source_id"]),
            "name": r["name"],
            "brand_manufacturer": r.get("brand_manufacturer"),
            "price_mrp_inr": price,
            "pack_size": r.get("pack_size"),
            "salt_composition": r.get("salt_composition"),
        })

    batch_files = []
    for n, start in enumerate(range(0, len(kept), BATCH_SIZE), start=1):
        chunk = kept[start:start + BATCH_SIZE]
        payload = json.dumps(chunk, ensure_ascii=False)
        body = (
            ITEM_SQL.format(json=dq(payload), source=SOURCE, node=TAXONOMY_NODE)
            + SOURCES_SQL.format(json=dq(payload), source=SOURCE, license=LICENSE)
            + PRICES_SQL.format(json=dq(payload), source=SOURCE, as_of=AS_OF)
        )
        name = f"batch_{n:04d}.sql"
        with open(os.path.join(BATCH_DIR, name), "w", encoding="utf-8") as f:
            f.write(body)
        batch_files.append(name)

    header = f"""\\set ON_ERROR_STOP on
BEGIN;
INSERT INTO catalog.import_runs (source, source_version, input_sha256, status, stats, started_at)
VALUES ('{SOURCE}', '{AS_OF}', '{hashlib.sha256(open(INPUT, 'rb').read()).hexdigest()}',
        'running', '{{}}'::jsonb, now())
RETURNING id AS run_id \\gset
SELECT count(*) AS preexisting FROM catalog.items WHERE id LIKE 'src:{SOURCE}:%';
"""
    includes = "\n".join(f"\\i {os.path.join(BATCH_DIR, b)}" for b in batch_files)
    verify = f"""
SELECT count(*) AS items FROM catalog.items WHERE primary_source = '{SOURCE}';
SELECT count(*) AS item_sources FROM catalog.item_sources WHERE source = '{SOURCE}';
SELECT count(*) AS item_prices FROM catalog.item_prices WHERE source = '{SOURCE}';
"""
    with open(os.path.join(OUT_DIR, "medicine_dry_run.sql"), "w", encoding="utf-8") as f:
        f.write(header + includes + verify + "\nROLLBACK;\n")
    with open(os.path.join(OUT_DIR, "medicine_real_run.sql"), "w", encoding="utf-8") as f:
        f.write(header + includes + verify + "\nCOMMIT;\n")

    with open(os.path.join(OUT_DIR, "review_prices_over_10000.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["source_id", "name", "price_mrp_inr", "pack_size"])
        for r in kept:
            if r["price_mrp_inr"] >= 10000:
                w.writerow([r["source_id"], r["name"], r["price_mrp_inr"], r["pack_size"]])

    print(f"input records: {len(records)}")
    print(f"excluded (no/zero MRP): {excluded}")
    print(f"kept: {len(kept)}")
    print(f"batches: {len(batch_files)} in {BATCH_DIR}")
    print(f"dry run:  {os.path.join(OUT_DIR, 'medicine_dry_run.sql')}")
    print(f"real run: {os.path.join(OUT_DIR, 'medicine_real_run.sql')}")


if __name__ == "__main__":
    main()
