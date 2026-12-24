---
title: Run Core in five minutes
description: Install Core from npm and run a complete governed JavaScript example without an AI model.
---
# Run Core in five minutes

This example runs one governed read operation using only the public package root.
It needs no AI account, model, UI or external service. Use **Linux and Node 24 or
newer**; Core v1 qualification covers Linux x64 with Node 24.18.1. Windows and macOS
are unqualified.

## 1. Check the published release

Use [Core v{{ site.data.core.version }} on npm](https://www.npmjs.com/package/@veil-runtime/core/v/{{ site.data.core.version }}).
The coordinated [v1.2 GitHub Release](https://github.com/veil-runtime/veil/releases/tag/v1.2.0)
is published, with all 28 packages available on npm. See [installation](installation.html) for prerequisites and
optional source builds from the verified `main` source commit.

## 2. Install in a small consumer project

```bash
mkdir veil-core-demo
cd veil-core-demo
npm init -y
npm install @veil-runtime/core@{{ site.data.core.version }}
npm ls @veil-runtime/core --depth=0
```

The listing should contain `@veil-runtime/core@{{ site.data.core.version }}`. Dependencies may need
registry access and native build tools if no matching SQLite binary is available.
After this Core example, continue with [v1.2 developer onboarding](v1.2-onboarding.html)
to install an official capability package.

## 3. Save this as `demo.mjs`

```js
import { createCapability, OperatorRuntime } from '@veil-runtime/core';

const echo = createCapability({
  name: 'example.echo',
  version: '1.0.0',
  description: 'Return the supplied value',
  risk: 'read',
  inputSchema: {
    value: { type: 'string', required: true, description: 'Text to return' },
  },
  async execute({ input }) {
    return input.value;
  },
});

const runtime = new OperatorRuntime();
runtime.use({
  manifest: {
    name: 'example', version: '1.0.0', capabilities: [echo.name],
  },
  capabilities: [echo],
});

const job = await runtime.executePlan({
  version: '1.0',
  steps: [{
    id: 'echo',
    capability: echo.name,
    capabilityVersion: echo.version,
    input: { value: 'Hello from Veil' },
  }],
});

if (job.status !== 'completed') {
  throw new Error(`Execution failed: ${job.error ?? job.status}`);
}
console.log(job.status, job.result);
```

## 4. Run it and inspect the result

```bash
node demo.mjs
```

After lifecycle logs, the final line is:

```text
completed Hello from Veil
```

The default authorizer allows this read-risk operation. Your application must
label operations correctly. To allow writes, supply an explicit
[runtime-scoped authorizer](../guides/protect-write-actions.html). Caller scopes
are trusted host assertions, not identities authenticated by Core.

This example uses ExecutionPlan V1, the default. The package version `{{ site.data.core.version }}`,
capability version `1.0.0` and plan version `1.0` are separate contracts.
[V2](../reference/execution-plan-v2.html) requires trusted-host opt-in.

## 5. Build on the same mental model

Inspect a [failed job](core-v1.html#4-inspect-results-and-error-channels), review [production considerations](production.html), then continue through [core concepts](../concepts/reasoning-and-execution.html),
[build a capability](../guides/build-a-capability.html),
[architecture](../architecture/overview.html) and
[API reference](../reference/public-exports.html).
The [developer portal](../developer.html) links the full learning path.
