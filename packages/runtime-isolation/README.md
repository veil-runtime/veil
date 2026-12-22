# @veil-runtime/runtime-isolation

Conditional Linux-first process profile for selected execution work. The host
supplies a fixed absolute executable and arguments; the provider uses no shell,
projects an explicit environment, bounds one JSON IPC message in each
direction, applies OS `prlimit` ceilings, and kills the isolated process group
on cancellation, timeout, malformed IPC or output overflow. Default
`prlimit --nproc` is a per-UID task limit on Linux, not a per-process-tree
limit.

The supported filesystem profile is the selected working directory and the
default network profile is explicitly `host` (no network-confinement claim).
`network: 'none'` requires Linux `unshare` and fails closed if it cannot start;
it never silently falls back to in-process or host-network execution. This
package does not claim tenant isolation, credential isolation, rollback or
exactly-once effects. Independent threat-model qualification remains required.

Deployment prerequisites for the qualified profile are Linux, a fixed absolute
executable and argument vector, no shell mediation, an existing selected
working directory, explicit resource limits, `/usr/bin/prlimit`, and a
host-owned environment policy. `network: 'none'` additionally requires usable
Linux namespace permission and is rejected when unavailable. Filesystem,
network, credentials, user identity, resource and host deployment policy remain
operator responsibilities; successful network confinement and general hostile
code isolation are not claimed.
