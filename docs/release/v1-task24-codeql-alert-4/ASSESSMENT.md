# CodeQL alert #4: clear-text storage in release reconciliation

Assessment date: 2026-12-03. Classification: **B — false positive**.
GitHub CodeQL alert [#4](https://github.com/veil-runtime/veil/security/code-scanning/4)
was dismissed as a false positive on 2026-12-03 at 06:37:35 UTC. The dismissal
references this assessment and identifies the public commit ID and fixed output.

## Reported source and sink

CodeQL `py/clear-text-storage-sensitive-data` reports the write at
`docs/release/v1-task18-release-candidate/reconcile.py:105`. Its alert message
links the purported sensitive source to line 12, the literal
`trusted_base = "87725a73bf2f1c7b575dd812b44c9e2410f7a415"`. That value is
the public Git commit ID used to bind the historical reconciliation to its
reviewed base. The script also places it in `candidate["trustedBaseSha"]`.
`json.dumps(candidate, indent=2, ensure_ascii=False)` serializes that field
into `rendered`, and `output.write_text(rendered)` stores it. The commit ID is
also already recorded in the committed release review and provenance files.
It is not a credential, token, private key, password, or confidential runtime
value. No other source is identified as sensitive by this alert.

## Complete candidate data flow

`build()` first requires `git rev-parse HEAD` to equal the literal commit ID.
It checks that the two protected governance JSON files match that HEAD and
that `package.json` has version `1.0.0`. It reads the approval manifest at
`tools/quality-governance-approvals.json` and selects the `core-v1-hardening`
context and its seven approvals. The governance baseline is checked with Git;
its contents are not read into the candidate. The manifest is committed
governance metadata, not a secret store. The approved context has 140 entries.

The candidate contains:

| Field | Value source |
| --- | --- |
| `status`, `packageVersion`, `executionAuthorityChanged`, `authorityEvidence`, `requiredDecision`, `protectedRecordsModified`, `historicalEvidencePreserved` | Fixed literals in the script. |
| `trustedBaseSha` | Public Git commit ID literal at line 12. |
| `approvedContext.name`, `.scope`, `.files` | Context name, scope, and path/SHA-256 pairs from the committed approval manifest. |
| `approvedContext.memberCount`, `.digest` | Count and SHA-256 of the canonical approved path/hash list. |
| `proposedContext.name`, `.scope`, `.files` | Same context name and scope; approved paths paired with SHA-256 hashes of the current files at those paths. |
| `proposedContext.memberCount`, `.digest` | Count and SHA-256 of the canonical proposed path/hash list. |
| `changedContextMembers` | Paths and old/new SHA-256 hashes for the three expected changed files: `README.md`, `package-lock.json`, and `package.json`. |
| `unchangedContextMembers` | Proposed count minus changed count. |
| `approvalsRequiringRenewal` | Each of seven approvals' path, anchor, kind, and approved file SHA-256, plus a fixed pending decision. |

The 140 source files are read as bytes only to compute SHA-256. Their contents
are never appended to the candidate. The script does not read environment
variables, runtime state, credential files, or private keys. The manifest also
contains reviewer names, identities, dates, and rationales; the script does
not copy those fields. Manifest paths and approval bindings are public release
governance metadata. A file's bytes could be confidential if the working tree
were already compromised, but the candidate would still contain only its path
and SHA-256, not its contents. A path or binding could itself disclose a name
if sensitive metadata were inserted into the protected manifest; inspection of
the committed Core context and seven bindings found repository paths and hash
identifiers, with no credential or private value.

## Storage boundary

The output is fixed to `candidate-context.json` beside the script. CLI input
only accepts `--write`; there is no destination argument. Without `--write`,
the script reads that file and asserts byte-for-byte equality with the
rendered candidate. With `--write`, it writes the same JSON. The output is
committed as public release evidence, with Git mode `100644` and local mode
`0644`; world readability is intentional for this non-sensitive record. The
script uses the process umask for any newly created file and does not set a
more permissive mode itself. A local actor who can replace the output with a
symlink or alter the protected working tree already has workspace write
access; the script offers no attacker-controlled output-path parameter.

The verifier is historical: its trusted-base assertion fails on the current
post-renewal PR head. In a disposable checkout at the required base with the
recorded candidate's three changed files, the read-only verification passed.
The `--write` run produced a file byte-identical to the committed evidence.
No reconciliation code, approval manifest, historical evidence, or package
artifact was changed for this assessment.

## Conclusion

The reported source is a public commit ID, so clear-text storage of that value
is required for transparent release provenance and does not expose a secret.
No encryption, rule suppression, or change to the historical evidence is
warranted. The dismissal comment states: "False positive: trusted_base is public
Git commit 87725a7, copied to trustedBaseSha and written to fixed
candidate-context.json. Output contains public governance paths/hashes, no
secrets or source bytes. See
docs/release/v1-task24-codeql-alert-4/ASSESSMENT.md." PR #119 still requires
its normal review and governance gates before merge.
