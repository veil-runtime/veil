import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { OperatorRuntime } from '@veil-runtime/core';
import { createDataModule } from '@veil-runtime/capabilities-data';
import { createFilesystemModule } from '@veil-runtime/capabilities-filesystem';

const root = await mkdtemp(join(tmpdir(), 'veil-onboarding-'));
const reader = new OperatorRuntime({ state: 'isolated' });
reader.use(createDataModule());
reader.use(createFilesystemModule({ root }));

try {
  const read = await reader.executePlan({
    version: '1.0',
    steps: [{
      id: 'filter',
      capability: 'data.records.filterEquals',
      input: {
        records: [{ kind: 'book', name: 'Atlas' }, { kind: 'pen', name: 'Blue' }],
        field: 'kind',
        value: 'book',
      },
    }],
  });
  assert.equal(read.status, 'completed', read.error);
  assert.deepEqual(read.steps[0].result.records, [{ kind: 'book', name: 'Atlas' }]);

  const denied = await reader.executePlan({
    version: '1.0',
    steps: [{
      id: 'save',
      capability: 'file.createText',
      input: { path: 'denied.txt', content: 'should not be written' },
    }],
  });
  assert.notEqual(denied.status, 'completed');
  await assert.rejects(() => stat(join(root, 'denied.txt')), { code: 'ENOENT' });

  const writer = new OperatorRuntime({
    state: 'isolated',
    authorizer: {
      async authorize({ capability }) {
        return { decision: capability.name === 'file.createText' ? 'allow' : 'deny' };
      },
    },
  });
  writer.use(createFilesystemModule({ root }));
  const allowed = await writer.executePlan({
    version: '1.0',
    steps: [{
      id: 'save',
      capability: 'file.createText',
      input: { path: 'approved.txt', content: 'Hello from Veil' },
    }],
  });
  assert.equal(allowed.status, 'completed', allowed.error);
  assert.equal(await readFile(join(root, 'approved.txt'), 'utf8'), 'Hello from Veil');
  assert.ok(allowed.events.some(event => event.type === 'job.completed' || event.type === 'capability.completed'));
  await writer.dispose();
  console.log(JSON.stringify({ read: read.status, denied: denied.status, allowed: allowed.status }));
} finally {
  await reader.dispose();
  await rm(root, { recursive: true, force: true });
}
