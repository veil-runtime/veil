import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';

const requireFromRoot = createRequire(resolve(process.cwd(), 'package.json'));
const { createPolicyComposer } = requireFromRoot('./packages/runtime-policy/index.js') as any;

test('policy composition is deterministic, deny-overrides and fail-closed', async () => {
  const policy = createPolicyComposer([
    { id: 'allow', order: 20, async evaluate() { return { decision: 'allow' as const }; } },
    { id: 'deny', order: 10, async evaluate() { return { decision: 'deny' as const, reason: 'risk' }; } },
  ], { version: 'v1' });
  const result = await policy.evaluate({ caller: { subject: 'a' } });
  assert.equal(result.decision, 'deny');
  assert.deepEqual(result.decisions?.map((item: any) => item.policy), ['deny', 'allow']);
  const unavailable = createPolicyComposer([{ id: 'unavailable', order: 1, async evaluate() { throw new Error('secret'); } }]);
  assert.equal((await unavailable.evaluate({})).decision, 'deny');
  assert.equal((await unavailable.evaluate({})).reason, 'Policy unavailable: unavailable');
});
