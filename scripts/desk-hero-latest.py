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
    ("dr-reddys-abatacept-paal-december-2026", dhb.dr_reddys_abatacept_paal_december_2026),
    ("sebi-fpi-disclosure-withdrawal-december-2026", dhb.sebi_fpi_disclosure_withdrawal_december_2026),
    ("jsw-singur-ev-hub-december-2026", dhb.jsw_singur_ev_hub_december_2026),
    ("adani-green-pumped-storage-clearances-december-2026", dhb.adani_green_pumped_storage_clearances_december_2026),
    ("fm-gold-loan-auction-restraint-december-2026", dhb.fm_gold_loan_auction_restraint_december_2026),
]

for slug, fn in PAIRS:
    dhb.save(slug, fn)