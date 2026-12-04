import os
import json
import re
from collections import Counter

DATA = os.environ.get("GST_DATA_DIR", "data")
SCRATCH = os.environ.get("CATALOG_OUT", "out")
OUT_JSON = f"{SCRATCH}/hsn_sac_lookup.json"
SOURCE = "gst-master-data"
TYPE_MAP = {"goods": "goods", "services": "service"}

with open(f"{DATA}/master_hsn_sac.json", encoding="utf-8") as f:
    raw = json.load(f)


def norm_code(code):
    # Only trim outer whitespace. Internal spaces ("2307 00") and short
    # codes are kept as published, because removing them collides with
    # different, existing codes (e.g. "230700" is a separate entry).
    return code.strip()


def norm_desc(desc):
    desc = desc.replace("_x000D_", " ")  # Excel carriage-return artifact
    return re.sub(r"\s+", " ", desc).strip()


out = []
for rec in raw:
    out.append({
        "code": norm_code(rec["code"]),
        "description": norm_desc(rec["desc"]),
        "type": TYPE_MAP[rec["type"]],
        "source": SOURCE,
    })

codes = [r["code"] for r in out]
dups = [c for c, n in Counter(codes).items() if n > 1]
assert not dups, dups
assert all(r["type"] in ("goods", "service") for r in out)

with open(OUT_JSON, "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=2)
    f.write("\n")

print("input records:", len(raw))
print("output records:", len(out))
print("goods:", sum(r["type"] == "goods" for r in out))
print("service:", sum(r["type"] == "service" for r in out))
print("unique codes:", len(set(codes)))
print("descriptions changed by whitespace/artifact cleanup:",
      sum(1 for r in raw if norm_desc(r["desc"]) != r["desc"]))
print("odd-length or spaced codes kept:",
      [r["code"] for r in out if len(r["code"]) in (5, 7) or " " in r["code"]])
