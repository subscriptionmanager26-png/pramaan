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
        "maharashtra-delivery-bike-taxi-rules-december-2026",
        dhb.maharashtra_delivery_bike_taxi_rules_december_2026,
    ),
    (
        "sebi-clearing-corporation-investments-december-2026",
        dhb.sebi_clearing_corporation_investments_december_2026,
    ),
    (
        "bsnl-tarun-chhabra-cmd-december-2026",
        dhb.bsnl_tarun_chhabra_cmd_december_2026,
    ),
    (
        "cbi-laxmipathi-balaji-sugar-fraud-december-2026",
        dhb.cbi_laxmipathi_balaji_sugar_fraud_december_2026,
    ),
    (
        "swara-baby-q2-hygiene-revenue-december-2026",
        dhb.swara_baby_q2_hygiene_revenue_december_2026,
    ),
]

for slug, fn in PAIRS:
    dhb.save(slug, fn)