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
        "sebi-algo-tip-network-impound-december-2026",
        dhb.sebi_algo_tip_network_impound_december_2026,
    ),
    (
        "scripbox-wealth-ipo-confidential-december-2026",
        dhb.scripbox_wealth_ipo_confidential_december_2026,
    ),
    (
        "tamilnad-mercantile-mab-tax-relief-december-2026",
        dhb.tamilnad_mercantile_mab_tax_relief_december_2026,
    ),
]

for slug, fn in PAIRS:
    dhb.save(slug, fn)