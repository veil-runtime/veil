# Veil Starter security maintenance recommendation

Date: 2026-12-03. Scope: `examples/veil-starter/package-lock.json` only.
This records the pre-remediation assessment and maintenance recommendation.
Task 30 makes the separate lockfile change; this record is not a security-alert
disposition.

`npm audit --package-lock-only --json` reproduced **six advisories in two
packages** before Task 30. The pre-remediation lockfile and installed starter
tree resolved
`@modelcontextprotocol/sdk@1.32.2` to `cross-spawn@7.0.6` and `hono@4.13.13`.
`hono` is also reached through
`@modelcontextprotocol/sdk@1.32.2 -> @hono/node-server@2.1.6 -> hono@4.13.13`.
The starter's linked Core dependency has separately resolved fixed copies in
the present installed tree; those do not remove the vulnerable starter copies.
`npm ci` from that lockfile would install the vulnerable versions, and the
starter could run with them.

| Package and advisory | Affected path and condition | Intended starter usage |
| --- | --- | --- |
| `cross-spawn@7.0.6`, [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) | SDK dependency; Windows batch-file spawning with attacker-controlled input. Fixed at 7.1.0. | The starter uses the SDK's in-memory client/transport, not its stdio client or batch-file spawning. No reachable exploit path was found in this usage. |
| `hono@4.13.13`, [GHSA-4m76-xfj5-7975](https://github.com/advisories/GHSA-4m76-xfj5-7975) | SDK direct and `@hono/node-server` peer path; mounted-prefix middleware bypass. Fixed at 4.13.16. | The starter serves HTTP with `node:http` and uses MCP in memory; it does not mount a Hono app. |
| `hono@4.13.13`, [GHSA-h7mg-cq63-vhpq](https://github.com/advisories/GHSA-h7mg-cq63-vhpq) | Same paths; wildcard middleware bypass in RegExpRouter. Fixed at 4.13.16. | No Hono router is used. |
| `hono@4.13.13`, [GHSA-46wx-v44x-9hh2](https://github.com/advisories/GHSA-46wx-v44x-9hh2) | Same paths; `csrf()` omits `text/ping`. Fixed at 4.13.16. | The starter does not use Hono `csrf()`. |
| `hono@4.13.13`, [GHSA-4h7h-rv7c-7m2v](https://github.com/advisories/GHSA-4h7h-rv7c-7m2v) | Same paths; `validator('form')` can skip parameterized multipart content types. Fixed at 4.13.16. | The starter does not use Hono form validation. |
| `hono@4.13.13`, [GHSA-3gg2-335m-rxc6](https://github.com/advisories/GHSA-3gg2-335m-rxc6) | Same paths; `css` template helper HTML injection. Fixed at 4.13.16. | The starter does not use Hono CSS templates. |

The usage assessment is a source-path review, not a proof that transitive
packages are harmless under future example changes. The current starter imports
`Client` and `InMemoryTransport`, connects them to Core's inbound `McpAdapter`,
and runs its own `node:http` server. The installed SDK imports `cross-spawn` in
its stdio client module. No starter source imports that module or Hono helpers.

Minimal maintenance: update only the starter lockfile to resolve
`cross-spawn >=7.1.0` and `hono >=4.13.16` within the existing compatible SDK
range; avoid a Core dependency, runtime, or engine change. Review the lock diff,
run `npm ci`, the starter `npm run check`, and `npm audit --package-lock-only`
with zero remaining advisories. If normal lock refresh cannot select fixed
transitives, use narrowly scoped starter-only overrides after reviewing the
SDK's ranges. This can be a separate maintenance change before or after Core v1
publication and does not require repacking the unchanged Core artifact.
