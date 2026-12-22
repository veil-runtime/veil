# @veil-runtime/runtime-approvals

Operation-bound human approval lifecycle. An approval binds approver and
caller identities, job/step, operation digest, capability/risk, policy digest
and expiry. Issuance requires authenticated approver authorization and current
policy. Consumption rechecks every binding and current policy, then atomically
marks the record consumed under a per-approval lock. Consumption rechecks
expiry after policy evaluation and again at the atomic consume boundary.
Revocation and supersession require the same trusted `authorizeApprover` host
policy and fail closed when authority cannot be established. Supersession also
requires an existing usable replacement bound to the same operation, and the
state transition is atomic with that check. `supersede(id, replacementId, actor)`
is a breaking signature change from the unauthorized two-argument form.
Expiry, revocation, supersession and duplicate use fail closed.

The store is an explicit host boundary and must be durable for a release
profile. The included memory store is only a deterministic test fixture; it
does not make a durability or cross-instance claim. An approval is a policy
input, never a Core execution grant.
