---
title: Your first runtime
---
# Your first runtime

For a complete copy-and-run JavaScript project, start with
[run Core in five minutes](five-minutes.html). The split TypeScript examples here
assume an ESM consumer (`"type": "module"` in `package.json`) and a TypeScript
configuration using `target: "ES2022"`, `module: "NodeNext"` and
`moduleResolution: "NodeNext"`.

```ts
import { OperatorRuntime } from '@veil-runtime/core';
import { exampleModule } from './example.js';
import { plan } from './plan.js';

const runtime = new OperatorRuntime();
runtime.use(exampleModule);
const job = await runtime.executePlan(plan, {
  caller: { subject: 'demo-user', scopes: ['example:read'] },
});
console.log(job.status, job.result);
```

`use` checks that each supplied capability is declared by the module manifest, then registers it. The capability registry remains process-global in Core 0.6.0 and Core 1.0.0; runtime instances share registered capabilities. Registration does not create a tenant sandbox. See the [v1 onboarding guide](core-v1.html). `executePlan` returns the completed or failed `Job`. See [jobs](../concepts/jobs-and-outcomes.html).
