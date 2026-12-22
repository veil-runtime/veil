'use strict';
const assert = require('node:assert/strict'); const { test } = require('node:test');
const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
const { execFileSync } = require('node:child_process'); const http = require('node:http');
const { OperatorRuntime } = require('../../../dist/index.js');
const { createDeveloperModule } = require('../index.js');
function host(moduleDefinition, decision = 'allow') {
  const runtime = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision }; } } });
  runtime.use(moduleDefinition); return runtime;
}
function execute(runtime, capability, input = {}) { return runtime.executePlan({ version: '1.0', steps: [{ id: 'one', capability, input }] }); }
test('fixed Git inspection reads a temporary repository', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'veil-dev-git-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-C', dir, ...args], { stdio: 'ignore' });
  git('init', '-q'); git('config', 'user.email', 'test@example.com'); git('config', 'user.name', 'Tester');
  fs.writeFileSync(path.join(dir, 'README'), 'test'); git('add', 'README'); git('commit', '-qm', 'initial');
  const runtime = host(createDeveloperModule({ repositoryPath: dir }));
  assert.equal((await execute(runtime, 'developer.git.branch')).status, 'completed');
  assert.equal((await execute(runtime, 'developer.git.commit')).result.subject, 'initial');
  assert.deepEqual((await execute(runtime, 'developer.git.status')).result, { entries: [] });
  await runtime.dispose();
});
test('local service metadata reads and denied operations make no requests', async t => {
  const calls = [];
  const server = http.createServer((req, res) => {
    calls.push({ url: req.url, authorization: req.headers.authorization });
    res.setHeader('content-type', 'application/json');
    if (req.url.startsWith('/repos/')) res.end(JSON.stringify({ name: 'repo', full_name: 'team/repo', default_branch: 'main' }));
    else if (req.url.startsWith('/api/v4/')) res.end(JSON.stringify({ name: 'repo', path_with_namespace: 'team/repo', default_branch: 'main' }));
    else res.end(JSON.stringify({ key: 'A-1', fields: { summary: 'Issue', status: { name: 'Open' } } }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const baseUrl = `http://127.0.0.1:${server.address().port}/`;
  const moduleDefinition = createDeveloperModule({ github: { baseUrl, token: 'secret' }, gitlab: { baseUrl }, jira: { baseUrl }, allowLoopbackHttp: true });
  const denied = host(moduleDefinition, 'deny');
  assert.equal((await execute(denied, 'developer.github.repository', { owner: 'team', repository: 'repo' })).status, 'failed');
  assert.equal(calls.length, 0); await denied.dispose();
  const runtime = host(createDeveloperModule({ github: { baseUrl, token: 'secret' }, gitlab: { baseUrl }, jira: { baseUrl }, allowLoopbackHttp: true }));
  assert.equal((await execute(runtime, 'developer.github.repository', { owner: 'team', repository: 'repo' })).result.fullName, 'team/repo');
  assert.equal((await execute(runtime, 'developer.gitlab.project', { project: 'team/repo' })).result.defaultBranch, 'main');
  assert.equal((await execute(runtime, 'developer.jira.issue', { key: 'A-1' })).result.status, 'Open');
  assert.equal(calls.length, 3);
  assert.ok(!JSON.stringify(runtime.listCapabilities()).includes('secret'));
  await runtime.dispose();
});
test('GitHub PR and workflow reads plus authorized mutations use fixed API paths', async t => {
  const calls = [];
  const server = http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    calls.push({ method: req.method, url: req.url, body, authorization: req.headers.authorization });
    if (req.url.endsWith('/dispatches')) { res.writeHead(204); res.end(); return; }
    res.setHeader('content-type', 'application/json');
    if (req.url.endsWith('/pulls/4')) res.end(JSON.stringify({ number: 4, title: 'Fix', state: 'open', html_url: 'https://github.com/team/repo/pull/4' }));
    else if (req.url.endsWith('/workflows/check.yml')) res.end(JSON.stringify({ id: 7, name: 'Check', state: 'active' }));
    else res.end(JSON.stringify({ number: 9, html_url: 'https://github.com/team/repo/issues/9' }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const baseUrl = `http://127.0.0.1:${server.address().port}/`;
  const makeModule = () => createDeveloperModule({ github: { baseUrl, token: 'secret' }, allowLoopbackHttp: true });
  const denied = host(makeModule(), 'deny');
  assert.equal((await execute(denied, 'developer.github.issueCreate', { owner: 'team', repository: 'repo', title: 'Issue', body: '' })).status, 'failed');
  assert.equal((await execute(denied, 'developer.github.workflowDispatch', { owner: 'team', repository: 'repo', workflow: 'check.yml', ref: 'main' })).status, 'failed');
  assert.equal(calls.length, 0); await denied.dispose();
  const runtime = host(makeModule());
  assert.equal((await execute(runtime, 'developer.github.pullRequest', { owner: 'team', repository: 'repo', number: 4 })).result.title, 'Fix');
  assert.equal((await execute(runtime, 'developer.github.workflow', { owner: 'team', repository: 'repo', workflow: 'check.yml' })).result.state, 'active');
  assert.equal((await execute(runtime, 'developer.github.issueCreate', { owner: 'team', repository: 'repo', title: 'Issue', body: 'Details' })).result.number, 9);
  assert.deepEqual((await execute(runtime, 'developer.github.workflowDispatch', { owner: 'team', repository: 'repo', workflow: 'check.yml', ref: 'main' })).result, { accepted: true });
  assert.deepEqual(calls.map(call => call.method), ['GET', 'GET', 'POST', 'POST']);
  assert.equal(calls[2].url, '/repos/team/repo/issues');
  assert.equal(calls[3].url, '/repos/team/repo/actions/workflows/check.yml/dispatches');
  assert.equal(runtime.describeCapability('developer.github.issueCreate').risk, 'write');
  assert.equal(runtime.describeCapability('developer.github.workflowDispatch').risk, 'write');
  assert.ok(calls.every(call => call.authorization === 'Bearer secret'));
  await runtime.dispose();
});
test('loopback HTTP accepts localhost only when resolution stays on loopback', async t => {
  assert.throws(() => createDeveloperModule({ github: { baseUrl: 'http://localhost/' } }), /loopback HTTP/);
  assert.doesNotThrow(() => createDeveloperModule({ github: { baseUrl: 'http://127.0.0.1/' }, allowLoopbackHttp: true }));
  assert.doesNotThrow(() => createDeveloperModule({ github: { baseUrl: 'http://[::1]/' }, allowLoopbackHttp: true }));
  assert.doesNotThrow(() => createDeveloperModule({ github: { baseUrl: 'http://localhost/' }, allowLoopbackHttp: true }));
  const calls = [];
  const server = http.createServer((req, res) => {
    calls.push({ host: req.headers.host, url: req.url });
    if (req.url === '/redirect') { res.writeHead(302, { location: 'http://example.com/' }); res.end(); return; }
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ name: 'repo', full_name: 'team/repo', default_branch: 'main' }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const port = server.address().port;
  const runtime = host(createDeveloperModule({ github: { baseUrl: `http://localhost:${port}/` }, allowLoopbackHttp: true }));
  assert.equal((await execute(runtime, 'developer.github.repository', { owner: 'team', repository: 'repo' })).result.fullName, 'team/repo');
  assert.match(calls[0].host, /^(localhost|127\.0\.0\.1|\[::1\]):/);
  await runtime.dispose();
  const rebound = host(createDeveloperModule({ github: { baseUrl: `http://localhost:${port}/` }, allowLoopbackHttp: true,
    lookup: async () => [{ address: '8.8.8.8', family: 4 }] }));
  const escaped = await execute(rebound, 'developer.github.repository', { owner: 'team', repository: 'repo' });
  assert.equal(escaped.status, 'failed');
  assert.match(escaped.steps[0].error, /loopback/);
  await rebound.dispose();
  const redirectServer = http.createServer((req, res) => { res.writeHead(302, { location: 'http://example.com/' }); res.end(); });
  await new Promise(resolve => redirectServer.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => redirectServer.close(resolve)));
  const redirect = host(createDeveloperModule({
    github: { baseUrl: `http://127.0.0.1:${redirectServer.address().port}/` }, allowLoopbackHttp: true,
  }));
  const redirected = await execute(redirect, 'developer.github.repository', { owner: 'team', repository: 'repo' });
  assert.equal(redirected.status, 'failed');
  assert.match(redirected.steps[0].error, /redirect/);
  await redirect.dispose();
});
test('failed developer-service response releases its body', async () => {
  let cancelled = 0;
  const runtime = host(createDeveloperModule({ github: { baseUrl: 'https://example.com/' },
    fetch: async () => ({ status: 503, ok: false, body: { async cancel() { cancelled++; } } }),
  }));
  const job = await execute(runtime, 'developer.github.repository', { owner: 'team', repository: 'repo' });
  assert.equal(job.status, 'failed');
  assert.match(job.steps[0].error, /HTTP 503/);
  assert.equal(job.steps[0].result, undefined);
  assert.equal(cancelled, 1);
  await runtime.dispose();
});
test('malformed and late developer-service responses release their bodies', async () => {
  let malformedCancelled = 0;
  const malformed = host(createDeveloperModule({ github: { baseUrl: 'https://example.com/' },
    fetch: async () => ({ status: 'bad', ok: true, body: { async cancel() { malformedCancelled++; } } }),
  }));
  const invalid = await execute(malformed, 'developer.github.repository', { owner: 'team', repository: 'repo' });
  assert.equal(invalid.status, 'failed');
  assert.match(invalid.steps[0].error, /Invalid service response/);
  assert.equal(malformedCancelled, 1);
  await malformed.dispose();

  let entered;
  let release;
  let lateCancelled = 0;
  const started = new Promise(resolve => { entered = resolve; });
  const pending = new Promise(resolve => { release = resolve; });
  const runtime = host(createDeveloperModule({ github: { baseUrl: 'https://example.com/' },
    fetch: async () => { entered(); await pending; return { status: 200, ok: true,
      body: { async cancel() { lateCancelled++; } } }; },
  }));
  let settle;
  const settled = new Promise(resolve => { settle = resolve; });
  runtime.subscribeLifecycle('work.settled', settle);
  const controller = new AbortController();
  const running = runtime.executePlan({ version: '1.0', steps: [{ id: 'one',
    capability: 'developer.github.repository', input: { owner: 'team', repository: 'repo' } }] },
  { signal: controller.signal });
  await started;
  controller.abort();
  const cancelled = await running;
  assert.equal(cancelled.outcome, 'inconclusive');
  assert.equal(cancelled.result, undefined);
  assert.throws(() => runtime.dispose(), /active work/);
  release();
  await settled;
  assert.equal(lateCancelled, 1);
  runtime.dispose();
});
test('local authenticated mutation service separates accepted effects from rejection', async t => {
  const effects = [];
  const server = http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    const token = req.headers.authorization;
    if (token === 'Bearer missing') { res.writeHead(401); res.end('{}'); return; }
    if (token === 'Bearer denied') { res.writeHead(403); res.end('{}'); return; }
    if (token === 'Bearer malformed') { res.writeHead(200); res.end('{'); return; }
    effects.push({ method: req.method, url: req.url, body });
    if (req.url.endsWith('/dispatches')) { res.writeHead(204); res.end(); return; }
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ number: 12, html_url: 'https://example.test/issues/12' }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const baseUrl = `http://127.0.0.1:${server.address().port}/`;
  const cases = [
    ['developer.github.issueCreate', { owner: 'team', repository: 'repo', title: 'Fixture', body: 'text' }],
    ['developer.github.workflowDispatch', { owner: 'team', repository: 'repo', workflow: 'ci.yml', ref: 'main' }],
  ];
  for (const [capability, input] of cases) for (const token of ['missing', 'denied', 'good']) {
    const runtime = host(createDeveloperModule({ github: { baseUrl, token }, allowLoopbackHttp: true }));
    const before = effects.length;
    const job = await execute(runtime, capability, input);
    assert.equal(job.status, token === 'good' ? 'completed' : 'failed', `${capability}: ${token}`);
    assert.equal(effects.length, before + (token === 'good' ? 1 : 0));
    await runtime.dispose();
  }
  const malformed = host(createDeveloperModule({ github: { baseUrl, token: 'malformed' }, allowLoopbackHttp: true }));
  const before = effects.length;
  const bad = await execute(malformed, cases[0][0], cases[0][1]);
  assert.equal(bad.status, 'failed');
  assert.equal(bad.steps[0].result, undefined);
  assert.equal(effects.length, before);
  await malformed.dispose();
});
test('every developer operation fails closed when its dependency fails', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'veil-dev-no-git-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const gitRuntime = host(createDeveloperModule({ repositoryPath: directory }));
  for (const capability of ['developer.git.branch', 'developer.git.commit', 'developer.git.status']) {
    const job = await execute(gitRuntime, capability);
    assert.equal(job.status, 'failed', capability);
    assert.equal(job.steps[0].result, undefined);
  }
  await gitRuntime.dispose();

  const cases = [
    ['developer.github.repository', { owner: 'team', repository: 'repo' }],
    ['developer.gitlab.project', { project: 'team/repo' }],
    ['developer.jira.issue', { key: 'A-1' }],
    ['developer.github.pullRequest', { owner: 'team', repository: 'repo', number: 1 }],
    ['developer.github.workflow', { owner: 'team', repository: 'repo', workflow: 'check.yml' }],
    ['developer.github.issueCreate', { owner: 'team', repository: 'repo', title: 'Issue', body: '' }],
    ['developer.github.workflowDispatch', { owner: 'team', repository: 'repo', workflow: 'check.yml', ref: 'main' }],
  ];
  const services = { github: { baseUrl: 'https://example.com/' }, gitlab: { baseUrl: 'https://example.com/' },
    jira: { baseUrl: 'https://example.com/' } };
  for (const [capability, input] of cases) {
    const rejecting = host(createDeveloperModule({ ...services,
      fetch: async () => { throw new Error('fixture service unavailable'); },
    }));
    const failed = await execute(rejecting, capability, input);
    assert.equal(failed.status, 'failed', capability);
    assert.match(failed.steps[0].error, /fixture service unavailable/);
    assert.equal(failed.steps[0].result, undefined);
    await rejecting.dispose();

    for (const termination of ['cancel', 'deadline']) {
      let entered;
      let release;
      const started = new Promise(resolve => { entered = resolve; });
      const pending = new Promise(resolve => { release = resolve; });
      const delayed = host(createDeveloperModule({ ...services,
        fetch: async () => { entered(); await pending; throw new Error('late service failure'); },
      }));
      const plan = { version: '1.0', steps: [{ id: 'one', capability, input }] };
      const controller = new AbortController();
      const jobPromise = delayed.executePlan(plan, termination === 'cancel'
        ? { signal: controller.signal } : { timeoutMs: 250 });
      await started;
      if (termination === 'cancel') controller.abort();
      const job = await jobPromise;
      assert.equal(job.status, 'failed', capability);
      assert.equal(job.outcome, 'inconclusive');
      assert.equal(job.steps[0].result, undefined);
      release();
      await new Promise(resolve => setImmediate(resolve));
      await delayed.dispose();
    }
  }
});
