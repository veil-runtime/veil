# Final integration and release-readiness report

Status: adopted integration candidate; **not published and not release-ready**.

## Immutable adoption

- WP-06/WP-07 merge: `f3e7ca95594b44b17850bbc56236d2bed524bd2e`.
- WP-08/WP-09 merge: `838460ca7f55256cee43d2ad4950c51ad2436983`.
- WP-10/WP-11 candidate: `97a2175379fd887bdf972275f1069734a6887f85`.
- WP-10/WP-11 hosted adoption merge: `28e779ecf80a259c05a8c7e946d739db2f632e82`.
- Hosted CI passed on build Node 24.x and filesystem-security jobs for Ubuntu,
  macOS and Windows. The candidate branch remains preserved.

## Completed gates

- Governance records renewed individually; stale predecessors retired; no
  execution authority expanded.
- `npm run check` passed on Node 24.18.1/Linux x64, including package-root,
  ESM/CommonJS, memory, SQLite reopen, repeat-pack and production audit.
- Governance quality check against the committed candidate reported no
  unapproved execution references.
- SDK observability example passed.
- Rendered documentation: 98 pages and 15,066 local links/assets/fragments.
- Candidate package metadata is `1.1.0`; dry-run artifact is 120 files with
  integrity `sha512-dImtNi4XKXhO60tGFqv7KGvEkD8GtSQQXjGYM0/YgRIqnw3uKudcVWhIZ9hZHrrQI+pLxgXfKEIeQoay8Ymj9w==`.
- Offline production audit reports zero vulnerabilities.

## Remaining blockers and responsibilities

- No registry publication or post-publication registry-byte verification has
  occurred. Those checks must follow publication and must be tied to the exact
  published tarball.
- Full native runtime qualification is claimed only for Linux x64 with Node
  24.18.1. macOS and Windows evidence is limited to filesystem-security CI.
- Target-platform load/resource measurements for lifecycle subscribers,
  long-running unsettled work and recovery remain operational follow-up.
- Historical Core v1 artifact SHA records disagree with current verifier
  references. They are historical discrepancies, not current package-integrity
  failures, and must not be rewritten without supporting evidence.
- Hosts remain responsible for credentials, authentication, redaction,
  cross-process durable-store ownership and manual handling of uncertain
  external effects.

## Publication prerequisites

1. Reconcile historical artifact provenance with evidence; do not overwrite
   historical records without evidence.
2. Obtain explicit publication authorization.
3. Publish the exact `1.1.0` artifact, capture registry bytes and integrity,
   then repeat installed ESM/CommonJS, SQLite and dependency verification.
4. Only after those checks may maintainers authorize a release tag or GitHub
   release. Main remains unchanged by this work.
