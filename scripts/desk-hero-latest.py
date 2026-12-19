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
    ("essar-greater-noida-logistics-hub-december-2026", dhb.essar_greater_noida_logistics_hub_december_2026),
    ("battery-smart-ipo-drhp-december-2026", dhb.battery_smart_ipo_drhp_december_2026),
    ("tamil-nadu-annan-seer-gold-tender-december-2026", dhb.tamil_nadu_annan_seer_gold_tender_december_2026),
    ("bpcl-tamil-nadu-vat-penalty-december-2026", dhb.bpcl_tamil_nadu_vat_penalty_december_2026),
    ("india-it-campus-hiring-ai-slowdown-december-2026", dhb.india_it_campus_hiring_ai_slowdown_december_2026),
]

for slug, fn in PAIRS:
    dhb.save(slug, fn)