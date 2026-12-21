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
    ("india-exchange-delisting-five-years-december-2026", dhb.india_exchange_delisting_five_years_december_2026),
    ("india-us-aerospace-section-232-december-2026", dhb.india_us_aerospace_section_232_december_2026),
    ("india-us-textile-tariff-certainty-december-2026", dhb.india_us_textile_tariff_certainty_december_2026),
    ("gqg-adani-enterprises-block-sale-december-2026", dhb.gqg_adani_enterprises_block_sale_december_2026),
]

for slug, fn in PAIRS:
    dhb.save(slug, fn)