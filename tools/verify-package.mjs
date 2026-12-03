import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const manifest = JSON.parse(
  readFileSync(join(root, 'package.json'), 'utf8'),
);
const temporary = join(root, '.tmp', `package-verification-${process.pid}`);
const fixtureDirectory = join(temporary, 'consumer');
const cacheDirectory = join(root, '.tmp', 'npm-cache');
const npmCli = process.env.npm_execpath;

assert.ok(npmCli, 'npm_execpath is required; run this verifier through npm');

mkdirSync(temporary, { recursive: true });
mkdirSync(cacheDirectory, { recursive: true });

try {
  const packOutput = execFileSync(
    process.execPath,
    [npmCli, 'pack', '--json', '--pack-destination', temporary, '--cache', cacheDirectory],
    { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] },
  );

  const [pack] = JSON.parse(packOutput);
  const repeatDirectory = join(temporary, 'repeat');
  mkdirSync(repeatDirectory);
  const [repeat] = JSON.parse(execFileSync(process.execPath,
    [npmCli, 'pack', '--json', '--pack-destination', repeatDirectory, '--cache', cacheDirectory],
    { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }));
  assert.deepEqual(readFileSync(join(temporary, pack.filename)),
    readFileSync(join(repeatDirectory, repeat.filename)), 'Repeated pack must be byte-identical');
  const files = pack.files.map(({ path }) => path).sort();

  assert.equal(pack.name, '@veil-runtime/core');
  assert.equal(pack.version, manifest.version);
  assert.deepEqual(Object.keys(manifest.exports), ['.'], 'Core must retain its sole public root entry');
  assert.ok(files.includes('dist/index.js'));
  assert.ok(files.includes('dist/index.d.ts'));
  assert.ok(files.includes('README.md'));
  assert.ok(files.includes('LICENSE'));
  assert.ok(files.includes('NOTICE'));
  assert.ok(files.includes('package.json'));
  assert.ok(!files.some((path) => path.startsWith('src/')));
  assert.ok(!files.some((path) => path.startsWith('test/')));
  assert.ok(!files.some((path) => path.startsWith('tools/')));
  assert.ok(!files.some((path) => path.startsWith('.github/')));
  assert.ok(!files.some((path) => path.startsWith('docs/')));
  for (const excluded of ['apps/', 'examples/', 'experiments/', 'dist/emergence/', 'dist/ui/', 'dist/caretaker/']) {
    assert.ok(!files.some(path => path.startsWith(excluded)), `Core contains excluded component: ${excluded}`);
  }
  assert.ok(!files.some((path) => path.startsWith('dist/api/')));
  const publicIntegrationFiles = new Set([
    'dist/integrations/mcp/inbound/capability-schema.d.ts',
    'dist/integrations/mcp/inbound/capability-schema.js',
    'dist/integrations/mcp/inbound/mcp-adapter.d.ts',
    'dist/integrations/mcp/inbound/mcp-adapter.js',
  ]);
  assert.ok(!files.some(
    (path) => path.startsWith('dist/integrations/')
      && !publicIntegrationFiles.has(path),
  ));
  assert.ok(!files.some((path) => path.startsWith('dist/capabilities/')));
  assert.ok(
    !files.some(
      (path) =>
        path.startsWith('dist/providers/')
        && !path.startsWith('dist/providers/storage/sqlite-job-store.'),
    ),
  );

  cpSync(
    join(root, 'test', 'fixtures', 'package-consumer'),
    fixtureDirectory,
    { recursive: true },
  );

  execFileSync(
    process.execPath,
    [
      npmCli,
      'install',
      join(temporary, pack.filename),
      '--cache',
      cacheDirectory,
      '--prefer-offline',
    ],
    { cwd: fixtureDirectory, stdio: 'inherit' },
  );

  // Audit the fresh consumer's resolved production tree, including native dependencies.
  execFileSync(process.execPath, [npmCli, 'audit', '--omit=dev'],
    { cwd: fixtureDirectory, stdio: 'inherit' });

  execFileSync(
    process.execPath,
    [
      join(root, 'node_modules', 'typescript', 'bin', 'tsc'),
      '--project',
      join(fixtureDirectory, 'tsconfig.json'),
    ],
    { cwd: fixtureDirectory, stdio: 'inherit' },
  );

  for (const store of ['memory', 'sqlite']) {
    const storageDirectory = join(temporary, store);
    mkdirSync(storageDirectory);
    const options = { cwd: storageDirectory, stdio: 'inherit',
      env: { ...process.env, JOB_STORE: store } };
    execFileSync(process.execPath, [join(fixtureDirectory, 'verify.mjs')], options);
    execFileSync(process.execPath, [join(fixtureDirectory, 'verify.cjs')], options);
  }

  console.log(`Verified ${pack.filename} (${files.length} files), sha512 integrity ${pack.integrity}; byte-identical repeat pack`);
  console.log(`Qualified ${process.version} ${process.platform}/${process.arch}: ESM, CommonJS, memory, SQLite reopen, installed production audit`);
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
