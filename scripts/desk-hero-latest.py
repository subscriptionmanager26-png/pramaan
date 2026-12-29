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
        "india-november-credit-card-issuance-december-2026",
        dhb.india_november_credit_card_issuance_december_2026,
    ),
    (
        "indigo-fare-capacity-strength-december-2026",
        dhb.indigo_fare_capacity_strength_december_2026,
    ),
]

for slug, fn in PAIRS:
    dhb.save(slug, fn)