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
    ("bom-cybersecurity-incident-december-2026", dhb.bom_cybersecurity_incident_december_2026),
    ("india-ipo-listing-premium-december-2026", dhb.india_ipo_listing_premium_december_2026),
    ("sbi-infrastructure-bonds-aaa-december-2026", dhb.sbi_infrastructure_bonds_aaa_december_2026),
]

for slug, fn in PAIRS:
    dhb.save(slug, fn)