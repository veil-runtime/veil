import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';
// Package-owned qualification for the public adapter boundary.
import { OperatorRuntime, type CapabilityDescriptor, type ExecutionContext, type ExecutionPlan } from '../../../src/index.js';
import type { RuntimeAdapter } from '../index.js';

const requireFromRoot = createRequire(resolve(process.cwd(), 'package.json'));
const createRuntimeAdapter = requireFromRoot('./packages/runtime-adapter/index.js').createRuntimeAdapter as
  (runtime: OperatorRuntime) => RuntimeAdapter;

test('runtime adapter forwards only the public Core execution boundary', async () => {
  const runtime = new OperatorRuntime({ state: 'isolated' });
  const name = 'adapter.fixture';
  runtime.use({ manifest: { name, version: '1', capabilities: [name] }, capabilities: [{
    name, version: '1', description: 'adapter fixture', risk: 'read',
    async execute(input) { return input; },
  }] });
  const adapter = createRuntimeAdapter(runtime);
  const plan: ExecutionPlan = { version: '1.0', steps: [{ id: 'one', capability: name, input: { value: 'ok' } }] };
  const job = await adapter.submit(plan, { caller: { subject: 'caller-a' } });
  assert.equal(job.status, 'completed');
  assert.equal((await adapter.getJob(job.id))?.id, job.id);
  assert.equal((await adapter.listJobs()).length, 1);
  assert.ok(adapter.listCapabilities().some((item: CapabilityDescriptor) => item.name === name));
  assert.ok(Object.keys(adapter).every(key => !/registry|store|provider|validator|capability/i.test(key)));
  runtime.dispose();
});

test('runtime adapter does not invent authority or accept a plan caller field', async () => {
  const runtime = new OperatorRuntime({ state: 'isolated' });
  const name = 'adapter.authority.fixture';
  let observed;
  runtime.use({ manifest: { name, version: '1', capabilities: [name] }, capabilities: [{
    name, version: '1', description: 'adapter fixture', risk: 'read',
    async execute(_input, context?: ExecutionContext) { observed = context?.caller?.subject; return 'ok'; },
  }] });
  const adapter = createRuntimeAdapter(runtime);
  await adapter.submit({ version: '1.0', steps: [{ id: 'one', capability: name, caller: { subject: 'forged' } } as never] },
    { caller: { subject: 'trusted' } });
  assert.equal(observed, 'trusted');
  runtime.dispose();
});
