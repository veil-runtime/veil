// Package-owned qualification for the constrained Linux isolation profile.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';

const requireFromRoot = createRequire(resolve(process.cwd(), 'package.json'));
const { createIsolationProvider } = requireFromRoot('./packages/runtime-isolation/index.js') as any;

test('Linux isolation profile uses fixed command, bounded JSON IPC and OS limits', async () => {
  const provider = createIsolationProvider({ command: '/bin/cat', cwd: process.cwd(), environment: { VEIL_FIXTURE: '1' }, maxMessageBytes: 4096 });
  assert.equal(provider.profile.platform, 'linux');
  assert.equal(provider.profile.network, 'host');
  assert.equal((await provider.run({ value: 'ok' })).value, 'ok');
  await assert.rejects(() => provider.run('x'.repeat(5000)), /message limit/);
});

test('isolation refuses unsupported boundaries rather than falling back', () => {
  assert.throws(() => createIsolationProvider({ command: '/bin/cat', filesystem: 'root' }), /filesystem/);
  assert.throws(() => createIsolationProvider({ command: '/bin/cat', prlimitPath: '/missing/prlimit' }), /resource limit/);
});
