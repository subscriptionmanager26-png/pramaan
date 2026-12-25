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
        "vertis-infrastructure-invIT-public-ipo-december-2026",
        dhb.vertis_infrastructure_invIT_public_ipo_december_2026,
    ),
    (
        "utkarsh-microfinance-arc-portfolio-sale-december-2026",
        dhb.utkarsh_microfinance_arc_portfolio_sale_december_2026,
    ),
    (
        "vodafone-idea-linkedin-takedown-order-december-2026",
        dhb.vodafone_idea_linkedin_takedown_order_december_2026,
    ),
]

for slug, fn in PAIRS:
    dhb.save(slug, fn)