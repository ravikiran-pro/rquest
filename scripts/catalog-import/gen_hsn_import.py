#!/usr/bin/env python3
"""Generate psql-ready SQL to load HSN/SAC codes from gst-master-data.

Defaults applied:
  - new codes (not already in catalog.hsn_codes) are inserted into catalog.hsn_codes
  - shared codes are NOT changed in hsn_codes; their gst-master-data text goes to
    catalog.hsn_source_descriptions under source 'gst-master-data' (existing rows untouched)
  - codes of odd length (5 or 7 digits) are skipped; 2-, 4-, 6- and 8-digit codes are kept
  - level = length; chapter = first 2 digits; parent = code minus its last 2 digits
  - goods -> type HSN, services -> type SAC

Outputs (in OUT_DIR):
  hsn_dry_run.sql   BEGIN ... ROLLBACK
  hsn_real_run.sql  BEGIN ... COMMIT (do not run without approval)

Run with:  python3 -I gen_hsn_import.py
"""
import hashlib
import json
import os

SCRATCH = os.environ.get("CATALOG_OUT", "out")
INPUT = os.path.join(SCRATCH, "hsn_sac_lookup.json")
OUT_DIR = os.path.join(SCRATCH, "import")
SOURCE = "gst-master-data"
AS_OF = "2026-12-04"


def dq(text):
    tag = "rq"
    i = 0
    while f"${tag}$" in text:
        i += 1
        tag = f"rq{i}"
    return f"${tag}${text}${tag}$"


BODY = """
WITH r AS (
  SELECT * FROM jsonb_to_recordset({json}::jsonb) AS x(code text, description text, type text)
),
prepared AS (
  SELECT
    r.code,
    CASE WHEN r.type = 'service' THEN 'SAC' ELSE 'HSN' END AS type,
    length(r.code) AS level,
    left(r.code, 2) AS chapter,
    CASE WHEN length(r.code) > 2 THEN left(r.code, length(r.code) - 2) END AS parent_code,
    r.description
  FROM r
  WHERE length(r.code) IN (2, 4, 6, 8)
)
INSERT INTO catalog.hsn_codes (
  code, type, level, chapter, parent_code, description, description_raw, description_basis,
  content_hash, is_active, first_run_id, last_changed_run_id, created_at, updated_at)
SELECT p.code, p.type, p.level, p.chapter, p.parent_code, p.description, p.description,
  'source', encode(sha256(convert_to(p.description, 'UTF8')), 'hex'),
  true, :run_id, :run_id, now(), now()
FROM prepared p
WHERE NOT EXISTS (SELECT 1 FROM catalog.hsn_codes h WHERE h.code = p.code)
ON CONFLICT (code) DO NOTHING;

WITH r AS (
  SELECT * FROM jsonb_to_recordset({json}::jsonb) AS x(code text, description text, type text)
)
INSERT INTO catalog.hsn_source_descriptions (
  code, source, description, content_hash, is_active, first_run_id, last_changed_run_id, created_at, updated_at)
SELECT r.code, '{source}', r.description,
  encode(sha256(convert_to(r.description, 'UTF8')), 'hex'),
  true, :run_id, :run_id, now(), now()
FROM r
WHERE length(r.code) IN (2, 4, 6, 8)
  AND EXISTS (SELECT 1 FROM catalog.hsn_codes h WHERE h.code = r.code)
ON CONFLICT (code, source) DO NOTHING;
"""


def main():
    with open(INPUT, encoding="utf-8") as f:
        records = json.load(f)
    payload = json.dumps(
        [{"code": r["code"], "description": r["description"], "type": r["type"]} for r in records],
        ensure_ascii=False,
    )
    digest = hashlib.sha256(open(INPUT, "rb").read()).hexdigest()
    header = f"""\\set ON_ERROR_STOP on
BEGIN;
INSERT INTO catalog.import_runs (source, source_version, input_sha256, status, stats, started_at)
VALUES ('{SOURCE}', '{AS_OF}', '{digest}', 'running', '{{}}'::jsonb, now())
RETURNING id AS run_id \\gset
"""
    verify = """
SELECT count(*) AS hsn_codes_total FROM catalog.hsn_codes;
SELECT count(*) AS gst_master_descriptions FROM catalog.hsn_source_descriptions WHERE source = 'gst-master-data';
"""
    body = BODY.format(json=dq(payload), source=SOURCE)
    for name, tail in (("hsn_dry_run.sql", "\nROLLBACK;\n"), ("hsn_real_run.sql", "\nCOMMIT;\n")):
        with open(os.path.join(OUT_DIR, name), "w", encoding="utf-8") as f:
            f.write(header + body + verify + tail)
    print(f"staged records: {len(records)}")
    print(f"dry run:  {os.path.join(OUT_DIR, 'hsn_dry_run.sql')}")
    print(f"real run: {os.path.join(OUT_DIR, 'hsn_real_run.sql')}")


if __name__ == "__main__":
    main()
