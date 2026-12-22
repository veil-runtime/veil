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

test('isolation timeout kills spawned descendants', async () => {
  const { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = mkdtempSync(join(tmpdir(), 'veil-iso-'));
  const marker = join(dir, 'descendant.pid');
  const script = join(dir, 'child.py');
  writeFileSync(script, [
    'import subprocess, time, sys, json',
    'p = subprocess.Popen(["/bin/sleep", "20"])',
    `open(${JSON.stringify(marker)}, "w").write(str(p.pid))`,
    'time.sleep(20)',
    'sys.stdout.write(json.dumps({"ok": True}))',
    '',
  ].join('\n'));
  const provider = createIsolationProvider({
    command: '/usr/bin/python3', args: [script], cwd: dir, timeoutMs: 1500, maxProcesses: 1024,
    environment: { PATH: '/usr/bin:/bin' },
  });
  await assert.rejects(() => provider.run({}), /timed out/);
  await new Promise(resolve => setTimeout(resolve, 200));
  assert.equal(existsSync(marker), true);
  const pid = Number(readFileSync(marker, 'utf8'));
  let alive = false;
  try { process.kill(pid, 0); alive = true; } catch {}
  if (alive) { try { process.kill(pid, 'SIGKILL'); } catch {} }
  rmSync(dir, { recursive: true, force: true });
  assert.equal(alive, false);
});

test('isolation refuses unsupported boundaries rather than falling back', () => {
  assert.throws(() => createIsolationProvider({ command: '/bin/cat', filesystem: 'root' }), /filesystem/);
  assert.throws(() => createIsolationProvider({ command: '/bin/cat', prlimitPath: '/missing/prlimit' }), /resource limit/);
});
