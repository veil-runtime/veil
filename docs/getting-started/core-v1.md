---
title: Veil Core v1 onboarding
---
# Veil Core v1 onboarding

{% include core-status.md %}

Start with [installation](installation.html).

## 1. Discover the contract

Read the [execution and governance contract](../reference/core-v1-contract.html)
and [qualification provenance](https://github.com/veil-runtime/veil/blob/af8b14a/docs/release/v1-task29-final-provenance.md).
Linux x64 with Node 24.18.1 is qualified. The Node >=24 engine range does not
qualify other Node versions, architectures, native Windows or macOS.
Plans request work; runtime authorization governs capability entry. Read risk
is allowed by default; writes require an explicit host authorizer. Caller
identity and scopes are trusted host assertions. Cancellation is cooperative,
not rollback; runtime instances are not tenant sandboxes.

## 2. Install Core

{% if site.data.core.version == '1.0.0' %}
Use Linux x64 with Node 24.18.1 for the qualified platform.

```bash
mkdir veil-v1-demo
cd veil-v1-demo
npm init -y
npm install @veil-runtime/core@1.0.0
npm ls @veil-runtime/core --depth=0
```

The installed package must be 1.0.0. Native dependencies may require build tools.
{% else %}
### Local qualified artifact evaluation

Obtain the maintainer-qualified `veil-runtime-core-1.0.0.tgz` locally. Verify it
before installation; do not substitute an npm v1 command while publication is held.

```bash
sha256sum /absolute/path/veil-runtime-core-1.0.0.tgz
mkdir veil-v1-demo
cd veil-v1-demo
npm init -y
npm install /absolute/path/veil-runtime-core-1.0.0.tgz
npm ls @veil-runtime/core --depth=0
```

Expected SHA-256: `23183f2cf0c077ee15533351910f9789e773f98261d5ca16e701bd787a237cea`.
This digest is conditional on PR #123 being merged and the final package remaining
byte-identical to the reviewed candidate. It is not evidence of npm publication.
The installed version should be 1.0.0. Native dependencies may need build tools
and registry access. This is local artifact evaluation, not a published release.

{% endif %}

## 3. Register a capability and execute plans

Save as `demo.mjs` and run `node demo.mjs` in that consumer project:

```js
import assert from 'node:assert/strict';
import { createCapability, OperatorRuntime } from '@veil-runtime/core';

const echo = createCapability({
  name: 'onboarding.echo', version: '1.0.0',
  description: 'Demonstrate success and failure', risk: 'read',
  inputSchema: {
    value: { type: 'string', required: true, description: 'Text to echo' },
  },
  async execute({ input }) {
    if (input.value === 'fail') throw new Error('Demonstration failure');
    return input.value;
  },
});
const runtime = new OperatorRuntime();
runtime.use({
  manifest: { name: 'onboarding', version: '1.0.0', capabilities: [echo.name] },
  capabilities: [echo],
});
for (const value of ['hello', 'fail']) {
  const job = await runtime.executePlan({
    version: '1.0',
    steps: [{ id: 'echo', capability: echo.name,
      capabilityVersion: echo.version, input: { value } }],
  });
  const expected = value === 'fail' ? 'failed' : 'completed';
  assert.equal(job.status, expected);
  assert.equal(job.steps[0].status, expected);
  assert.equal(job.outcome, value === 'fail' ? 'failed' : 'success');
  assert.equal((await runtime.getJob(job.id)).status, expected);
  if (value === 'fail') assert.match(job.error, /Demonstration failure/);
  else assert.equal(job.result, 'hello');
  console.log({ status: job.status, outcome: job.outcome,
    result: job.result, error: job.error, steps: job.steps, events: job.events });
}
```

## 4. Inspect results and error channels

The first job and step complete; the second job and step fail. Inspect
`job.status`, `job.outcome`, `job.result`, `job.error`, and each step's
`status`, `result` and `error`. Invalid plan admission rejects before creating a
Job. Persistence failure can reject after effects have occurred; the host must
handle that rejection without blindly retrying work.

`job.events` records lifecycle observations. Event delivery is best effort:
there is no public subscription API, durable outbox, retry or recovery guarantee.
A crash between terminal persistence and publication can lose a notification.
Events alone do not prove committed terminal state.

## 5. Keep version boundaries explicit

The npm package version **1.0.0**, ExecutionPlan version **1.0** (default) or
**2.0** (trusted-host opt-in), and capability version are independent.
[Veil UI](../ui.html) is separately versioned. The playground, showcase and labs
are browser-side demonstrations or simulations on static Pages; they do not
execute Core. The pinned UI 0.4.2 bundle is not qualified for Core v1 integration.
The Express laboratory server is local-only and must not be exposed publicly.
Continue with [production considerations](production.html), [capabilities](../guides/build-a-capability.html) and
[authorization](../guides/protect-write-actions.html).
