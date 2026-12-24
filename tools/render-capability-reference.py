#!/usr/bin/env python3
"""Generate catalogue-backed capability documentation. Does not invent contracts."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOGUE = json.loads((ROOT / "docs/release/capability-ecosystem/catalogue.json").read_text())


def schema_fields(schema: dict | None) -> str:
    if not schema:
        return "—"
    props = schema.get("properties") or {}
    required = set(schema.get("required") or [])
    if not props:
        return "(no fields)"
    parts = []
    for name, spec in props.items():
        kind = spec.get("type", "value")
        if kind == "array":
            item = (spec.get("items") or {}).get("type", "value")
            kind = f"{item}[]"
        mark = "" if name in required else "?"
        parts.append(f"`{name}{mark}`:{kind}")
    return ", ".join(parts)


def operation_table(capabilities: list[dict]) -> str:
    lines = [
        "| Operation | Risk | Required inputs | Outputs | Effects | Replay |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for cap in capabilities:
        lines.append(
            "| `{name}` | {risk} | {inputs} | {outputs} | {effects} | {replay} |".format(
                name=cap["name"],
                risk=cap["risk"],
                inputs=schema_fields(cap.get("inputJsonSchema")),
                outputs=schema_fields(cap.get("outputJsonSchema")),
                effects=cap.get("effects", "—"),
                replay=cap.get("replaySafety", "—"),
            )
        )
    return "\n".join(lines)


def render_reference() -> str:
    packages = CATALOGUE["packages"]
    total = CATALOGUE["totalCapabilities"]
    dynamic = CATALOGUE["dynamicAdapters"]
    chunks = [
        "---",
        "title: Capability operation reference",
        "description: Catalogue-backed reference for Veil v1.2 capability operations.",
        "---",
        "# Capability operation reference",
        "",
        "This reference is generated from `docs/release/capability-ecosystem/catalogue.json`.",
        f"The published v1.2 ecosystem contains **{len(packages)} capability packages**, "
        f"**{total} static operations** and **{dynamic} dynamic MCP adapter**.",
        "",
        "Catalogue metadata describes contracts. It does not register or authorize a capability.",
        "Install the package, configure the host provider, register the module with `OperatorRuntime`,",
        "and supply an authorizer before write or destructive operations.",
        "",
        "Optional fields are marked with `?`. Input and output names come from the package catalogue.",
        "See each package guide for configuration, provider requirements and limitations.",
        "",
        "Regenerate with `python3 tools/render-capability-reference.py`.",
        "Validate with `python3 tools/verify-capability-docs.py`.",
        "",
    ]
    for package in packages:
        short = package["package"].split("/")[-1]
        chunks.append(f"## {package['package']}")
        chunks.append("")
        chunks.append(
            f"Package guide: [{short}](../packages/{short}.html) · "
            f"npm: [{package['package']}](https://www.npmjs.com/package/{package['package']}/v/{package['version']})"
        )
        chunks.append("")
        qualification = package.get("qualification") or {}
        if qualification:
            chunks.append(
                "Qualification: "
                + "; ".join(f"{key}={value}" for key, value in qualification.items())
            )
            chunks.append("")
        if package.get("dynamicAdapter"):
            chunks.append(
                "This package is a **dynamic adapter**. It publishes no static operations. "
                "The host fixes one MCP tool, capability name, version, risk and schemas "
                "before registration. Plan input cannot select another tool. "
                "See the [MCP package guide](../packages/capabilities-mcp.html)."
            )
            chunks.append("")
            continue
        chunks.append(operation_table(package["capabilities"]))
        chunks.append("")
        for cap in package["capabilities"]:
            chunks.append(f"### `{cap['name']}`")
            chunks.append("")
            chunks.append(cap.get("description") or "")
            chunks.append("")
            chunks.append(f"- Version: `{cap.get('version', package['version'])}`")
            chunks.append(f"- Risk: `{cap['risk']}`")
            chunks.append(f"- Inputs: {schema_fields(cap.get('inputJsonSchema'))}")
            chunks.append(f"- Outputs: {schema_fields(cap.get('outputJsonSchema'))}")
            chunks.append(f"- Effects: {cap.get('effects', '—')}")
            chunks.append(f"- Replay safety: {cap.get('replaySafety', '—')}")
            chunks.append("")
    return "\n".join(chunks).rstrip() + "\n"


def main() -> None:
    output = ROOT / "docs/reference/capability-operations.md"
    output.write_text(render_reference())
    print(
        f"Wrote {output.relative_to(ROOT)}: "
        f"{CATALOGUE['totalCapabilities']} static operations, "
        f"{CATALOGUE['dynamicAdapters']} dynamic adapter"
    )


if __name__ == "__main__":
    main()
