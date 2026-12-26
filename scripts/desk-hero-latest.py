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
        "wework-india-amgen-managed-office-december-2026",
        dhb.wework_india_amgen_managed_office_december_2026,
    ),
    (
        "karur-vysya-mobile-banking-cyber-pause-december-2026",
        dhb.karur_vysya_mobile_banking_cyber_pause_december_2026,
    ),
]

for slug, fn in PAIRS:
    dhb.save(slug, fn)