'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { OperatorRuntime } = require('../../../dist/index.js');
const { createContributorModule } = require('../index.js');

test('external package registers and executes through a governed plan', async () => {
  let authorizations = 0;
  const host = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() {
    authorizations++;
    return { decision: 'allow' };
  } } });
  host.use(createContributorModule());
  const job = await host.executePlan({ version: '1.0', steps: [{ id: 'normalize',
    capability: 'contrib.text.normalizeWhitespace', input: { text: '  two\n spaces  ' } }] });
  assert.equal(job.status, 'completed');
  assert.deepEqual(job.result, { text: 'two spaces' });
  assert.equal(authorizations, 1);
  await host.dispose();
});

test('invalid input and denial do not enter the contributor capability', async () => {
  const host = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() {
    return { decision: 'deny' };
  } } });
  host.use(createContributorModule());
  await assert.rejects(() => host.executePlan({ version: '1.0', steps: [{ id: 'one',
    capability: 'contrib.text.normalizeWhitespace', input: { text: 3 } }] }));
  const job = await host.executePlan({ version: '1.0', steps: [{ id: 'one',
    capability: 'contrib.text.normalizeWhitespace', input: { text: 'value' } }] });
  assert.notEqual(job.status, 'completed');
  assert.equal(job.events.some(event => event.type === 'capability.started'), false);
  await host.dispose();
});
