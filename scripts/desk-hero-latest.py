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
    ("meta-whatsapp-ai-meity-summons-december-2026", dhb.meta_whatsapp_ai_meity_summons_december_2026),
    ("mercedes-eu-fta-import-price-cuts-december-2026", dhb.mercedes_eu_fta_import_price_cuts_december_2026),
    ("zydus-fyb206-health-canada-december-2026", dhb.zydus_fyb206_health_canada_december_2026),
    ("hal-tejas-mk1a-concession-induction-december-2026", dhb.hal_tejas_mk1a_concession_induction_december_2026),
    ("indigo-adani-venture-denial-december-2026", dhb.indigo_adani_venture_denial_december_2026),
]

for slug, fn in PAIRS:
    dhb.save(slug, fn)