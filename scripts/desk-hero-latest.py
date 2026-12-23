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
    ("punjab-sind-bank-cyber-attempt-december-2026", dhb.punjab_sind_bank_cyber_attempt_december_2026),
    ("oravel-ipo-loan-prepayment-december-2026", dhb.oravel_ipo_loan_prepayment_december_2026),
    ("tata-capital-dollar-bond-2027-december-2026", dhb.tata_capital_dollar_bond_2027_december_2026),
    ("svatantra-microfin-debut-december-2026", dhb.svatantra_microfin_debut_december_2026),
    ("craftsman-sunbeam-asset-sale-december-2026", dhb.craftsman_sunbeam_asset_sale_december_2026),
]

for slug, fn in PAIRS:
    dhb.save(slug, fn)