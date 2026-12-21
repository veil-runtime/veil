# @veil-runtime/runtime-policy

Passive deterministic policy composition for hosted Veil deployments. Policies
are explicitly ordered, evaluated fail-closed, and combined with deny
overrides. The result carries a version and digest for later authorization and
evidence binding. A policy result is never an execution grant and this package
has no Core, capability, provider, persistence, transport or shared
multi-tenant infrastructure dependency.

`deployment` metadata is an optional host-defined boundary input. The package
does not require or provision tenants and does not claim tenant isolation.
