import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  captureGovernedValue, copyGovernedValue, GovernedValueError,
} from '../src/runtime/execution/governed-value.js';

const copies = [captureGovernedValue, copyGovernedValue,
  (value: unknown) => copyGovernedValue(value, true)];
const STRING_LIMIT = 1_048_576;
const EDGE_LIMIT = 100_000;

test('string units include each key and leaf exactly once at root and nested boundaries', () => {
  const shapes = [
    { keys: 0, wrap: (s: string) => s },
    { keys: 1, wrap: (s: string) => ({ a: s }) },
    { keys: 1, wrap: (s: string) => [s] },
    { keys: 3, wrap: (s: string) => ({ a: [{ b: s }] }) },
    { keys: 3, wrap: (s: string) => [{ a: [s] }] },
    // UTF-16 units, including astral keys and leaves; array index keys count too.
    { keys: 2, wrap: (s: string) => ({ '😀': s }) },
  ];
  for (const copy of copies) {
    for (const { keys, wrap } of shapes) {
      for (const delta of [-1, 0, 1]) {
        const units = STRING_LIMIT - keys + delta;
        const source = wrap('😀'.repeat(Math.floor(units / 2)) + 'x'.repeat(units % 2));
        if (delta > 0) assert.throws(() => copy(source), GovernedValueError);
        else assert.deepEqual(copy(source), source);
      }
    }
    const source = { a: 'x'.repeat(500_000), b: ['y'.repeat(STRING_LIMIT - 500_003)] };
    assert.deepEqual(copy(source), source);
    source.b[0] += 'z';
    assert.throws(() => copy(source), GovernedValueError);
    // Shared subgraphs are charged once, while separate leaf edges are each charged.
    const shared = { s: 'x'.repeat(STRING_LIMIT - 3) };
    const result = copy({ a: shared, b: shared }) as { a: unknown; b: unknown };
    assert.equal(result.a, result.b);
    assert.throws(() => copy({ a: shared.s, b: shared.s }), GovernedValueError);
  }
});

test('dense arrays preserve edge boundaries, including aggregate nested edges', () => {
  for (const copy of copies) {
    assert.deepEqual(copy([]), []);
    for (const length of [EDGE_LIMIT - 1, EDGE_LIMIT]) {
      const source = Array(length).fill(undefined);
      const result = copy(source) as unknown[];
      assert.deepEqual(result, source);
      assert.notEqual(result, source);
    }
    assert.throws(() => copy(Array(EDGE_LIMIT + 1).fill(undefined)), GovernedValueError);
    const nested = [Array(60_000).fill(null), Array(39_998).fill(false)];
    assert.deepEqual(copy(nested), nested); // Two parent edges plus 99,998 leaf edges.
    nested[1].push(false);
    assert.throws(() => copy(nested), GovernedValueError);
  }
});

test('array density and structural restrictions remain enforced without invoking accessors', () => {
  const accessor = [1];
  Object.defineProperty(accessor, '0', { get() { throw new Error('getter invoked'); } });
  const hidden = [1];
  Object.defineProperty(hidden, '0', { enumerable: false });
  const symbol = Object.assign([1], { [Symbol('extra')]: 2 });
  class ArraySubclass extends Array {}
  const values = [
    Array(1), [, 1], [1, , 3], [1, ,], [[,]],
    Object.assign([1], { extra: 2 }), Object.assign([1], { '01': 2 }),
    accessor, hidden, symbol, new ArraySubclass(1),
    Object.setPrototypeOf([1], null),
  ];
  for (const copy of copies) {
    for (const value of values) assert.throws(() => copy(value), GovernedValueError);
  }
});

test('dense-array validation performs bounded linear descriptor and scan work', t => {
  const descriptor = t.mock.method(Object, 'getOwnPropertyDescriptor');
  const originalSome = Array.prototype.some;
  let visits = 0;
  t.after(() => { Array.prototype.some = originalSome; });
  Array.prototype.some = function(this: any[],
    predicate: (value: any, index: number, array: any[]) => unknown, thisArg?: any) {
    return originalSome.call(this, (value, index, array) => {
      visits += 1;
      return predicate.call(thisArg, value, index, array);
    });
  };
  for (const copy of copies) {
    for (const length of [1_000, 2_000]) {
      const source = Array(length).fill(null);
      descriptor.mock.resetCalls(); visits = 0;
      copy(source);
      const observed = { descriptors: descriptor.mock.callCount(), visits };
      assert.ok(observed.descriptors <= length + 2);
      assert.ok(observed.visits <= 4 * (length + 1), 'no per-index full entry scans');
    }
  }
});

test('oversized arrays reject before key enumeration or child traversal', t => {
  const keys = t.mock.method(Reflect, 'ownKeys');
  const descriptor = t.mock.method(Object, 'getOwnPropertyDescriptor');
  for (const copy of copies) {
    for (const source of [Array(EDGE_LIMIT + 1).fill(null), Array(2 ** 32 - 1)]) {
      keys.mock.resetCalls(); descriptor.mock.resetCalls();
      assert.throws(() => copy(source), GovernedValueError);
      assert.equal(keys.mock.callCount(), 0);
      assert.equal(descriptor.mock.callCount(), 1, 'only the array length descriptor is inspected');
    }
    const watched = Array(EDGE_LIMIT);
    keys.mock.resetCalls(); descriptor.mock.resetCalls();
    assert.throws(() => copy({ nested: watched }), GovernedValueError);
    assert.equal(keys.mock.calls.filter(call => call.arguments[0] === watched).length, 0,
      'length is checked against the remaining shared edge budget');
    assert.equal(descriptor.mock.calls.filter(call => call.arguments[0] === watched).length, 1);
  }
});
