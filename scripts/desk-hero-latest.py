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
    ("rbi-gsec-secondary-rules-december-2026", dhb.rbi_gsec_secondary_rules_december_2026),
    ("welspun-group-cyber-incident-december-2026", dhb.welspun_group_cyber_incident_december_2026),
    ("jubilant-ingrevia-contract-amendment-december-2026", dhb.jubilant_ingrevia_contract_amendment_december_2026),
    ("sbi-infrastructure-bond-return-december-2026", dhb.sbi_infrastructure_bond_return_december_2026),
    ("ac-dealer-pushback-january-hikes-december-2026", dhb.ac_dealer_pushback_january_hikes_december_2026),
]

for slug, fn in PAIRS:
    dhb.save(slug, fn)