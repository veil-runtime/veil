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
