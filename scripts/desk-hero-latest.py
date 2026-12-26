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
        "cred-newtap-rbi-full-ownership-december-2026",
        dhb.cred_newtap_rbi_full_ownership_december_2026,
    ),
    (
        "olectra-bmtc-electric-bus-order-december-2026",
        dhb.olectra_bmtc_electric_bus_order_december_2026,
    ),
    (
        "acme-thoothukudi-green-hydrogen-withdrawal-december-2026",
        dhb.acme_thoothukudi_green_hydrogen_withdrawal_december_2026,
    ),
    (
        "strides-sandoz-africa-portfolio-december-2026",
        dhb.strides_sandoz_africa_portfolio_december_2026,
    ),
]

for slug, fn in PAIRS:
    dhb.save(slug, fn)