import assert from 'node:assert/strict';
import { OperatorRuntime, createCapability } from '@veil-runtime/core';
import { createRuntimeAdapter } from '@veil-runtime/runtime-adapter';
import { createPolicyComposer } from '@veil-runtime/runtime-policy';
import { createRuntimeHttpServer, createRuntimeService } from '@veil-runtime/runtime-service';

const echo = createCapability({
  name: 'example.echo',
  version: '1.0.0',
  description: 'Return a value',
  risk: 'read',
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
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;

try {
  const submitted = await fetch(`http://127.0.0.1:${port}/v1/jobs`, {
    method: 'POST',
    headers: { authorization: 'Bearer local-dev-token', 'content-type': 'application/json' },
    body: JSON.stringify({
      requestId: 'consumer-1',
      plan: {
        version: '1.0',
        steps: [{ id: 'echo', capability: 'example.echo', input: { value: 'Hello from Veil' } }],
      },
    }),
  });
  assert.equal(submitted.status, 201);
  const job = await submitted.json();
  assert.equal(job.status, 'completed');

  const denied = await fetch(`http://127.0.0.1:${port}/v1/jobs`, {
    headers: { authorization: 'Bearer other-token' },
  });
  assert.equal(denied.status, 401);
  console.log(JSON.stringify({ status: job.status, denied: denied.status }));
} finally {
  await new Promise(resolve => server.close(resolve));
  await runtime.dispose();
}
