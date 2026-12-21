'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const net = require('node:net');
const { OperatorRuntime } = require('../../../dist/index.js');
const { createSmtpProvider, createCommunicationModule } = require('../index.js');

function host(moduleDefinition, decision = 'allow') {
  const runtime = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision }; } } });
  runtime.use(moduleDefinition);
  return runtime;
}
function execute(runtime, capability, input) {
  return runtime.executePlan({ version: '1.0', steps: [{ id: 'one', capability, input }] });
}
async function localSmtp(t) {
  const messages = [];
  const server = net.createServer(socket => {
    let buffer = '';
    let dataMode = false;
    socket.write('220 local SMTP fixture\r\n');
    socket.on('data', bytes => {
      buffer += bytes.toString('utf8');
      while (true) {
        const end = buffer.indexOf('\r\n');
        if (end < 0) break;
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        if (dataMode) {
          if (line === '.') { dataMode = false; socket.write('250 queued\r\n'); }
          else messages.push(line);
        } else if (/^EHLO /i.test(line)) socket.write('250-local\r\n250 SIZE 1000000\r\n');
        else if (/^HELO /i.test(line)) socket.write('250 local\r\n');
        else if (/^MAIL FROM:/i.test(line) || /^RCPT TO:/i.test(line)) socket.write('250 accepted\r\n');
        else if (line === 'DATA') { dataMode = true; socket.write('354 go ahead\r\n'); }
        else if (line === 'QUIT') { socket.write('221 bye\r\n'); socket.end(); }
        else socket.write('250 ok\r\n');
      }
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  return { port: server.address().port, messages };
}

test('local SMTP protocol sends only after authorization', async t => {
  const smtpServer = await localSmtp(t);
  const smtp = createSmtpProvider({ host: '127.0.0.1', port: smtpServer.port, secure: false,
    from: 'sender@example.test', allowedRecipients: ['receiver@example.test'] });
  const moduleDefinition = createCommunicationModule({ smtp });
  assert.deepEqual(moduleDefinition.manifest.capabilities, ['communication.smtp.sendText']);
  const denied = host(moduleDefinition, 'deny');
  const input = { to: 'receiver@example.test', subject: 'Local test', text: 'Hello from fixture' };
  assert.equal((await execute(denied, 'communication.smtp.sendText', input)).status, 'failed');
  assert.equal(smtpServer.messages.length, 0);
  const allowed = host(createCommunicationModule({ smtp }));
  const job = await execute(allowed, 'communication.smtp.sendText', input);
  assert.equal(job.status, 'completed', job.steps[0].error);
  assert.deepEqual(job.result, { accepted: true });
  assert.ok(smtpServer.messages.some(line => line.includes('Hello from fixture')));
  const rejected = await execute(allowed, 'communication.smtp.sendText', { ...input, to: 'other@example.test' });
  assert.equal(rejected.status, 'failed');
  smtp.close(); await denied.dispose(); await allowed.dispose();
});

test('provider patterns have accurate manifests and denied calls have no effects', async () => {
  const calls = [];
  const provider = { async send(input) { calls.push(input); } };
  const moduleDefinition = createCommunicationModule({ slack: provider, teams: provider, sms: provider });
  assert.deepEqual(moduleDefinition.manifest.capabilities, [
    'communication.slack.postText', 'communication.teams.postText', 'communication.sms.sendText',
  ]);
  const denied = host(moduleDefinition, 'deny');
  for (const name of moduleDefinition.manifest.capabilities) {
    assert.equal((await execute(denied, name, { destination: 'test', text: 'hello' })).status, 'failed');
  }
  assert.equal(calls.length, 0);
  const allowed = host(createCommunicationModule({ slack: provider, teams: provider, sms: provider }));
  for (const name of moduleDefinition.manifest.capabilities) {
    assert.equal((await execute(allowed, name, { destination: 'test', text: 'hello' })).status, 'completed');
  }
  assert.equal(calls.length, 3);
  await denied.dispose(); await allowed.dispose();
});

test('invalid configuration and input are rejected', async () => {
  assert.throws(() => createCommunicationModule({}));
  assert.throws(() => createCommunicationModule({ slack: {} }));
  assert.throws(() => createSmtpProvider({ host: 'localhost', port: 25, secure: false,
    from: 'sender@example.test', allowedRecipients: ['receiver@example.test'], auth: { user: 'u', pass: 'p' } }));
  const runtime = host(createCommunicationModule({ sms: { async send() { assert.fail('must not send'); } } }));
  await assert.rejects(() => execute(runtime, 'communication.sms.sendText', { destination: 'x', text: '' }));
  await runtime.dispose();
});

test('SMTP address validation remains linear for adversarial input', () => {
  const repeatedAt = '!@'.repeat(50_000);
  const repeatedDot = '!.'.repeat(50_000);
  const base = { host: 'localhost', port: 25, secure: false,
    from: 'sender@example.test', allowedRecipients: ['receiver@example.test'] };
  const smtp = createSmtpProvider(base);
  assert.ok(smtp);
  assert.throws(() => createSmtpProvider({ ...base, from: repeatedAt }));
  assert.throws(() => createSmtpProvider({ ...base, allowedRecipients: [repeatedDot] }));
  smtp.close();
});

test('each communication adapter rejects dependency failure and late cancellation', async () => {
  const cases = [
    ['smtp', 'communication.smtp.sendText', { to: 'receiver@example.test', subject: 'Test', text: 'Hello' }],
    ['slack', 'communication.slack.postText', { destination: 'room', text: 'Hello' }],
    ['teams', 'communication.teams.postText', { destination: 'room', text: 'Hello' }],
    ['sms', 'communication.sms.sendText', { destination: 'number', text: 'Hello' }],
  ];
  for (const [kind, capability, input] of cases) {
    const rejecting = host(createCommunicationModule({ [kind]: {
      async send() { throw new Error('fixture provider unavailable'); },
    } }));
    const failed = await execute(rejecting, capability, input);
    assert.equal(failed.status, 'failed', capability);
    assert.match(failed.steps[0].error, /fixture provider unavailable/);
    assert.equal(failed.steps[0].result, undefined);
    await rejecting.dispose();

    for (const termination of ['cancel', 'deadline']) {
      let entered;
      let release;
      const started = new Promise(resolve => { entered = resolve; });
      const pending = new Promise(resolve => { release = resolve; });
      const runtime = host(createCommunicationModule({ [kind]: {
        async send() { entered(); await pending; throw new Error('late send failure'); },
      } }));
      const controller = new AbortController();
      const jobPromise = runtime.executePlan({ version: '1.0', steps: [{ id: 'one', capability, input }] },
        termination === 'cancel' ? { signal: controller.signal } : { timeoutMs: 250 });
      await started;
      if (termination === 'cancel') controller.abort();
      const job = await jobPromise;
      assert.equal(job.status, 'failed', capability);
      assert.equal(job.outcome, 'inconclusive');
      assert.equal(job.steps[0].result, undefined);
      release();
      await new Promise(resolve => setImmediate(resolve));
      await runtime.dispose();
    }
  }
});
