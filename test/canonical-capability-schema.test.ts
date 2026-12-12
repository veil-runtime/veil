import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { OperatorRuntime, createCapability, type CapabilityJsonSchema, type ExecutionPlan } from '../src/index.js';
import { createModernMcpServer } from '../src/integrations/mcp/inbound/modern-mcp-adapter.js';
import { validatePlan } from '../src/runtime/execution/plan-validator.js';
import { checkCapabilityValueBudget } from '../src/runtime/registry/canonical-schema.js';

const inputSchema: CapabilityJsonSchema = {
  type: 'object', additionalProperties: false, required: ['request'],
  properties: {
    request: { type: 'object', required: ['items'], additionalProperties: false, properties: {
      items: { type: 'array', minItems: 1, items: { type: 'object', required: ['name', 'count'], properties: {
        name: { type: 'string', minLength: 2 }, count: { type: 'integer', minimum: 1 },
      } } },
      note: { type: 'string', maxLength: 20 },
    } },
  },
};
const outputSchema: CapabilityJsonSchema = { type: 'object', required: ['ok'],
  properties: { ok: { type: 'boolean', const: true } }, additionalProperties: false };
const validInput = { request: { items: [{ name: 'book', count: 2 }] } };

test('canonical schema drives SDK, runtime admission, execution and detached discovery', async () => {
  let authorizations = 0;
  let executions = 0;
  const runtime = new OperatorRuntime({ authorizer: { async authorize() {
    authorizations++; return { decision: 'allow' };
  } } });
  const capability = createCapability({ name: 'canonical.nested', version: '1', description: 'Nested fixture', risk: 'read',
    inputJsonSchema: inputSchema, outputJsonSchema: outputSchema, lifecycleLogging: false,
    async execute() { executions++; return { ok: true }; },
  });
  runtime.use({ manifest: { name: capability.name, version: '1', capabilities: [capability.name] }, capabilities: [capability] });
  const descriptor = runtime.describeCapability(capability.name)!;
  assert.deepEqual(descriptor.inputSchema, {});
  assert.deepEqual(descriptor.inputJsonSchema, inputSchema);
  assert.deepEqual(descriptor.outputJsonSchema, outputSchema);
  (descriptor.inputJsonSchema!.properties as Record<string, unknown>).request = { type: 'null' };
  assert.deepEqual(runtime.describeCapability(capability.name)!.inputJsonSchema, inputSchema);
  const plan = (input: unknown): ExecutionPlan => ({ version: '1.0', steps: [{ id: 'one', capability: capability.name, input }] });
  for (const input of [{}, { request: { items: [] } }, { request: { items: [{ name: 'x', count: 0 }] } },
    { ...validInput, extra: true }]) {
    const validation = validatePlan(plan(input).steps);
    assert.equal(validation.valid, false);
    assert.equal(validation.errors[0].code, 'INPUT_SCHEMA_MISMATCH');
  }
  const referenced = validatePlan([
    { id: 'source', capability: capability.name, input: validInput },
    { id: 'target', capability: capability.name, input: {
      request: { items: [{ name: 'x', count: { $ref: 'steps.source.result.ok' } }] },
    } },
  ]);
  assert.equal(referenced.valid, false);
  assert.equal(referenced.errors[0].field, '/request/items/0/name');
  assert.deepEqual([authorizations, executions], [0, 0]);
  const job = await runtime.executePlan(plan(validInput));
  assert.equal(job.status, 'completed');
  assert.deepEqual(job.result, { ok: true });
  assert.deepEqual([authorizations, executions], [1, 1]);
});

test('invalid output fails after execution without publishing a successful result', async () => {
  let calls = 0;
  const runtime = new OperatorRuntime({ authorizer: { async authorize() { return { decision: 'allow' }; } } });
  const name = 'canonical.bad-output';
  runtime.use({ manifest: { name, version: '1', capabilities: [name] }, capabilities: [{
    name, version: '1', description: 'Bad result fixture', risk: 'write', inputJsonSchema: { type: 'object' },
    outputJsonSchema: outputSchema, async execute() { calls++; return { ok: false }; },
  }] });
  const job = await runtime.executePlan({ version: '1.0', steps: [{ id: 'one', capability: name, input: {} }] });
  assert.equal(calls, 1);
  assert.equal(job.status, 'failed');
  assert.equal(job.steps[0].status, 'failed');
  assert.equal(job.steps[0].result, undefined);
  assert.match(job.steps[0].error!, /external effects may have occurred/);
  const failure = job.events.find(event => event.type === 'capability.failed')!;
  assert.deepEqual(failure.data?.schemaIssues, [{ path: '/ok', keyword: 'const', message: 'must be equal to constant' }]);
  assert.ok(!job.events.some(event => event.type === 'capability.completed'));
});

test('registration rejects unsupported schema keywords before adding a capability', () => {
  const runtime = new OperatorRuntime();
  const name = 'canonical.unsupported';
  assert.throws(() => runtime.use({ manifest: { name, version: '1', capabilities: [name] }, capabilities: [{
    name, version: '1', description: 'Unsupported', risk: 'read',
    inputJsonSchema: { type: 'object', patternProperties: {} } as unknown as CapabilityJsonSchema,
    async execute() { return null; },
  }] }), /Unsupported capability JSON Schema keyword 'patternProperties'/);
  assert.equal(runtime.describeCapability(name), undefined);
});

