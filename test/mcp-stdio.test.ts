import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { test } from 'node:test';
import { JSONRPCMessageSchema, LATEST_PROTOCOL_VERSION } from '@modelcontextprotocol/sdk/types.js';
import Database from 'better-sqlite3';

test('actual stdio host reserves stdout for MCP and retains default execution diagnostics', {
  timeout: 20_000,
}, async t => {
  const directory = mkdtempSync(join(tmpdir(), 'veil-mcp-stdio-'));
  const env = { ...process.env };
  // Exercise the host defaults, with filesystem and SQLite effects confined to the fixture cwd.
  delete env.JOB_STORE;
  delete env.OPERATOR_FILES_ROOT;
  delete env.NODE_TEST_CONTEXT;
  writeFileSync(join(directory, 'fixture.txt'), 'stdio fixture');
  // Launch the actual entrypoint compiled by the core test build, without a fixture server.
  const child = spawn(process.execPath, [
    join(__dirname, '../src/integrations/mcp/stdio-server.js'),
  ], { cwd: directory, env, stdio: ['pipe', 'pipe', 'pipe'] });
  const closed = once(child, 'close');
  t.after(async () => {
    child.kill();
    await closed;
    rmSync(directory, { recursive: true, force: true });
  });
  let stderr = '';
  child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; });
  const stdout: string[] = [];
  const pending = new Map<number, {
    resolve: (message: Record<string, any>) => void;
    reject: (error: Error) => void;
  }>();
  let contamination: Error | undefined;
  createInterface({ input: child.stdout }).on('line', line => {
    stdout.push(line);
    try {
      const message = JSONRPCMessageSchema.parse(JSON.parse(line));
      if ('id' in message && typeof message.id === 'number') {
        pending.get(message.id)?.resolve(message);
        pending.delete(message.id);
      }
    } catch {
      contamination = new Error(`Non-protocol stdout: ${line}`);
      for (const request of pending.values()) request.reject(contamination);
    }
  });
  child.on('exit', (code, signal) => {
    for (const request of pending.values()) request.reject(new Error(
      `Stdio host exited (${code}, ${signal}): ${stderr}; stdout: ${stdout.join('\n')}`,
    ));
  });
  let nextId = 0;
  const request = (method: string, params?: Record<string, unknown>) => {
    if (contamination) return Promise.reject(contamination);
    const id = ++nextId;
    return new Promise<Record<string, any>>((resolveRequest, reject) => {
      pending.set(id, { resolve: resolveRequest, reject });
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });
  };
  const initialized = await request('initialize', {
    protocolVersion: LATEST_PROTOCOL_VERSION, capabilities: {},
    clientInfo: { name: 'veil-stdio-test', version: '1' },
  });
  assert.equal(initialized.result.serverInfo.name, 'veil');
  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
  const inventory = await request('tools/list');
  assert.ok(inventory.result.tools.some((tool: { name: string }) => tool.name === 'filesystem.file.read'));
  const response = await request('tools/call', {
    name: 'filesystem.file.read', arguments: { path: 'fixture.txt' },
  });
  assert.notEqual(response.result.isError, true);
  assert.equal(JSON.parse(response.result.content[0].text).content, 'stdio fixture');
  const failure = await request('tools/call', {
    name: 'filesystem.file.read', arguments: { path: 'missing.txt' },
  });
  assert.equal(failure.result.isError, true);
  assert.deepEqual((await request('ping')).result, {});
  child.kill();
  await closed;
  assert.equal(contamination, undefined);
  assert.equal(stdout.length, 5);
  for (const line of stdout) assert.ok(JSONRPCMessageSchema.safeParse(JSON.parse(line)).success);
  const logs = stderr.split('\n').filter(line => line.startsWith('{')).map(line => JSON.parse(line));
  assert.ok(logs.some(log => log.type === 'execution_log' && log.level === 'info'
    && log.message === 'Filesystem file read completed'));
  const db = new Database(join(directory, 'data/operator.db'), { readonly: true });
  try {
    assert.ok(db.prepare('SELECT 1 FROM execution_logs WHERE message = ?')
      .get('Filesystem file read completed'), 'default SQLite logging remains enabled');
  } finally {
    db.close();
  }
});
