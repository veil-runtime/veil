// Run after `npm run build`: node examples/sdk-observability.mjs
import { createCapability, OperatorRuntime } from '@veil-runtime/core';

const echo = createCapability({
  name: 'example.echo',
  version: '1.0.0',
  description: 'Return a short value',
  risk: 'read',
  inputSchema: { value: { type: 'string', required: true } },
  async execute({ input }) { return input.value; },
});

const runtime = new OperatorRuntime({ state: 'isolated' });
runtime.use({
  manifest: { name: 'example', version: '1.0.0', capabilities: [echo.name] },
  capabilities: [echo],
});

const unsubscribe = runtime.subscribe('*', event => {
  // Keep observer output to correlation IDs and event type. Do not forward data.
  console.log(event.type, event.jobId, event.stepId ?? '');
});
const unsubscribeLifecycle = runtime.subscribeLifecycle('*', event => {
  // This opt-in v1 stream reports phases that legacy Job events do not cover.
  console.log(event.type, event.submissionId ?? '', event.jobId ?? '', event.stepId ?? '');
});

try {
  const job = await runtime.executePlan({
    version: '1.0',
    steps: [{ id: 'echo', capability: echo.name, capabilityVersion: echo.version,
      input: { value: 'hello' } }],
  });
  console.log(job.id, job.status, job.outcome);
  console.log((await runtime.listJobs({ status: 'completed' })).length);
} finally {
  unsubscribe();
  unsubscribeLifecycle();
  runtime.dispose();
}
