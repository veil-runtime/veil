"""Generate or verify the unsigned v1.0.0 Core context reconciliation."""

import argparse
import hashlib
import json
import pathlib
import subprocess

root = pathlib.Path(__file__).resolve().parents[3]
directory = pathlib.Path(__file__).resolve().parent
output = directory / "candidate-context.json"
trusted_base = "87725a73bf2f1c7b575dd812b44c9e2410f7a415"
expected_changed = {"README.md", "package-lock.json", "package.json"}


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":")).encode()


def build():
    assert subprocess.check_output(
        ["git", "rev-parse", "HEAD"], cwd=root, text=True
    ).strip() == trusted_base
    manifest_path = root / "tools/quality-governance-approvals.json"
    for protected in ("tools/quality-governance-approvals.json",
                      "tools/quality-governance-baseline.json"):
        assert subprocess.run(
            ["git", "diff", "--quiet", "HEAD", "--", protected], cwd=root
        ).returncode == 0, f"protected governance record changed: {protected}"
    assert json.loads((root / "package.json").read_text())["version"] == "1.0.0"
    manifest = json.loads(manifest_path.read_text())
    context = next(item for item in manifest["contexts"] if item["name"] == "core-v1-hardening")
    approvals = [item for item in manifest["approvals"] if item["context"] == context["name"]]
    assert len(context["files"]) == 140
    assert len(approvals) == 7

    approved = sorted(context["files"], key=lambda item: item["path"])
    proposed = []
    changed = []
    for item in approved:
        path = root / item["path"]
        candidate_hash = sha256(path.read_bytes())
        proposed.append({"path": item["path"], "sha256": candidate_hash})
        if candidate_hash != item["sha256"]:
            changed.append({
                "path": item["path"],
                "approvedSha256": item["sha256"],
                "candidateSha256": candidate_hash,
            })
    assert {item["path"] for item in changed} == expected_changed
    assert all(
        item["sha256"] == next(candidate["sha256"] for candidate in proposed if candidate["path"] == item["path"])
        for item in approved
        if item["path"].startswith(("src/", "test/"))
    )

    return {
        "status": "UNSIGNED_PENDING_MAINTAINER_REVIEW",
        "packageVersion": "1.0.0",
        "trustedBaseSha": trusted_base,
        "approvedContext": {
            "name": context["name"],
            "scope": context["scope"],
            "memberCount": len(approved),
            "digest": sha256(canonical(approved)),
            "files": approved,
        },
        "proposedContext": {
            "name": context["name"],
            "scope": context["scope"],
            "memberCount": len(proposed),
            "digest": sha256(canonical(proposed)),
            "files": proposed,
        },
        "changedContextMembers": changed,
        "unchangedContextMembers": len(proposed) - len(changed),
        "executionAuthorityChanged": False,
        "authorityEvidence": "All src/ and test/ members retain their approved SHA-256; all seven approved path/anchor/kind/file bindings remain unchanged.",
        "approvalsRequiringRenewal": [
            {
                "path": item["path"],
                "anchor": item["anchor"],
                "kind": item["kind"],
                "approvedFileSha256": item["fileSha256"],
                "decision": "pending-maintainer-review",
            }
            for item in approvals
        ],
        "requiredDecision": "Approve or reject the exact proposed 140-member context and renewal of its seven unchanged execution-site bindings. This record grants no approval.",
        "protectedRecordsModified": False,
        "historicalEvidencePreserved": True,
    }


parser = argparse.ArgumentParser()
parser.add_argument("--write", action="store_true")
args = parser.parse_args()
candidate = build()
rendered = json.dumps(candidate, indent=2, ensure_ascii=False) + "\n"
if args.write:
    output.write_text(rendered)
else:
    assert output.read_text() == rendered
print(json.dumps({
    "status": "PASS_UNSIGNED_RECONCILIATION",
    "approvedDigest": candidate["approvedContext"]["digest"],
    "proposedDigest": candidate["proposedContext"]["digest"],
    "changedContextMembers": len(candidate["changedContextMembers"]),
    "executionAuthorityChanged": False,
    "requiredDecision": "pending-maintainer-review",
}))
