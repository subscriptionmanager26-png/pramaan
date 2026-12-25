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
        "india-renewable-reliability-investment-2027-december-2026",
        dhb.india_renewable_reliability_investment_2027_december_2026,
    ),
    (
        "hdfc-bank-board-anshula-kant-december-2026",
        dhb.hdfc_bank_board_anshula_kant_december_2026,
    ),
    (
        "tata-power-mundra-section-eleven-extension-december-2026",
        dhb.tata_power_mundra_section_eleven_extension_december_2026,
    ),
]

for slug, fn in PAIRS:
    dhb.save(slug, fn)