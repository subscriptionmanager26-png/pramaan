#!/usr/bin/env python3
"""Generate hero JPEGs for slugs added in the latest desk run only."""
import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location(
    "dhb",
    Path(__file__).resolve().parent / "desk-hero-batch.py",
)
dhb = importlib.util.module_from_spec(spec)
spec.loader.exec_module(dhb)

PAIRS = [
    ("odisha-investment-approvals-december-2026", dhb.odisha_investment_approvals_december_2026),
    ("lloyds-metals-panguna-copper-december-2026", dhb.lloyds_metals_panguna_copper_december_2026),
    ("idfc-chandigarh-embezzlement-chargesheet-december-2026", dhb.idfc_chandigarh_embezzlement_chargesheet_december_2026),
]

for slug, fn in PAIRS:
    dhb.save(slug, fn)