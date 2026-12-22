# @veil-runtime/runtime-approvals

Operation-bound human approval lifecycle. An approval binds approver and
caller identities, job/step, operation digest, capability/risk, policy digest
and expiry. Issuance requires authenticated approver authorization and current
policy. Consumption rechecks every binding and current policy, then atomically
marks the record consumed under a per-approval lock. Consumption rechecks
expiry after policy evaluation and again at the atomic consume boundary.
Expiry, revocation, supersession and duplicate use fail closed.

The store is an explicit host boundary and must be durable for a release
profile. The included memory store is only a deterministic test fixture; it
does not make a durability or cross-instance claim. An approval is a policy
input, never a Core execution grant.
