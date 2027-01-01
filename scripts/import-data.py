"""Rebuild the bundled JSON from the original CSV using Python's standard library."""
import csv
import json
from pathlib import Path
root = Path(__file__).resolve().parents[1]
with (root / "data/companies.csv").open(newline="", encoding="utf-8-sig") as f:
    records = list(csv.DictReader(f))
required = {"company_number", "name", "old_name", "state", "incorporated", "status", "paid_up_capital_inr"}
assert records and set(records[0]) == required, "Unexpected CSV schema"
assert len(records) == 600, "Expected 600 assessment companies"
assert len({r["company_number"] for r in records}) == len(records), "Duplicate CIN"
for r in records:
    assert all(r[k] for k in required - {"old_name"}), "Missing required field"
    r["paid_up_capital_inr"] = int(r["paid_up_capital_inr"])
(root / "src/companies.json").write_text(json.dumps(records, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"Imported {len(records)} records")
