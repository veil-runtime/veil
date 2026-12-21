# @veil-runtime/runtime-signing

Optional host-owned Ed25519 signing and verification for evidence record
hashes. A signer emits an explicit key identifier, signed hash, time, owner and
purpose. A verifier accepts public keys only from its configured trust-anchor
map; evidence payloads cannot install or expand trust.

Verification distinguishes current trust, historical validity after revocation,
unknown keys, malformed signatures and revoked-at-issue. A valid signature
proves only that the configured key signed the supplied bytes. It does not
prove evidence completeness, execution truth, policy correctness, provider
effects or caller authority.
