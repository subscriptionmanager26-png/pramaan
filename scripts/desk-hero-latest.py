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
        "pm-surya-ghar-loan-sanctions-december-2026",
        dhb.pm_surya_ghar_loan_sanctions_december_2026,
    ),
    (
        "mnre-almm-rooftop-claims-january-2027-december-2026",
        dhb.mnre_almm_rooftop_claims_january_2027_december_2026,
    ),
    (
        "waaree-solar-glass-jv-december-2026",
        dhb.waaree_solar_glass_jv_december_2026,
    ),
]

for slug, fn in PAIRS:
    dhb.save(slug, fn)