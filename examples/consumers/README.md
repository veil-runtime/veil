# Published-package consumer examples

These examples install the published npm packages. They do not import local
source-tree modules.

Requirements:

- Linux
- Node.js 24 or newer
- Network access to the npm registry
- No production credentials or external databases

From the repository root:

```bash
node examples/consumers/run.mjs
```

The runner creates a temporary consumer project, installs:

- `@veil-runtime/core@1.2.0`
- the capability packages used by each example at `0.1.0`
- the runtime packages used by the service and approval examples at `0.1.0`

Then it runs:

1. `onboarding.mjs` — data read, denied filesystem write, authorized write
2. `http-data-filesystem.mjs` — local HTTP CSV, data transform, denied then authorized file write
3. `sqlite-read-write.mjs` — temporary SQLite read and controlled write
4. `document-processing.mjs` — Markdown table generation
5. `runtime-service.mjs` — authenticated local runtime service
6. `policy-approvals.mjs` — policy composition and approval consume

Each example binds only to loopback or a temporary directory. Writes stay
denied until the example supplies an explicit host authorizer.
