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
        "india-aviation-new-carrier-rules-december-2026",
        dhb.india_aviation_new_carrier_rules_december_2026,
    ),
    (
        "vinati-ptbp-anti-dumping-december-2026",
        dhb.vinati_ptbp_anti_dumping_december_2026,
    ),
    (
        "jubilant-ingrevia-fifteen-year-supply-deal-december-2026",
        dhb.jubilant_ingrevia_fifteen_year_supply_deal_december_2026,
    ),
    (
        "dhl-saf-one-kakinada-offtake-december-2026",
        dhb.dhl_saf_one_kakinada_offtake_december_2026,
    ),
]

for slug, fn in PAIRS:
    dhb.save(slug, fn)