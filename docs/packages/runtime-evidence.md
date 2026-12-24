---
title: Runtime evidence package
description: Install, configure and use @veil-runtime/runtime-evidence.
---
# @veil-runtime/runtime-evidence

Create and verify constrained canonical evidence and SHA-256 hash-linked
ledgers. Records bind schema profile, job/submission, sequence, producer,
operation and policy digests, payload digest and predecessor hash.

Published version: `0.1.0`. Requires Node.js 24 or newer.
The published npm README may lag this source tree until a later package
version is published.

## Install

```bash
npm install @veil-runtime/runtime-evidence@0.1.0
```

This package declares no runtime or peer dependencies.

## Public exports

- `canonicalEvidence(value)`
- `evidenceDigest(value)`
- `createEvidenceChain({ profile?, jobId, submissionId, producer, operationDigest, policyDigest })`
- `verifyEvidence(records, options?)`
- `EvidenceRecord`, `EvidenceChain`, `EvidenceVerification`

## Record and verify

```js
const { createEvidenceChain, verifyEvidence } = require('@veil-runtime/runtime-evidence');

const chain = createEvidenceChain({
  jobId: 'job',
  submissionId: 'submission',
  producer: 'runtime',
  operationDigest: 'op',
  policyDigest: 'policy',
});
const first = chain.append({
  kind: 'started',
  eventTime: '2026-12-21T00:00:00.000Z',
  payload: { value: 'x' },
});
const last = chain.append({
  kind: 'completed',
  eventTime: '2026-12-21T00:00:01.000Z',
  payload: { outcome: 'success' },
  terminal: true,
});
const checked = verifyEvidence([first, last], {
  expectedHead: last.recordHash,
  expectedOutcome: 'success',
});
```

Canonicalization accepts empty string values, including ordinary Core results
such as `{ "message": "" }`. It rejects empty object keys, unsupported
values, non-finite numbers and ill-formed Unicode.

## How this fits with other runtime packages

`runtime-service` can read evidence through a host-supplied
`evidence.read(jobId, after, limit)` function. `runtime-postgres` can persist
canonical chain hashes. `runtime-signing` can sign a `recordHash`. Evidence
does not authorize execution and does not replace Core job history.

## Security boundaries and limitations

Verification requires contiguous records, matching payload and predecessor
hashes, one shared identity, one final complete terminal record and an
optional expected head. An open stream, explicit truncation, missing suffix,
mixed identity or unexpected outcome is not complete evidence. A valid hash
chain without a trusted expected head cannot prove arbitrary suffix
completeness. Evidence does not prove that an external provider acted.
