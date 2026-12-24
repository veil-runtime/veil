---
title: Runtime signing package
description: Install, configure and use @veil-runtime/runtime-signing.
---
# @veil-runtime/runtime-signing

Create and verify host-owned Ed25519 signatures for governed record hashes.
A signer emits an explicit key identifier, signed hash, time, owner and
purpose. A verifier accepts public keys only from its configured trust-anchor
map; evidence payloads cannot install or expand trust.

Published version: `0.1.0`. Requires Node.js 24 or newer.
The published npm README may lag this source tree until a later package
version is published.

## Install

```bash
npm install @veil-runtime/runtime-signing@0.1.0
```

This package declares no runtime or peer dependencies. It uses Node.js
`crypto` Ed25519 support.

## Public exports

- `createSigner({ keyId, privateKey, owner, purpose })`
- `verifySignature(recordHash, envelope, trustAnchors, options?)`
- `SignatureEnvelope`, `Signer`, `SignatureVerification`

## Sign and verify

```js
const { generateKeyPairSync } = require('node:crypto');
const { createSigner, verifySignature } = require('@veil-runtime/runtime-signing');

const keys = generateKeyPairSync('ed25519');
const privateKey = keys.privateKey.export({ format: 'pem', type: 'pkcs8' });
const publicKey = keys.publicKey.export({ format: 'pem', type: 'spki' });
const signer = createSigner({
  keyId: 'key-1', privateKey, owner: 'host', purpose: 'evidence-checkpoint',
});
const envelope = signer.sign('hash-1', '2026-12-21T00:00:00.000Z');
const result = verifySignature('hash-1', envelope, {
  'key-1': { publicKey },
}, { now: '2026-12-21T12:00:00.000Z' });
```

Use generated local keys in examples. Do not commit private keys or reuse
production custody material.

## Verification results

- `cryptographicallyValid`: the configured key signed the supplied bytes.
- `historicallyValid`: the signature was issued inside the key window and was
  not revoked at signing time.
- `currentlyTrusted` and `valid`: true only while the key remains active and
  unrevoked at verification time.

After `notAfter` or `revokedAt`, an in-window signature stays historically
valid with status `valid-historical-deactivated` or
`valid-historical-currently-revoked`, and `valid` is false. Callers that need
historical acceptance must read `historicallyValid` or the distinguishing
status. Malformed envelopes, including a missing `signedAt`, return a
structured failure rather than throwing.

## How this fits with other runtime packages

Signing typically covers an evidence `recordHash` from
`@veil-runtime/runtime-evidence`. A valid signature proves signed bytes. It
does not prove evidence completeness, execution truth, policy correctness,
provider effects or caller authority. Signing does not replace Core
authorization.

## Security boundaries and limitations

Key custody, rotation, revocation and trust-anchor distribution remain
host-owned. HSM custody is unclaimed. This package does not persist keys or
signatures.
