# @veil-runtime/runtime-evidence

Constrained canonical evidence and SHA-256 hash-linked ledger primitives.
Canonicalization accepts empty string values, including ordinary Core results
such as `{ "message": "" }`. It rejects empty object keys, unsupported values,
non-finite numbers and ill-formed Unicode. Records bind schema profile,
job/submission, sequence, producer, operation and policy digests, payload
digest and predecessor hash.

Verification requires contiguous records, matching payload and predecessor
hashes, one shared profile/job/submission/producer/operation/policy identity,
one final complete terminal record and an optional expected head. An open
stream, explicit truncation, missing suffix, mixed identity or unexpected
outcome is not complete evidence. A valid hash chain without a trusted
expected head cannot prove arbitrary suffix completeness.
