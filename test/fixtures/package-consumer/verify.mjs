import assert from 'node:assert/strict';
import * as publicApi from '@veil-runtime/core';
import { validateConsumer } from './dist/index.js';

assert.equal(typeof publicApi.OperatorRuntime, 'function');
assert.equal(typeof publicApi.createCapability, 'function');
assert.equal(typeof publicApi.McpAdapter, 'function');
await validateConsumer();

for (const privateImport of [
  '@veil-runtime/core/dist/index.js',
  '@veil-runtime/core/src/index.js',
  '@veil-runtime/core/runtime/operator-runtime',
]) {
  await assert.rejects(
    import(privateImport),
    (error) => error?.code === 'ERR_PACKAGE_PATH_NOT_EXPORTED',
  );
}

assert.equal('CapabilityRegistry' in publicApi, false);
assert.equal('capabilityRegistry' in publicApi, false);

for (const name of ['PlanAdmissionError', 'issuePlanAdmissionError', 'containForeignAdmissionError', 'AdmissionOwner']) assert.equal(name in publicApi, false);
assert.equal(typeof publicApi.isPlanAdmissionError, 'function');

import { writeFileSync } from 'node:fs';
const completed = (await publicApi.operatorRuntime.listJobs()).find(job => job.status === 'completed');
assert.ok(completed);
assert.deepEqual(await publicApi.operatorRuntime.getJob(completed.id), completed);
writeFileSync('job-id.txt', completed.id);
