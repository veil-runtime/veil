import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Client as LegacyClient } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport as LegacyTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { Client as ModernClient, InMemoryTransport as ModernTransport } from '@modelcontextprotocol/client';
import { McpAdapter, OperatorRuntime, type Job } from '../src/index.js';
import { createModernMcpServer } from '../src/integrations/mcp/inbound/modern-mcp-adapter.js';
import { projectMcpToolError } from '../src/integrations/mcp/inbound/mcp-adapter.js';

const secret = 'credential=do-not-disclose /internal/private/path';

function runtimeWithFailures() {
  const runtime = new OperatorRuntime({ state: 'isolated', authorizer: {
    async authorize(context) {
      return context.capability.risk === 'write'
        ? { decision: 'deny' as const, reason: `denied ${secret}` }
        : { decision: 'allow' as const };
    },
  } });
  runtime.use({ manifest: { name: 'safety', version: '1',
    capabilities: ['safety.provider', 'safety.denied', 'safety.schema'] }, capabilities: [{
      name: 'safety.provider', version: '1', description: 'Provider failure fixture', risk: 'read',
      async execute() { throw new Error(`provider ${secret}`); },
    }, {
      name: 'safety.denied', version: '1', description: 'Denial fixture', risk: 'write',
      async execute() { assert.fail('Denied capability entered'); },
    }, {
      name: 'safety.schema', version: '1', description: 'Input validation fixture', risk: 'read',
      inputSchema: { count: { type: 'number', required: true, description: 'Count' } },
      async execute() { assert.fail('Invalid input entered'); },
    }] });
  return runtime;
}

function assertSafe(result: unknown, code: string) {
  const wire = JSON.stringify(result);
  assert.doesNotMatch(wire, /do-not-disclose|internal\/private|credential=/);
  assert.equal((result as { isError?: boolean }).isError, true);
  assert.equal((result as { structuredContent?: { code: string } }).structuredContent?.code, code);
  assert.match(wire, /Check the Job|not authorized/);
}

function runtimeWithInternalFailure() {
  class BrokenRuntime extends OperatorRuntime {
    override async executePlan(): Promise<Job> { throw new Error(secret); }
  }
  const runtime = new BrokenRuntime({ state: 'isolated' });
  runtime.use({ manifest: { name: 'internal', version: '1', capabilities: ['safety.internal'] },
    capabilities: [{ name: 'safety.internal', version: '1', description: 'Internal failure fixture',
      risk: 'read', async execute() { assert.fail('Unexpected capability entry'); } }] });
  return runtime;
}

test('legacy inbound MCP discloses safe tool errors while retaining internal diagnostics', async t => {
  const runtime = runtimeWithFailures();
  const adapter = new McpAdapter(runtime);
  const client = new LegacyClient({ name: 'error-safety-legacy', version: '1' });
  const [clientTransport, serverTransport] = LegacyTransport.createLinkedPair();
  t.after(async () => { await client.close(); await adapter.server.close(); runtime.dispose(); });
  await adapter.server.connect(serverTransport);
  await client.connect(clientTransport);
  assertSafe(await client.callTool({ name: 'safety.provider', arguments: {} }), 'CAPABILITY_FAILED');
  assertSafe(await client.callTool({ name: 'safety.denied', arguments: {} }), 'EXECUTION_DENIED');
  assert.doesNotMatch(JSON.stringify(await client.callTool({ name: 'safety.schema',
    arguments: { count: secret } })), /do-not-disclose|internal\/private|credential=/);
  const [provider] = await runtime.listJobs({ capability: 'safety.provider' });
  assert.match(provider.error ?? '', /do-not-disclose/);
});

test('modern inbound MCP discloses the same safe tool errors', async t => {
  const runtime = runtimeWithFailures();
  const server = createModernMcpServer(runtime);
  const client = new ModernClient({ name: 'error-safety-modern', version: '1' },
    { versionNegotiation: { mode: 'auto' } });
  const [clientTransport, serverTransport] = ModernTransport.createLinkedPair();
  t.after(async () => { await client.close(); await server.close(); runtime.dispose(); });
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  assertSafe(await client.callTool({ name: 'safety.provider', arguments: {} }), 'CAPABILITY_FAILED');
  assertSafe(await client.callTool({ name: 'safety.denied', arguments: {} }), 'EXECUTION_DENIED');
  assert.doesNotMatch(JSON.stringify(await client.callTool({ name: 'safety.schema',
    arguments: { count: secret } })), /do-not-disclose|internal\/private|credential=/);
});

test('unknown internal exceptions receive no diagnostic text', () => {
  const projected = projectMcpToolError({ error: new Error(secret) });
  assert.equal(projected.structuredContent.code, 'INTERNAL_ERROR');
  assert.doesNotMatch(JSON.stringify(projected), /do-not-disclose|internal\/private|credential=/);
});

test('both inbound adapters project unexpected runtime failures as generic tool errors', async t => {
  const legacyRuntime = runtimeWithInternalFailure();
  const legacy = new McpAdapter(legacyRuntime);
  const legacyClient = new LegacyClient({ name: 'internal-legacy', version: '1' });
  const [legacyClientTransport, legacyServerTransport] = LegacyTransport.createLinkedPair();
  t.after(async () => { await legacyClient.close(); await legacy.server.close(); legacyRuntime.dispose(); });
  await legacy.server.connect(legacyServerTransport);
  await legacyClient.connect(legacyClientTransport);
  const legacyResult = await legacyClient.callTool({ name: 'safety.internal', arguments: {} });
  assert.equal((legacyResult.structuredContent as { code?: string } | undefined)?.code, 'INTERNAL_ERROR');
  assert.doesNotMatch(JSON.stringify(legacyResult), /do-not-disclose|internal\/private|credential=/);

  const modernRuntime = runtimeWithInternalFailure();
  const modern = createModernMcpServer(modernRuntime);
  const modernClient = new ModernClient({ name: 'internal-modern', version: '1' },
    { versionNegotiation: { mode: 'auto' } });
  const [modernClientTransport, modernServerTransport] = ModernTransport.createLinkedPair();
  t.after(async () => { await modernClient.close(); await modern.close(); modernRuntime.dispose(); });
  await modern.connect(modernServerTransport);
  await modernClient.connect(modernClientTransport);
  const modernResult = await modernClient.callTool({ name: 'safety.internal', arguments: {} });
  assert.equal((modernResult.structuredContent as { code?: string } | undefined)?.code, 'INTERNAL_ERROR');
  assert.doesNotMatch(JSON.stringify(modernResult), /do-not-disclose|internal\/private|credential=/);
});
