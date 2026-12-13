import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { OperatorRuntime, type Capability } from '../src/index.js';
import { createModernMcpServer } from '../src/integrations/mcp/inbound/modern-mcp-adapter.js';
import { McpProvider } from '../src/integrations/mcp/outbound/mcp-provider.js';

test('modern MCP uses native discovery and governed execution', async t => {
  let authorizations = 0;
  let executions = 0;
  const runtime = new OperatorRuntime({ authorizer: {
    async authorize(context) {
      assert.equal(context.caller?.metadata?.transport, 'mcp');
      assert.equal(context.caller?.subject, undefined);
      authorizations += 1; return { decision: 'allow' };
    },
  } });
  const capability: Capability = {
    name: 'modern.echo', version: '1', description: 'Echo a value', risk: 'read',
    inputSchema: { value: { type: 'string', required: true, description: 'Value to echo' } },
    async execute(input) { executions += 1; return input; },
  };
  runtime.use({ manifest: { name: 'modern', version: '1', capabilities: [capability.name] },
    capabilities: [capability] });
  const server = createModernMcpServer(runtime);
  const client = new Client({ name: 'modern-test', version: '1' },
    { versionNegotiation: { mode: 'auto' } });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  t.after(async () => { await client.close(); await server.close(); });
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  assert.equal(client.getNegotiatedProtocolVersion(), '2025-11-25');

  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(tool => tool.name), ['modern.echo']);
  assert.deepEqual(tools[0].inputSchema.required, ['value']);
  const field = tools[0].inputSchema.properties?.value as { description?: string } | undefined;
  assert.equal(field?.description, 'Value to echo');
  assert.deepEqual([authorizations, executions], [0, 0]);

  const result = await client.callTool({ name: 'modern.echo', arguments: { value: 'hello' } });
  assert.notEqual(result.isError, true, JSON.stringify(result));
  assert.deepEqual(result.content, [{ type: 'text', text: JSON.stringify({ value: 'hello' }, null, 2) }]);
  assert.deepEqual([authorizations, executions], [1, 1]);
});

test('stdio host accepts the modern MCP revision', { timeout: 20_000 }, async t => {
  const client = new Client({ name: 'modern-stdio-test', version: '1' },
    { versionNegotiation: { mode: { pin: '2026-07-28' } } });
  const transport = new StdioClientTransport({ command: process.execPath,
    args: [join(__dirname, '../src/integrations/mcp/stdio-server.js')],
    cwd: process.cwd() });
  t.after(async () => { await client.close(); });
  await client.connect(transport);
  assert.equal(client.getNegotiatedProtocolVersion(), '2026-07-28');
  const { tools } = await client.listTools();
  assert.ok(tools.some(tool => tool.name === 'filesystem.file.read'));
});

test('outbound v2 provider invokes the modern stdio host', { timeout: 20_000 }, async () => {
  const provider = new McpProvider({ command: process.execPath,
    args: [join(__dirname, '../src/integrations/mcp/stdio-server.js')],
    cwd: process.cwd() });
  const result = await provider.callTool('filesystem.file.read', { path: 'README.md' });
  assert.ok(result && typeof result === 'object' && 'content' in result);
  assert.ok(Array.isArray(result.content));
});

test('modern MCP preserves its inventory and rejects invalid input before governance', async t => {
  let authorizations = 0;
  let executions = 0;
  const runtime = new OperatorRuntime({ authorizer: {
    async authorize() { authorizations++; return { decision: 'allow' }; },
  } });
  const name = 'modern.validation';
  runtime.use({ manifest: { name, version: '1', capabilities: [name] }, capabilities: [{
    name, version: '1', description: 'Validation fixture', risk: 'read',
    inputSchema: { value: { type: 'string', required: true, description: 'Required value' },
      count: { type: 'number', required: false, description: 'Optional count' } },
    async execute(input) { executions++; return input; },
  }] });
  const server = createModernMcpServer(runtime);
  const later = 'modern.validation.later';
  runtime.use({ manifest: { name: later, version: '1', capabilities: [later] }, capabilities: [{
    name: later, version: '1', description: 'Later fixture', risk: 'read',
    async execute() { executions++; },
  }] });
  const client = new Client({ name: 'modern-validation-test', version: '1' },
    { versionNegotiation: { mode: 'auto' } });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  t.after(async () => { await client.close(); await server.close(); });
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  const { tools } = await client.listTools();
  assert.ok(tools.some(tool => tool.name === name));
  assert.ok(!tools.some(tool => tool.name === later));
  const tool = tools.find(tool => tool.name === name)!;
  assert.deepEqual(tool.inputSchema.required, ['value']);
  assert.equal((tool.inputSchema.properties?.count as { type?: string }).type, 'number');

  for (const args of [{}, { value: 1 }, { value: 'ok', count: 'wrong' }]) {
    const response = await client.callTool({ name, arguments: args });
    assert.equal(response.isError, true);
  }
  assert.deepEqual([authorizations, executions], [0, 0]);
  const empty = await client.callTool({ name, arguments: { value: '' } });
  assert.equal(empty.isError, true);
  assert.equal((empty.structuredContent as { code?: string } | undefined)?.code,
    'PLAN_ADMISSION_REJECTED');
  assert.deepEqual((empty.structuredContent as { issues?: { code: string }[] } | undefined)?.issues?.map(issue => issue.code),
    ['REQUIRED_INPUT_MISSING']);
  assert.deepEqual([authorizations, executions], [0, 0]);
  const valid = await client.callTool({ name, arguments: { value: 'ok', count: 2 } });
  assert.notEqual(valid.isError, true);
  assert.deepEqual([authorizations, executions], [1, 1]);
});

