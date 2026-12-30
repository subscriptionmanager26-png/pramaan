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
        "jio-allianz-general-insurance-irdai-december-2026",
        dhb.jio_allianz_general_insurance_irdai_december_2026,
    ),
    (
        "bse-fno-additional-margin-january-2027-december-2026",
        dhb.bse_fno_additional_margin_january_2027_december_2026,
    ),
    (
        "premier-explosives-iaf-decoy-flares-december-2026",
        dhb.premier_explosives_iaf_decoy_flares_december_2026,
    ),
    (
        "medical-tourism-health-ministry-panel-december-2026",
        dhb.medical_tourism_health_ministry_panel_december_2026,
    ),
]

for slug, fn in PAIRS:
    dhb.save(slug, fn)