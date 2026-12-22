'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { OperatorRuntime } = require('../../dist/index.js');
const { createDocumentModule } = require('../../packages/capabilities-document');
const { createCommunicationModule } = require('../../packages/capabilities-communication');

test('report composition requires host authorization before a notification provider is invoked', async () => {
  const sent = [];
  const provider = { async send(message) { sent.push(message); } };
  const plan = { version: '2.0', steps: [
    { id: 'report', capability: 'document.html.report', input: {
      title: 'Daily report', sections: [{ heading: 'Status', body: 'Ready' }],
    } },
    { id: 'notify', capability: 'communication.sms.sendText', input: {
      destination: 'fixture-recipient', text: { $ref: 'steps.report.result.html' },
    } },
  ] };
  for (const allowed of [false, true]) {
    const host = new OperatorRuntime({ state: 'isolated', planVersions: ['2.0'], authorizer: {
      async authorize({ capability }) {
        return { decision: capability.name === 'communication.sms.sendText' && !allowed ? 'deny' : 'allow' };
      },
    } });
    try {
      host.use(createDocumentModule());
      host.use(createCommunicationModule({ sms: provider }));
      const job = await host.executePlan(plan);
      assert.equal(job.status, allowed ? 'completed' : 'failed');
      assert.equal(sent.length, allowed ? 1 : 0);
      if (allowed) {
        assert.equal(sent[0].destination, 'fixture-recipient');
        assert.match(sent[0].text, /Daily report/);
      }
    } finally {
      await host.dispose();
    }
  }
});
