# @veil-runtime/runtime-adapter

Narrow integration seam for hosted Veil execution. It forwards submissions,
planning requests and read-only job/catalogue queries to the public
`OperatorRuntime` contract. It does not expose or import Core registries,
stores, validators, providers or capabilities, and it cannot grant authority
or execute a capability directly.

The host remains responsible for authenticated caller identity and passes it
only through `ExecutePlanOptions.caller`; caller fields in a plan are not
authority. Cancellation and deadlines retain Core's cooperative semantics:
already dispatched external effects are not claimed to be undone.
