# @veil-runtime/runtime-signing

Optional host-owned Ed25519 signing and verification for evidence record
hashes. A signer emits an explicit key identifier, signed hash, time, owner and
purpose. A verifier accepts public keys only from its configured trust-anchor
map; evidence payloads cannot install or expand trust.

Verification distinguishes cryptographic validity, historical validity and
current trust. `cryptographicallyValid` means the configured key signed the
supplied bytes. `historicallyValid` means that signature was issued inside the
key window and was not revoked at signing time. `currentlyTrusted` and `valid`
are true only while the key remains active and unrevoked at verification time.
After `notAfter` or `revokedAt`, an in-window signature stays historically
valid with status `valid-historical-deactivated` or
`valid-historical-currently-revoked`, and `valid` is false.

This tightens `valid` relative to the previous profile, which returned
`valid: true` for currently revoked historical signatures. Callers that need
historical acceptance must read `historicallyValid` or the distinguishing
status. Malformed envelopes, including a missing `signedAt`, return a
structured failure rather than throwing. A signature still does not prove
evidence completeness, execution truth, policy correctness, provider effects
or caller authority.
