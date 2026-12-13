import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateExecutionGraph } from '../src/runtime/execution/execution-graph.js';

test('accepts independent and forward declared acyclic dependencies', () => {
  assert.deepEqual(validateExecutionGraph([
    { id: 'result', dependsOn: ['left', 'right'] },
    { id: 'left' }, { id: 'right' },
  ]), []);
});

test('rejects malformed, missing, duplicate and self dependencies', () => {
  assert.deepEqual(validateExecutionGraph([
    { id: 'a', dependsOn: ['a', 'missing', 'missing'] },
    { id: 'b', dependsOn: 'a' as unknown as string[] },
  ]).map(issue => issue.code), [
    'SELF_DEPENDENCY', 'UNKNOWN_DEPENDENCY', 'DUPLICATE_DEPENDENCY', 'INVALID_DEPENDENCIES',
  ]);
});

test('rejects a cycle across forward declared steps', () => {
  assert.deepEqual(validateExecutionGraph([
    { id: 'a', dependsOn: ['b'] },
    { id: 'b', dependsOn: ['c'] },
    { id: 'c', dependsOn: ['a'] },
  ]), [{ stepIndex: 0, dependency: 'b', code: 'CYCLIC_DEPENDENCY' }]);
});

test('bounded scheduler overlaps independent work and waits for prerequisites', async () => {
  const { scheduleExecutionGraph } = await import('../src/runtime/execution/execution-graph.js');
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const entered: number[] = [];
  const done = scheduleExecutionGraph([
    { id: 'a' }, { id: 'b' }, { id: 'c', dependsOn: ['a', 'b'] },
  ], 2, async index => { entered.push(index); if (index < 2) await gate; });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(entered, [0, 1]);
  release();
  assert.deepEqual(await done, { completed: [0, 1, 2], failed: [], skipped: [] });
  assert.deepEqual(entered, [0, 1, 2]);
});

test('bounded scheduler stops new work after failure and skips dependants', async () => {
  const { scheduleExecutionGraph } = await import('../src/runtime/execution/execution-graph.js');
  const entered: number[] = [];
  const result = await scheduleExecutionGraph([
    { id: 'a' }, { id: 'b', dependsOn: ['a'] }, { id: 'c' },
  ], 1, async index => { entered.push(index); throw new Error('failed'); });
  assert.deepEqual(entered, [0]);
  assert.deepEqual(result, { completed: [], failed: [0], skipped: [1, 2] });
});
