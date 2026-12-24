#!/usr/bin/env python3
"""Fail if catalogue operations are missing from generated developer docs."""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOGUE = json.loads((ROOT / "docs/release/capability-ecosystem/catalogue.json").read_text())
REFERENCE = (ROOT / "docs/reference/capability-operations.md").read_text()
failures: list[str] = []

if CATALOGUE.get("totalCapabilities") != 115:
    failures.append(f"catalogue totalCapabilities is {CATALOGUE.get('totalCapabilities')}, expected 115")
if CATALOGUE.get("dynamicAdapters") != 1:
    failures.append(f"catalogue dynamicAdapters is {CATALOGUE.get('dynamicAdapters')}, expected 1")
if len(CATALOGUE.get("packages") or []) != 19:
    failures.append(f"catalogue packages is {len(CATALOGUE.get('packages') or [])}, expected 19")

seen = []
for package in CATALOGUE["packages"]:
    short = package["package"].split("/")[-1]
    readme = ROOT / "packages" / short / "README.md"
    guide = ROOT / "docs" / "packages" / f"{short}.md"
    if not readme.exists():
        failures.append(f"missing README {readme.relative_to(ROOT)}")
        continue
    if not guide.exists():
        failures.append(f"missing package guide {guide.relative_to(ROOT)}")
    readme_text = readme.read_text()
    guide_text = guide.read_text() if guide.exists() else ""
    if package["package"] not in readme_text:
        failures.append(f"{readme.relative_to(ROOT)}: missing package name")
    if f"npm install @veil-runtime/core@1.2.0 {package['package']}@0.1.0" not in readme_text:
        failures.append(f"{readme.relative_to(ROOT)}: missing combined npm install command")
    if package.get("dynamicAdapter"):
        if "dynamic adapter" not in readme_text.lower() and "dynamic adapter" not in REFERENCE.lower():
            failures.append("MCP dynamic adapter is not documented")
        if "createMcpModule" not in readme_text:
            failures.append(f"{readme.relative_to(ROOT)}: missing createMcpModule")
        continue
    for cap in package["capabilities"]:
        seen.append(cap["name"])
        for label, text in (
            ("reference", REFERENCE),
            ("README", readme_text),
            ("guide", guide_text),
        ):
            if cap["name"] not in text:
                failures.append(f"{cap['name']} missing from {label} for {short}")

if len(seen) != 115:
    failures.append(f"documented static operations counted {len(seen)}, expected 115")
if len(set(seen)) != len(seen):
    failures.append("duplicate capability names in catalogue")

runtime = [
    "runtime-adapter",
    "runtime-approvals",
    "runtime-evidence",
    "runtime-isolation",
    "runtime-policy",
    "runtime-postgres",
    "runtime-service",
    "runtime-signing",
]
for name in runtime:
    readme = ROOT / "packages" / name / "README.md"
    guide = ROOT / "docs" / "packages" / f"{name}.md"
    if not readme.exists():
        failures.append(f"missing {readme.relative_to(ROOT)}")
        continue
    text = readme.read_text()
    if f"npm install" not in text:
        failures.append(f"{readme.relative_to(ROOT)}: missing npm install")
    if not guide.exists():
        failures.append(f"missing package guide {guide.relative_to(ROOT)}")

if failures:
    print("\n".join(failures))
    sys.exit(1)
print("PASS: 19 capability packages, 115 static operations, 1 dynamic MCP adapter and 8 runtime packages are documented.")
