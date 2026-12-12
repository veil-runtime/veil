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
    async authorize() { authorizations += 1; return { decision: 'allow' }; },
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
  assert.notEqual(result.isError, true);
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
