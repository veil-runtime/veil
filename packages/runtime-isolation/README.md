# @veil-runtime/runtime-isolation

Conditional Linux-first process profile for selected execution work. The host
supplies a fixed absolute executable and arguments; the provider uses no shell,
projects an explicit environment, bounds one JSON IPC message in each
direction, applies OS `prlimit` ceilings, and kills the child on cancellation,
timeout, malformed IPC or output overflow.

The supported filesystem profile is the selected working directory and the
default network profile is explicitly `host` (no network-confinement claim).
`network: 'none'` requires Linux `unshare` and fails closed if it cannot start;
it never silently falls back to in-process or host-network execution. This
package does not claim tenant isolation, credential isolation, rollback or
exactly-once effects. Independent threat-model qualification remains required.
