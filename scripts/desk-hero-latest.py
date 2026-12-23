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
    ("india-gilts-oil-retreat-december-2026", dhb.india_gilts_oil_retreat_december_2026),
    ("ongc-northeast-hydrocarbon-discoveries-december-2026", dhb.ongc_northeast_hydrocarbon_discoveries_december_2026),
    ("bls-international-warrant-fundraise-december-2026", dhb.bls_international_warrant_fundraise_december_2026),
    ("ge-shipping-tanker-expansion-december-2026", dhb.ge_shipping_tanker_expansion_december_2026),
    ("india-electric-bus-fy27-share-december-2026", dhb.india_electric_bus_fy27_share_december_2026),
]

for slug, fn in PAIRS:
    dhb.save(slug, fn)