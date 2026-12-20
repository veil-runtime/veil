'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createHash } = require('node:crypto');
const { OperatorRuntime } = require('../../../dist/index.js');
const { createSecurityModule } = require('../index.js');

function host(authorizer = { async authorize() { return { decision: 'allow' }; } }) {
  const runtime = new OperatorRuntime({ state: 'isolated', authorizer });
  runtime.use(createSecurityModule());
  return runtime;
}
const run = (runtime, capability, input) => runtime.executePlan({ version: '1.0', steps: [{ id: 'one', capability, input }] });

test('manifest and catalogue match all four canonical contracts', () => {
  const moduleDefinition = createSecurityModule();
  assert.deepEqual(moduleDefinition.manifest.capabilities, moduleDefinition.capabilities.map(item => item.name));
  assert.deepEqual(require('../catalogue.json').capabilities.map(item => item.name), moduleDefinition.manifest.capabilities);
  assert.ok(moduleDefinition.capabilities.every(item => item.inputJsonSchema && item.outputJsonSchema));
});

test('redaction, integrity verification, HTML text escaping and path validation', async () => {
  const runtime = host();
  const secret = 'Bearer abcdefghijklmnopqrstuvwxyz';
  assert.deepEqual((await run(runtime, 'security.text.redactKnownPatterns', { text: `${secret} a@example.org AKIA1234567890123456` })).result,
    { text: 'Bearer [REDACTED] [EMAIL_REDACTED] [AWS_KEY_REDACTED]' });
  const expectedSha256 = createHash('sha256').update('hello').digest('hex');
  assert.deepEqual((await run(runtime, 'security.digest.verifySha256', { text: 'hello', expectedSha256 })).result, { matches: true });
  assert.deepEqual((await run(runtime, 'security.digest.verifySha256', { text: 'other', expectedSha256 })).result, { matches: false });
  assert.equal((await run(runtime, 'security.digest.verifySha256', { text: 'hello', expectedSha256: 'x'.repeat(64) })).status, 'failed');
  assert.deepEqual((await run(runtime, 'security.html.escapeText', { text: `<a title="x">'&` })).result,
    { text: '&lt;a title=&quot;x&quot;&gt;&#39;&amp;' });
  assert.deepEqual((await run(runtime, 'security.path.validateRelative', { path: 'reports/2026/report.txt' })).result,
    { path: 'reports/2026/report.txt' });
  for (const candidate of ['../escape', '/absolute', 'a//b', 'a\\b', 'C:/drive']) {
    assert.equal((await run(runtime, 'security.path.validateRelative', { path: candidate })).status, 'failed');
  }
  await runtime.dispose();
  const configured = new OperatorRuntime({ state: 'isolated' });
  configured.use(createSecurityModule({ redactLiterals: ['SYNTHETIC_VALUE'] }));
  assert.equal(JSON.stringify(configured.describeCapability('security.text.redactKnownPatterns')).includes('SYNTHETIC_VALUE'), false);
  assert.deepEqual((await run(configured, 'security.text.redactKnownPatterns', { text: 'SYNTHETIC_VALUE' })).result, { text: '[REDACTED]' });
  await configured.dispose();
});

test('invalid input and authorization denial prevent operation execution', async () => {
  let authorizations = 0;
  const denied = host({ async authorize() { authorizations++; return { decision: 'deny' }; } });
  await assert.rejects(() => run(denied, 'security.html.escapeText', {}));
  assert.equal(authorizations, 0);
  const job = await run(denied, 'security.html.escapeText', { text: 'synthetic' });
  assert.notEqual(job.status, 'completed');
  assert.equal(authorizations, 1);
  await denied.dispose();
});
