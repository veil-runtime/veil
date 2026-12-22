// Run after npm run build. Real Core execution; business operations use sample data.
import { createCapability, OperatorRuntime } from '@veil-runtime/core';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const events = [];
let entered = 0;
let release;
const gate = new Promise(resolve => { release = resolve; });
const check = createCapability({ name: 'onboarding.check', version: '1', risk: 'read',
  description: 'Simulated business check', lifecycleLogging: false,
  inputSchema: { system: { type: 'string', required: true } },
  async execute({ input }) { entered++; if (entered === 2) release(); await gate; return { system: input.system, eligible: true }; } });
const summary = createCapability({ name: 'onboarding.summary', version: '1', risk: 'read',
  description: 'Prepare a review summary; no account is created', lifecycleLogging: false,
  async execute() { assert.equal(entered, 2); return { readyForReview: true }; } });
const runtime = new OperatorRuntime({ state: 'isolated', maxConcurrentSteps: 2 });
runtime.use({ manifest: { name: 'onboarding', version: '1', capabilities: [check.name, summary.name] }, capabilities: [check, summary] });
const unsubscribe = runtime.subscribeLifecycle('*', event => {
  events.push({ type: event.type, ...(event.stepId ? { stepId: event.stepId } : {}) });
});
try {
  const plan = { version: '1.0', steps: [
    { id: 'identity', capability: check.name, input: { system: 'identity' }, dependsOn: [] },
    { id: 'eligibility', capability: check.name, input: { system: 'eligibility' }, dependsOn: [] },
    { id: 'summary', capability: summary.name, dependsOn: ['identity', 'eligibility'] },
  ] };
  const job = await runtime.executePlan(plan, { timeoutMs: 5000 });
  assert.equal(job.status, 'completed');
  assert.equal(entered, 2);
  const trace = { coreVersion: '1.2.0', source: 'examples/website/onboarding.mjs',
    note: 'Real Core lifecycle events; simulated business checks. IDs and timestamps omitted. Event order is observed, not a scheduling guarantee.',
    maxConcurrentSteps: 2, plan, status: job.status, result: job.result, events };
  if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(trace, null, 2) + '\n');
  console.log(JSON.stringify(trace, null, 2));
} finally { unsubscribe(); runtime.dispose(); }
