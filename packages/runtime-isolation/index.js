'use strict';

const fs = require('node:fs');
const { spawn } = require('node:child_process');

function text(value, name, max = 4096) {
  if (typeof value !== 'string' || !value || value.length > max) throw new Error(`Invalid isolation ${name}`);
  return value;
}
function limit(value, name, min = 1, max = 2_147_483_647) {
  if (!Number.isSafeInteger(value) || value < min || value > max) throw new Error(`Invalid isolation ${name}`);
  return value;
}

function createIsolationProvider(options) {
  if (process.platform !== 'linux') throw new Error('Linux process isolation is unavailable on this host');
  if (!options || typeof options !== 'object') throw new Error('Isolation profile is required');
  const command = text(options.command, 'executable');
  if (!command.startsWith('/')) throw new Error('Isolation executable must be absolute');
  if (!fs.existsSync(command)) throw new Error('Isolation executable is unavailable');
  const args = options.args ?? [];
  if (!Array.isArray(args) || args.some(arg => typeof arg !== 'string' || arg.length > 4096)) throw new Error('Isolation arguments must be fixed strings');
  const cwd = text(options.cwd ?? process.cwd(), 'working directory');
  if (!fs.statSync(cwd).isDirectory()) throw new Error('Isolation working directory is unavailable');
  const network = options.network ?? 'host';
  if (network !== 'host' && network !== 'none') throw new Error('Unsupported isolation network mode');
  const filesystem = options.filesystem ?? 'cwd';
  if (filesystem !== 'cwd') throw new Error('Unsupported isolation filesystem mode');
  const limits = {
    cpuSeconds: limit(options.cpuSeconds ?? 30, 'CPU limit', 1, 86_400),
    addressSpaceBytes: limit(options.addressSpaceBytes ?? 512 * 1024 * 1024, 'memory limit', 16 * 1024 * 1024, 8 * 1024 * 1024 * 1024),
    maxProcesses: limit(options.maxProcesses ?? 16, 'process limit', 1, 1024),
    maxOpenFiles: limit(options.maxOpenFiles ?? 64, 'file limit', 16, 4096),
  };
  const maxMessageBytes = limit(options.maxMessageBytes ?? 1_048_576, 'message limit', 1, 16 * 1024 * 1024);
  const timeoutMs = limit(options.timeoutMs ?? 30_000, 'timeout', 1, 300_000);
  const prlimit = text(options.prlimitPath ?? '/usr/bin/prlimit', 'prlimit path');
  if (!fs.existsSync(prlimit)) throw new Error('OS resource limit launcher is unavailable');
  const unshare = text(options.unsharePath ?? '/usr/bin/unshare', 'network launcher');
  if (network === 'none' && !fs.existsSync(unshare)) throw new Error('OS network isolation launcher is unavailable');
  const environment = {};
  for (const [key, value] of Object.entries(options.environment ?? {})) {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) || typeof value !== 'string' || value.length > 4096) throw new Error('Invalid isolated environment');
    environment[key] = value;
  }
  const executable = [prlimit, `--cpu=${limits.cpuSeconds}`, `--as=${limits.addressSpaceBytes}`,
    `--nproc=${limits.maxProcesses}`, `--nofile=${limits.maxOpenFiles}`, '--', command, ...args];
  const spawnCommand = network === 'none' ? unshare : executable[0];
  const spawnArgs = network === 'none' ? ['--net', '--fork', '--mount-proc', ...executable] : executable.slice(1);

  return Object.freeze({
    profile: Object.freeze({ platform: 'linux', command, args: Object.freeze([...args]), cwd, network, filesystem, limits: Object.freeze({ ...limits }), maxMessageBytes, timeoutMs }),
    async run(input, options = {}) {
      let body;
      try { body = JSON.stringify(input); } catch { throw new Error('Isolation input is not JSON serializable'); }
      if (Buffer.byteLength(body) > maxMessageBytes) throw new Error('Isolation input exceeds message limit');
      const signal = options.signal;
      if (signal?.aborted) throw new Error('Isolation execution cancelled');
      const child = spawn(spawnCommand, spawnArgs, { cwd, env: environment, shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] });
      let output = Buffer.alloc(0); let stderr = Buffer.alloc(0); let timer;
      let settled = false;
      const stop = () => {
        if (settled || !child.pid) return;
        try { process.kill(-child.pid, 'SIGKILL'); }
        catch { try { child.kill('SIGKILL'); } catch {} }
      };
      const cancel = () => { stop(); };
      signal?.addEventListener('abort', cancel, { once: true });
      const result = await new Promise((resolve, reject) => {
        timer = setTimeout(() => { stop(); reject(new Error('Isolation execution timed out')); }, timeoutMs);
        child.on('error', () => reject(new Error('Isolation process failed to start')));
        child.stdout.on('data', chunk => {
          output = Buffer.concat([output, chunk]);
          if (output.length > maxMessageBytes) { stop(); reject(new Error('Isolation output exceeds message limit')); }
        });
        child.stderr.on('data', chunk => { if (stderr.length < 4096) stderr = Buffer.concat([stderr, chunk]).subarray(0, 4096); });
        child.on('close', (code, signalName) => {
          if (settled) return;
          if (signal?.aborted) return reject(new Error('Isolation execution cancelled'));
          if (signalName || code !== 0) return reject(new Error('Isolation process exited unsuccessfully'));
          const textOutput = output.toString('utf8').trim();
          if (!textOutput) return reject(new Error('Isolation process returned no response'));
          try { resolve(JSON.parse(textOutput)); } catch { reject(new Error('Isolation process returned invalid JSON')); }
        });
        child.stdin.on('error', () => reject(new Error('Isolation IPC failed')));
        child.stdin.end(`${body}\n`);
      }).finally(() => {
        settled = true; clearTimeout(timer); signal?.removeEventListener('abort', cancel);
        if (child.pid) { try { process.kill(-child.pid, 'SIGKILL'); } catch { if (!child.killed) child.kill('SIGKILL'); } }
      });
      return result;
    },
  });
}

module.exports = { createIsolationProvider };
