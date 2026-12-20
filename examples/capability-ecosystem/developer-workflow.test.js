'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const { test } = require('node:test');
const { OperatorRuntime } = require('../../dist/index.js');
const { createDocumentModule } = require('../../packages/capabilities-document');
const { createDeveloperModule } = require('../../packages/capabilities-developer');

test('developer workflow sends no issue or dispatch request before authorization', async () => {
  const requests = [];
  const server = http.createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    requests.push({ method: request.method, path: request.url, body });
    if (request.url.endsWith('/dispatches')) {
      response.writeHead(204);
      response.end();
    } else {
      response.writeHead(201, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ number: 12, html_url: 'https://github.com/team/repo/issues/12' }));
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}/`;
  const plan = { version: '2.0', steps: [
    { id: 'body', capability: 'document.template.render', input: {
      template: 'Review {{component}}', variables: { component: 'reports' },
    } },
    { id: 'issue', capability: 'developer.github.issueCreate', input: {
      owner: 'team', repository: 'repo', title: 'Review reports', body: { $ref: 'steps.body.result.text' },
    } },
    { id: 'dispatch', capability: 'developer.github.workflowDispatch', input: {
      owner: 'team', repository: 'repo', workflow: 'checks.yml', ref: 'main',
    } },
  ] };
  try {
    for (const allowed of [false, true]) {
      const host = new OperatorRuntime({ state: 'isolated', planVersions: ['2.0'], authorizer: {
        async authorize({ capability }) {
          return { decision: capability.risk === 'write' && !allowed ? 'deny' : 'allow' };
        },
      } });
      try {
        host.use(createDocumentModule());
        host.use(createDeveloperModule({ github: { baseUrl, token: 'fixture-token' }, allowLoopbackHttp: true }));
        const job = await host.executePlan(plan);
        assert.equal(job.status, allowed ? 'completed' : 'failed');
        assert.equal(requests.length, allowed ? 2 : 0);
      } finally {
        await host.dispose();
      }
    }
    assert.deepEqual(requests.map(item => item.method), ['POST', 'POST']);
    assert.deepEqual(requests.map(item => item.path), [
      '/repos/team/repo/issues', '/repos/team/repo/actions/workflows/checks.yml/dispatches',
    ]);
    assert.equal(JSON.parse(requests[0].body).body, 'Review reports');
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});
