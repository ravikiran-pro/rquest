# Catalogue import: medicines and HSN/SAC codes

Scripts that turn the open datasets into SQL for the `catalog` schema.
Nothing here writes to a database. The generated SQL is wrapped in
`BEGIN ... ROLLBACK` (dry run) or `BEGIN ... COMMIT` (real run).

## Inputs (not in git)

| Dataset | Source | Put it at |
|---|---|---|
| Indian medicines CSV | `junioralive/indian-medicine-dataset`, file `DATA/updated_indian_medicine_data.csv` | `data/updated_indian_medicine_data.csv` (or set `MEDICINE_CSV`) |
| GST HSN/SAC master | `mhdstk/gst-master-data`, folder `data/` | `GST_DATA_DIR` (default `data/`) |

## Steps

Run from `scripts/catalog-import/`. Output goes to `CATALOG_OUT` (default `out/`).

```bash
export CATALOG_OUT=out
export MEDICINE_CSV=data/updated_indian_medicine_data.csv
export GST_DATA_DIR=data

# 1. Build the staged files
python3 -I build_hsn_lookup.py
python3 -I build_medicine_catalog.py

# 2. Generate SQL (no database access)
python3 -I gen_medicine_import.py
python3 -I gen_hsn_import.py
```

Dry runs (roll back, nothing is saved):

```bash
psql "$DATABASE_URL" -f out/import/medicine_dry_run.sql
psql "$DATABASE_URL" -f out/import/hsn_dry_run.sql
```

`DATABASE_URL` is the external connection string for the Render database.

Real runs: only after the dry runs look right and the decisions are confirmed.

```bash
psql "$DATABASE_URL" -f out/import/medicine_real_run.sql
psql "$DATABASE_URL" -f out/import/hsn_real_run.sql
```

## Defaults used

- Medicines: license MIT, category `ondc:RET19`, status `incomplete`, prices as MRP as of 2026-12-04.
- Medicines: no HSN code, description not stored, 4 zero-price records excluded (245,860 items).
- HSN/SAC: new codes inserted; shared codes added under source `gst-master-data`; 5- and 7-digit codes skipped.

## Notes

- The SQL has not yet run against the production schema. The dry run is the check.
- The medicine SQL uses absolute `\i` paths to the batch files it generates. Run it from the machine where it was generated.
- `review_prices_over_10000.csv` lists 814 prices to double-check before the real run.
