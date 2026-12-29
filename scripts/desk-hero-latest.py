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
    (
        "info-edge-jeevansathi-cyber-disclosure-december-2026",
        dhb.info_edge_jeevansathi_cyber_disclosure_december_2026,
    ),
    (
        "iifl-finance-cash-receipt-penalty-stay-december-2026",
        dhb.iifl_finance_cash_receipt_penalty_stay_december_2026,
    ),
]

for slug, fn in PAIRS:
    dhb.save(slug, fn)