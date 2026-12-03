import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { OperatorRuntime, type Capability, type CapabilityModule } from '../src/index.js';

function capability(): Capability {
  return { name: `atomic.${randomUUID()}`, version: '1', risk: 'read', description: 'Atomic fixture',
    async execute() { return 'ok'; } };
}
function moduleFor(capabilities: Capability[], declared = capabilities.map(value => value.name)): CapabilityModule {
  return { manifest: { name: 'atomic-module', version: '1', capabilities: declared }, capabilities };
}

test('late undeclared capability leaves the registry unchanged and valid capabilities can be retried', () => {
  const runtime = new OperatorRuntime();
  const before = runtime.listCapabilities();
  const first = capability();
  const last = capability();
  assert.throws(() => runtime.use(moduleFor([first, last], [first.name])), {
    message: `Capability ${last.name} is not declared in module manifest atomic-module`,
  });
  assert.deepEqual(runtime.listCapabilities(), before);
  runtime.use(moduleFor([first, last]));
  assert.deepEqual(runtime.listCapabilities().map(value => value.name),
    [...before.map(value => value.name), first.name, last.name]);
});

test('duplicate names within a module reject the whole batch without overwriting', () => {
  const runtime = new OperatorRuntime();
  const before = runtime.listCapabilities();
  const first = capability();
  const duplicate = { ...first, version: '2' };
  assert.throws(() => runtime.use(moduleFor([first, duplicate])), {
    message: `Capability already registered: ${first.name}`,
  });
  assert.deepEqual(runtime.listCapabilities(), before);
  assert.equal(runtime.describeCapability(first.name), undefined);
  runtime.use(moduleFor([first]));
  assert.equal(runtime.describeCapability(first.name)?.version, '1');
});

test('a late collision with the global registry commits none of the new capabilities', () => {
  const runtime = new OperatorRuntime();
  const existing = capability();
  runtime.use(moduleFor([existing]));
  const before = runtime.listCapabilities();
  const first = capability();
  assert.throws(() => new OperatorRuntime().use(moduleFor([first, { ...existing, version: '2' }])), {
    message: `Capability already registered: ${existing.name}`,
  });
  assert.deepEqual(runtime.listCapabilities(), before);
  assert.equal(runtime.describeCapability(first.name), undefined);
});

test('a late throwing capability name leaves earlier candidates unregistered', () => {
  const runtime = new OperatorRuntime();
  const before = runtime.listCapabilities();
  const first = capability();
  const broken = { ...capability(), get name(): string { throw new Error('name unavailable'); } };
  assert.throws(() => runtime.use(moduleFor([first, broken], [first.name])), /name unavailable/);
  assert.deepEqual(runtime.listCapabilities(), before);
});

test('successful multi-capability registration is visible in order and executable from another runtime', async () => {
  const first = capability();
  const second = capability();
  const owner = new OperatorRuntime();
  const before = owner.listCapabilities();
  owner.use(moduleFor([first, second]));
  const consumer = new OperatorRuntime();
  assert.deepEqual(consumer.listCapabilities().map(value => value.name),
    [...before.map(value => value.name), first.name, second.name]);
  const job = await consumer.executePlan({ version: '1.0', steps: [
    { id: 'first', capability: first.name }, { id: 'second', capability: second.name },
  ] });
  assert.equal(job.status, 'completed');
  assert.deepEqual(job.result, ['ok', 'ok']);
  assert.throws(() => owner.use(moduleFor([first, second])), /Capability already registered/);
});

test('registration captures each capability name once and commits no candidates on reentrant collision', () => {
  const runtime = new OperatorRuntime();
  const first = capability();
  const second = capability();
  let reads = 0;
  const counted = { ...first, get name() { reads++; return first.name; } };
  runtime.use(moduleFor([counted], [first.name]));
  assert.equal(reads, 1);
  const fresh = capability();
  const reentrant = { ...second, get name() {
    runtime.use(moduleFor([{ ...fresh, version: 'reentrant' }]));
    return second.name;
  } };
  assert.throws(() => runtime.use(moduleFor([fresh, reentrant], [fresh.name, second.name])), {
    message: `Capability already registered: ${fresh.name}`,
  });
  assert.equal(runtime.describeCapability(second.name), undefined);
  assert.equal(runtime.describeCapability(fresh.name)?.version, 'reentrant');
});
