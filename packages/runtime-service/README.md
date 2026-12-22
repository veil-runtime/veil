# @veil-runtime/runtime-service

Transport-neutral service boundary for Veil. It requires an authenticator and
an adapter over the public `OperatorRuntime` API. It enforces bounded plans,
request capacity, policy-before-submission, caller-owned job reads and
cooperative cancellation of active submissions. Job reads and cancellation
use the same caller subject and deployment visibility rule. A missing owned
job returns `NOT_FOUND` rather than an empty success or server error. Capacity and duplicate
`requestId` reservation are atomic and occur before authentication or policy
evaluation; a rejected reservation does not enter the adapter. Authentication identity comes
from the host; caller, approval, provider and job-owner fields in request
payloads are never accepted as authority.

The package does not import or dispatch capabilities, providers, registries or
stores. Job ownership is instance-local and is not a shared multi-tenant
facility. Independent deployments may supply deployment metadata in caller
configuration; no tenant identifier or tenant provisioning is required.

`createRuntimeHttpServer` uses plain HTTP by default for host-local or
externally terminated deployments. Hosts may provide Node TLS key/certificate
options for an HTTPS listener; certificate issuance, trust anchors, rotation,
and network exposure remain host-owned deployment responsibilities.
