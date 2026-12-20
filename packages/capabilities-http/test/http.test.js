'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const http = require('node:http');
const { OperatorRuntime } = require('../../../dist/index.js');
const { createHttpModule } = require('../index.js');

async function fixture(t) {
  const calls = [];
  const server = http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    calls.push({ method: req.method, url: req.url, authorization: req.headers.authorization, body });
    if (req.url === '/redirect') { res.writeHead(302, { location: '/target' }); res.end(); return; }
    if (req.url === '/json') { res.setHeader('content-type', 'application/json'); res.end('{"ok":true}'); return; }
    if (req.url === '/bad-json') { res.end('{'); return; }
    if (req.url?.startsWith('/pages?')) {
      const page = new URL(req.url, 'http://local').searchParams.get('page');
      res.setHeader('content-type', 'application/json'); res.end(page === '1' ? '[{"id":1}]' : '[]'); return;
    }
    res.writeHead(200, { 'content-type': 'text/plain' }); res.end('ok');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  return { calls, origin: `http://127.0.0.1:${server.address().port}` };
}
function host(moduleDefinition, decision = 'allow') {
  const runtime = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision }; } } });
  runtime.use(moduleDefinition);
  return runtime;
}
function execute(runtime, capability, input) {
  return runtime.executePlan({ version: '1.0', steps: [{ id: 'one', capability, input }] });
}
test('real local HTTP operations, credentials and conservative risks', async t => {
  const { calls, origin } = await fixture(t);
  const moduleDefinition = createHttpModule({ allowedOrigins: [origin], headers: { authorization: 'Bearer secret' } });
  assert.deepEqual(moduleDefinition.manifest.capabilities, moduleDefinition.capabilities.map(item => item.name));
  const runtime = host(moduleDefinition);
  for (const [name, input, method] of [
    ['http.get', { url: `${origin}/read` }, 'GET'],
    ['http.postJson', { url: `${origin}/post`, json: '{"ok":true}' }, 'POST'],
    ['http.putJson', { url: `${origin}/put`, json: '{}' }, 'PUT'],
    ['http.patchJson', { url: `${origin}/patch`, json: '{}' }, 'PATCH'],
    ['http.delete', { url: `${origin}/delete` }, 'DELETE'],
    ['http.graphqlQuery', { url: `${origin}/graphql`, query: '{ status }' }, 'POST'],
  ]) {
    const job = await execute(runtime, name, input);
    assert.equal(job.status, 'completed', `${name}: ${job.steps[0].error}`);
    assert.deepEqual(job.result, { status: 200, body: 'ok' });
    assert.equal(calls.at(-1).method, method);
  }
  assert.equal(calls.length, 6);
  assert.ok(calls.every(call => call.authorization === 'Bearer secret'));
  assert.ok(!JSON.stringify(runtime.listCapabilities()).includes('Bearer secret'));
  assert.equal(runtime.describeCapability('http.graphqlQuery').risk, 'write');
  assert.equal(runtime.describeCapability('http.delete').risk, 'destructive');
  await runtime.dispose();
});
test('denial, invalid input, destination rejection and redirect make no unauthorized request', async t => {
  const { calls, origin } = await fixture(t);
  const denied = host(createHttpModule({ allowedOrigins: [origin] }), 'deny');
  const job = await execute(denied, 'http.postJson', { url: `${origin}/post`, json: '{}' });
  assert.equal(job.status, 'failed');
  assert.equal(calls.length, 0);
  await assert.rejects(() => execute(denied, 'http.postJson', { url: `${origin}/post` }));
  assert.equal(calls.length, 0);
  const allowed = host(createHttpModule({ allowedOrigins: [origin] }));
  assert.equal((await execute(allowed, 'http.get', { url: 'https://example.com/' })).status, 'failed');
  assert.equal(calls.length, 0);
  assert.equal((await execute(allowed, 'http.get', { url: `${origin}/redirect` })).status, 'failed');
  assert.equal(calls.length, 1);
  await denied.dispose(); await allowed.dispose();
});
test('configuration errors reject before registration', () => {
  assert.throws(() => createHttpModule({ allowedOrigins: [] }));
  assert.throws(() => createHttpModule({ allowedOrigins: ['file:///tmp/'] }));
  assert.throws(() => createHttpModule({ allowedOrigins: ['https://example.com/path'] }));
  assert.throws(() => createHttpModule({ allowedOrigins: ['https://example.com'], timeoutMs: 0 }));
});
test('timeout and response budget fail without publishing output', async t => {
  const server = http.createServer((req, res) => {
    if (req.url === '/slow') { setTimeout(() => res.end('late'), 100); return; }
    res.end('0123456789');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const runtime = host(createHttpModule({ allowedOrigins: [origin], timeoutMs: 20, maxResponseBytes: 5 }));
  for (const path of ['/slow', '/large']) {
    const job = await execute(runtime, 'http.get', { url: origin + path });
    assert.equal(job.status, 'failed');
    assert.equal(job.steps[0].result, undefined);
  }
  await runtime.dispose();
});
test('JSON validation and bounded page iteration use controlled destinations', async t => {
  const { calls, origin } = await fixture(t);
  const runtime = host(createHttpModule({ allowedOrigins: [origin] }));
  const json = await execute(runtime, 'http.getJson', { url: `${origin}/json` });
  assert.deepEqual(json.result, { status: 200, body: '{"ok":true}' });
  const pages = await execute(runtime, 'http.getPages', { url: `${origin}/pages`, startPage: 1, maxPages: 5 });
  assert.deepEqual(pages.result, { pages: ['[{"id":1}]'] });
  assert.deepEqual(calls.map(call => call.url), ['/json', '/pages?page=1', '/pages?page=2']);
  const bad = await execute(runtime, 'http.getJson', { url: `${origin}/bad-json` });
  assert.equal(bad.status, 'failed');
  await assert.rejects(() => execute(runtime, 'http.getPages', { url: `${origin}/pages`, startPage: 1, maxPages: 11 }));
  await runtime.dispose();
});

test('all HTTP operations fail closed when the transport rejects', async () => {
  const calls = [];
  const runtime = host(createHttpModule({ allowedOrigins: ['https://example.com'],
    fetch: async (_url, options) => { calls.push(options.method); throw new Error('fixture transport unavailable'); },
  }));
  const cases = [
    ['http.get', { url: 'https://example.com/read' }],
    ['http.getJson', { url: 'https://example.com/read' }],
    ['http.getPages', { url: 'https://example.com/read', startPage: 1, maxPages: 2 }],
    ['http.postJson', { url: 'https://example.com/write', json: '{}' }],
    ['http.putJson', { url: 'https://example.com/write', json: '{}' }],
    ['http.patchJson', { url: 'https://example.com/write', json: '{}' }],
    ['http.delete', { url: 'https://example.com/write' }],
    ['http.graphqlQuery', { url: 'https://example.com/write', query: '{ status }' }],
  ];
  for (const [capability, input] of cases) {
    const job = await execute(runtime, capability, input);
    assert.equal(job.status, 'failed', capability);
    assert.match(job.steps[0].error, /fixture transport unavailable/);
    assert.equal(job.steps[0].result, undefined);
  }
  assert.equal(calls.length, cases.length);
  await runtime.dispose();
});