test('outbound v2 provider reports remote tool failure and can reconnect', { timeout: 20_000 }, async () => {
  const provider = new McpProvider({ command: process.execPath,
    args: [join(__dirname, '../src/integrations/mcp/stdio-server.js')],
    cwd: process.cwd() });
  await assert.rejects(provider.callTool('filesystem.file.read', { path: '__veil_missing_file__' }),
    /MCP tool failed/);
  const result = await provider.callTool('filesystem.file.read', { path: 'README.md' });
  assert.ok(result && typeof result === 'object' && 'content' in result);
});

test('outbound v2 provider rejects a failed stdio connection', { timeout: 20_000 }, async () => {
  const provider = new McpProvider({ command: '__veil_missing_executable__' });
  await assert.rejects(provider.callTool('anything', {}));
});

test('modern MCP cannot turn a denied write into authority', async t => {
  let executions = 0;
  const runtime = new OperatorRuntime();
  const name = 'modern.denied.write';
  runtime.use({ manifest: { name, version: '1', capabilities: [name] }, capabilities: [{
    name, version: '1', description: 'Denied fixture', risk: 'write',
    inputSchema: { approved: { type: 'boolean', required: false, description: 'Untrusted data' } },
    async execute() { executions++; },
  }] });
  const server = createModernMcpServer(runtime);
  const client = new Client({ name: 'modern-denial-test', version: '1' },
    { versionNegotiation: { mode: 'auto' } });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  t.after(async () => { await client.close(); await server.close(); });
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  const response = await client.callTool({ name, arguments: { approved: true } });
  assert.equal(response.isError, true);
  assert.equal(executions, 0);
  const [job] = await runtime.listJobs({ capability: name });
  assert.equal(job.status, 'failed');
  assert.ok(job.events.some(event => event.type === 'capability.denied'));
  assert.ok(!job.events.some(event => event.type === 'capability.started'));
});

test('modern MCP cancellation reaches runtime supervision before capability entry', async t => {
  let enterAuthorization!: () => void;
  const entered = new Promise<void>(resolve => { enterAuthorization = resolve; });
  let releaseAuthorization!: () => void;
  const release = new Promise<void>(resolve => { releaseAuthorization = resolve; });
  let executions = 0;
  const runtime = new OperatorRuntime({ authorizer: { async authorize() {
    enterAuthorization(); await release; return { decision: 'allow' };
  } } });
  const name = 'modern.cancel';
  runtime.use({ manifest: { name, version: '1', capabilities: [name] }, capabilities: [{
    name, version: '1', description: 'Cancellation fixture', risk: 'read',
    async execute() { executions++; return { ok: true }; },
  }] });
  const server = createModernMcpServer(runtime);
  const client = new Client({ name: 'modern-cancellation-test', version: '1' },
    { versionNegotiation: { mode: 'auto' } });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  t.after(async () => { releaseAuthorization(); await client.close(); await server.close(); });
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  const controller = new AbortController();
  const call = client.callTool({ name, arguments: {} }, { signal: controller.signal });
  await entered;
  controller.abort();
  await assert.rejects(call);
  releaseAuthorization();
  const [job] = await runtime.listJobs({ capability: name });
  assert.equal(job.status, 'failed');
  assert.equal(executions, 0);
});

test('descriptor resources require an explicit bounded allowlist and never execute', async t => {
  let executions = 0;
  const runtime = new OperatorRuntime({ state: 'isolated' });
  const name = 'resource.echo';
  runtime.use({ manifest: { name, version: '1', capabilities: [name] }, capabilities: [{
    name, version: '1', description: 'Read-only descriptor', risk: 'write',
    inputJsonSchema: { type: 'object', properties: { value: { type: 'string' } } },
    async execute() { executions++; },
  }] });
  assert.throws(() => createModernMcpServer(runtime, { resourceCapabilities: ['unknown'] }), /not exposed/);
  assert.throws(() => createModernMcpServer(runtime, { resourceCapabilities: [name, name] }), /allowlist/);
  const server = createModernMcpServer(runtime, { resourceCapabilities: [name] });
  const client = new Client({ name: 'resource-test', version: '1' },
    { versionNegotiation: { mode: 'auto' } });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  t.after(async () => { await client.close(); await server.close(); runtime.dispose(); });
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  const { resources } = await client.listResources();
  assert.deepEqual(resources.map(resource => resource.name), [name]);
  const read = await client.readResource({ uri: resources[0].uri });
  const content = read.contents[0];
  assert.equal(content.mimeType, 'application/json');
  assert.deepEqual(JSON.parse('text' in content ? content.text : ''), runtime.describeCapability(name));
  assert.equal(executions, 0);
});

test('opt-in descriptor resource remains readable on modern protocol revision', async t => {
  const client = new Client({ name: 'resource-modern-test', version: '1' },
    { versionNegotiation: { mode: { pin: '2026-07-28' } } });
  const transport = new StdioClientTransport({ command: process.execPath,
    args: [join(__dirname, '../src/integrations/mcp/stdio-server.js')],
    cwd: process.cwd(),
    env: { ...process.env, VEIL_MCP_RESOURCE_CAPABILITIES: '["filesystem.file.read"]' } as Record<string, string> });
  t.after(async () => { await client.close(); });
  await client.connect(transport);
  const { resources } = await client.listResources();
  assert.deepEqual(resources.map(resource => resource.name), ['filesystem.file.read']);
  const result = await client.readResource({ uri: resources[0].uri });
  assert.equal(result.contents[0].mimeType, 'application/json');
  assert.equal(JSON.parse('text' in result.contents[0] ? result.contents[0].text : '').name,
    'filesystem.file.read');
});
