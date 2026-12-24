import assert from 'node:assert/strict';
import { OperatorRuntime } from '@veil-runtime/core';
import { createDocumentModule } from '@veil-runtime/capabilities-document';

const runtime = new OperatorRuntime({ state: 'isolated' });
runtime.use(createDocumentModule());
try {
  const job = await runtime.executePlan({
    version: '1.0',
    steps: [{
      id: 'table',
      capability: 'document.markdown.table',
      input: { headers: ['Name'], rows: [['Alice']] },
    }],
  });
  assert.equal(job.status, 'completed', job.error);
  assert.match(job.steps[0].result.markdown, /Alice/);
  console.log(JSON.stringify({ status: job.status, markdown: job.steps[0].result.markdown }));
} finally {
  await runtime.dispose();
}