test('registration rejects undeclared required fields, unsafe keys and active schema objects', () => {
  const runtime = new OperatorRuntime();
  let getterCalls = 0;
  let proxyCalls = 0;
  const active = { type: 'object', properties: Object.defineProperty({}, 'value', {
    enumerable: true, get() { getterCalls++; return { type: 'string' }; },
  }) };
  const cases: [string, unknown, RegExp][] = [
    ['missing', { type: 'object', required: ['missing'] }, /Required properties must be declared/],
    ['unsafe', JSON.parse('{"type":"object","properties":{"__proto__":{"type":"string"}}}'), /Unsafe capability JSON Schema property/],
    ['active', active, /accessor or hidden property/],
    ['proxy', new Proxy({ type: 'object' }, { getOwnPropertyDescriptor() {
      proxyCalls++; throw new Error('Proxy trap ran');
    } }), /contains a Proxy/],
    ['text-budget', { type: 'object', description: 'x'.repeat(65537) }, /text budget exceeded/],
  ];
  for (const [name, schema, error] of cases) {
    assert.throws(() => runtime.use({ manifest: { name, version: '1', capabilities: [name] }, capabilities: [{
      name, version: '1', description: 'Invalid schema fixture', risk: 'read',
      inputJsonSchema: schema as CapabilityJsonSchema, async execute() { return null; },
    }] }), error);
    assert.equal(runtime.describeCapability(name), undefined);
  }
  assert.equal(getterCalls, 0);
  assert.equal(proxyCalls, 0);
});

test('canonical value limits fail closed with paths before input effects and after output effects', async () => {
  let executions = 0;
  const runtime = new OperatorRuntime({ authorizer: { async authorize() { return { decision: 'allow' }; } } });
  const name = 'canonical.value-limits';
  runtime.use({ manifest: { name, version: '1', capabilities: [name] }, capabilities: [{
    name, version: '1', description: 'Value limit fixture', risk: 'write',
    inputJsonSchema: { type: 'object', required: ['payload'], properties: { payload: { type: 'string' } } },
    outputJsonSchema: { type: 'object', required: ['value'], properties: { value: { type: 'string' } } },
    async execute() { executions++; return { value: 'x'.repeat(1048577) }; },
  }] });
  const step = (payload: unknown) => [{ id: 'one', capability: name, input: { payload } }];
  const oversized = validatePlan(step('x'.repeat(1048577)));
  assert.equal(oversized.valid, false);
  assert.equal(oversized.errors[0].field, '/payload');
  assert.match(oversized.errors[0].message, /maxValueText/);
  const tooMany = validatePlan(step(Array(10001).fill(null)));
  assert.equal(tooMany.errors[0].field, '/payload');
  assert.match(tooMany.errors[0].message, /maxValueNodes/);
  let tooDeep: unknown = 'leaf';
  for (let index = 0; index < 65; index++) tooDeep = { child: tooDeep };
  const deep = validatePlan(step(tooDeep));
  assert.match(deep.errors[0].message, /maxValueDepth/);
  const shared = { value: 'ok' };
  assert.equal(checkCapabilityValueBudget({ a: shared, b: shared }), undefined);
  let getterCalls = 0;
  const active = Object.defineProperty({}, 'hidden', { get() { getterCalls++; return 'unsafe'; } });
  assert.deepEqual(checkCapabilityValueBudget(active), { path: '/hidden', keyword: 'jsonValue',
    message: 'must contain only enumerable data properties' });
  assert.equal(getterCalls, 0);
  const cycle: Record<string, unknown> = {};
  cycle.self = cycle;
  const cyclic = validatePlan(step(cycle));
  assert.equal(cyclic.valid, false);
  assert.match(cyclic.errors[0].message, /jsonValue/);
  assert.equal(executions, 0);
  const job = await runtime.executePlan({ version: '1.0', steps: step('ok') });
  assert.equal(executions, 1);
  assert.equal(job.status, 'failed');
  assert.deepEqual(job.events.find(event => event.type === 'capability.failed')?.data?.schemaIssues,
    [{ path: '/value', keyword: 'maxValueText', message: 'must contain no more than 1048576 text characters' }]);
});

test('modern MCP discovers nested canonical schema and leaves runtime as the governance boundary', async t => {
  let authorizations = 0;
  const runtime = new OperatorRuntime({ authorizer: { async authorize() { authorizations++; return { decision: 'allow' }; } } });
  const name = 'canonical.mcp';
  runtime.use({ manifest: { name, version: '1', capabilities: [name] }, capabilities: [{
    name, version: '1', description: 'Nested MCP fixture', risk: 'read', inputJsonSchema: inputSchema,
    outputJsonSchema: outputSchema,
    async execute() { return { ok: true }; },
  }] });
  const server = createModernMcpServer(runtime);
  const client = new Client({ name: 'canonical-test', version: '1' }, { versionNegotiation: { mode: 'auto' } });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  t.after(async () => { await client.close(); await server.close(); });
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  const tool = (await client.listTools()).tools.find(item => item.name === name)!;
  const request = tool.inputSchema.properties?.request as { properties?: Record<string, unknown> };
  assert.ok(request.properties?.items);
  assert.deepEqual(tool.outputSchema?.required, ['ok']);
  const invalid = await client.callTool({ name, arguments: { request: { items: [] } } });
  assert.equal(invalid.isError, true);
  assert.equal(authorizations, 0);
  const valid = await client.callTool({ name, arguments: validInput });
  assert.notEqual(valid.isError, true);
  assert.deepEqual(valid.structuredContent, { ok: true });
  assert.equal(authorizations, 1);
});
