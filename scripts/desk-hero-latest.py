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
        "physicswallah-smartschool-acquisition-december-2026",
        dhb.physicswallah_smartschool_acquisition_december_2026,
    ),
    (
        "laurus-labs-asm-stage-one-december-2026",
        dhb.laurus_labs_asm_stage_one_december_2026,
    ),
    (
        "carlsberg-india-shares-debut-december-2026",
        dhb.carlsberg_india_shares_debut_december_2026,
    ),
]

for slug, fn in PAIRS:
    dhb.save(slug, fn)