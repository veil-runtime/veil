---
title: Runtime service package
description: Install, configure and use @veil-runtime/runtime-service.
---
# @veil-runtime/runtime-service

Host a bounded, authenticated service boundary over `OperatorRuntime`. The
package requires an authenticator, a runtime adapter and a policy composer.
It enforces bounded plans, request capacity, policy-before-submission,
caller-owned job reads and cooperative cancellation of active submissions.

Runtime policy does not replace Core authorization. After the service admits
a request, Core still validates the plan, authorizes each capability and
records the job.

Published version: `0.1.0`. Requires Node.js 24 or newer,
`@veil-runtime/core` `>=1.1.0 <2` and
`@veil-runtime/runtime-policy` `>=0.1.0`.
The published npm README may lag this source tree until a later package
version is published.

## Install

```bash
npm install @veil-runtime/core@1.2.0 @veil-runtime/runtime-adapter@0.1.0 @veil-runtime/runtime-policy@0.1.0 @veil-runtime/runtime-service@0.1.0
```

Peer dependencies: `@veil-runtime/core` `>=1.1.0 <2` and
`@veil-runtime/runtime-policy` `>=0.1.0`.

## Public exports

- `createRuntimeService(options)`
- `createRuntimeHttpServer({ service, maxBodyBytes?, tls? })`
- `ServiceError`
- `RuntimeService`, `RuntimeAdapterLike`, `ServiceRequest`, `ServiceCaller`

## Host an authenticated local service

```js
const { OperatorRuntime, createCapability } = require('@veil-runtime/core');
const { createRuntimeAdapter } = require('@veil-runtime/runtime-adapter');
const { createPolicyComposer } = require('@veil-runtime/runtime-policy');
const { createRuntimeService, createRuntimeHttpServer } = require('@veil-runtime/runtime-service');

const echo = createCapability({
  name: 'example.echo', version: '1.0.0', description: 'Return a value', risk: 'read',
  inputSchema: { value: { type: 'string', required: true, description: 'Text' } },
  async execute({ input }) { return input.value; },
});
const runtime = new OperatorRuntime({ state: 'isolated' });
runtime.use({
  manifest: { name: 'example', version: '1.0.0', capabilities: [echo.name] },
  capabilities: [echo],
});

const service = createRuntimeService({
  adapter: createRuntimeAdapter(runtime),
  policy: createPolicyComposer([
    { id: 'allow-local', order: 1, async evaluate() { return { decision: 'allow' }; } },
  ]),
  authenticate: async (request) => {
    if (request.headers?.authorization !== 'Bearer local-dev-token') {
      throw new Error('bad token');
    }
    return { subject: 'local-developer' };
  },
});
const server = createRuntimeHttpServer({ service });
server.listen(3333, '127.0.0.1');
```

Use a local token fixture only. Do not expose this listener beyond loopback
without host TLS, authentication and network policy.

## HTTP routes

`createRuntimeHttpServer` uses plain HTTP by default. Hosts may provide Node
TLS key and certificate options for an HTTPS listener. Every route requires
the host authenticator. Authentication failures return HTTP 401 with
`{ "error": "AUTHENTICATION_REQUIRED" }`.

| Method | Path | Success | Request |
| --- | --- | --- | --- |
| `POST` | `/v1/jobs` | `201` Job | `{ requestId, plan, timeoutMs?, idempotencyKey? }` |
| `POST` | `/v1/cancel` | `200` `{ requestId, cancelled: true }` | `{ requestId }` |
| `GET` | `/v1/jobs` | `200` `{ jobs }` | optional job-list query fields |
| `GET` | `/v1/jobs/:id` | `200` Job | caller-owned job id |
| `GET` | `/v1/jobs/:id/evidence` | `200` `{ records, truncated, nextAfter }` | optional `after` and `limit` |

Unknown routes return `404` `{ "error": "NOT_FOUND" }`. A missing owned job
also returns `NOT_FOUND`. Service errors return `{ "error": "<code>" }` with
the corresponding HTTP status. Unexpected failures return
`{ "error": "SERVICE_UNAVAILABLE" }`.

Job reads and cancellation use the same caller subject and deployment
visibility rule. Capacity and duplicate `requestId` reservation are atomic
and occur before authentication or policy evaluation. Caller, approval,
provider and job-owner fields in request payloads are never accepted as
authority.

Default limits: `maxSteps` 64, `maxActiveRequests` 32, `maxRequestBytes`
1048576, `rateWindowMs` 60000, `maxRequestsPerWindow` 60, HTTP
`maxBodyBytes` 1048576.

Evidence reads require a host `evidence.read` function. Without it, evidence
requests fail closed.

## Python interoperability

The repository example `examples/runtime-foundations/python-http-client.py`
submits a plan, reads the job and checks that a different bearer token cannot
list jobs:

```bash
VEIL_RUNTIME_URL=http://127.0.0.1:3333 VEIL_RUNTIME_TOKEN=local-dev-token \
  python3 examples/runtime-foundations/python-http-client.py
```

The published Python client expects a host that already registered the
qualification capability named in that example. Python interoperability was
qualified; C# has not been qualified.

## How this fits with other runtime packages

Typical composition:

1. Create `OperatorRuntime` and register capabilities.
2. Wrap it with `createRuntimeAdapter`.
3. Compose policy with `createPolicyComposer`.
4. Optionally persist approvals or evidence with `runtime-postgres`.
5. Create `createRuntimeService` with authenticate, adapter and policy.
6. Expose `createRuntimeHttpServer` on a host-controlled listener.

Core authorization still decides whether each capability may run.

## Security boundaries and limitations

Job ownership is instance-local and is not a shared multi-tenant facility.
The package does not import or dispatch capabilities, providers, registries
or stores. Projected job errors are replaced with `EXECUTION_FAILED` or
`STEP_FAILED`. Certificate issuance, trust anchors, rotation and network
exposure remain host-owned. Cancellation is cooperative and does not undo
external effects.
