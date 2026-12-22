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
    ("aditya-birla-sprng-energy-close-december-2026", dhb.aditya_birla_sprng_energy_close_december_2026),
    ("lt-mhi-power-jvs-full-ownership-december-2026", dhb.lt_mhi_power_jvs_full_ownership_december_2026),
    ("bel-shakti-navy-ew-systems-december-2026", dhb.bel_shakti_navy_ew_systems_december_2026),
    ("crystal-crop-fmc-india-close-december-2026", dhb.crystal_crop_fmc_india_close_december_2026),
    ("india-banking-liquidity-record-deficit-december-2026", dhb.india_banking_liquidity_record_deficit_december_2026),
]

for slug, fn in PAIRS:
    dhb.save(slug, fn)