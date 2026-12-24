import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url));
const work = await mkdtemp(join(tmpdir(), 'veil-consumers-'));
const packages = [
  '@veil-runtime/core@1.2.0',
  '@veil-runtime/capabilities-data@0.1.0',
  '@veil-runtime/capabilities-filesystem@0.1.0',
  '@veil-runtime/capabilities-http@0.1.0',
  '@veil-runtime/capabilities-sqlite@0.1.0',
  '@veil-runtime/capabilities-document@0.1.0',
  '@veil-runtime/runtime-adapter@0.1.0',
  '@veil-runtime/runtime-policy@0.1.0',
  '@veil-runtime/runtime-approvals@0.1.0',
  '@veil-runtime/runtime-evidence@0.1.0',
  '@veil-runtime/runtime-service@0.1.0',
];
const examples = [
  'onboarding.mjs',
  'http-data-filesystem.mjs',
  'sqlite-read-write.mjs',
  'document-processing.mjs',
  'runtime-service.mjs',
  'policy-approvals.mjs',
];

function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, stdio: 'inherit', env: process.env });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed with ${result.status}`);
  }
}

try {
  await writeFile(join(work, 'package.json'), JSON.stringify({
    name: 'veil-consumer-examples',
    private: true,
    type: 'module',
  }, null, 2));
  run('npm', ['install', '--no-fund', '--no-audit', ...packages], work);
  for (const example of examples) {
    await cp(join(here, example), join(work, example));
    console.log(`\n== ${example} ==`);
    run(process.execPath, [example], work);
  }
  console.log('\nPASS: published-package consumer examples');
} finally {
  await rm(work, { recursive: true, force: true });
}
