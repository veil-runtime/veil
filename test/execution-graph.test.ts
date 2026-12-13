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
  ]), [{ stepIndex: 2, dependency: 'a', code: 'CYCLIC_DEPENDENCY' }]);
});
