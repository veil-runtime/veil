'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { OperatorRuntime } = require('../../../dist/index.js');
const { createDataModule } = require('../index.js');

function runtime(authorizer = { async authorize() { return { decision: 'allow' }; } }) {
  const host = new OperatorRuntime({ state: 'isolated', authorizer });
  host.use(createDataModule());
  return host;
}

async function execute(host, capability, input) {
  return host.executePlan({ version: '1.0', steps: [{ id: 'one', capability, input }] });
}

test('manifest and generated catalogue match the public module', () => {
  const moduleDefinition = createDataModule();
  const catalogue = require('../catalogue.json');
  assert.deepEqual(moduleDefinition.manifest.capabilities, moduleDefinition.capabilities.map(item => item.name));
  assert.deepEqual(catalogue.capabilities.map(item => item.name), moduleDefinition.manifest.capabilities);
  assert.equal(new Set(moduleDefinition.manifest.capabilities).size, 15);
});

test('deterministic record operations and canonical JSON', async () => {
  const host = runtime();
  const records = [{ kind: 'book', amount: 2 }, { kind: 'pen', amount: 1 }, { kind: 'book', amount: 3 }];
  const cases = [
    ['data.records.filterEquals', { records, field: 'kind', value: 'book' }, { records: [records[0], records[2]] }],
    ['data.records.select', { records: [records[0]], fields: ['kind'] }, { records: [{ kind: 'book' }] }],
    ['data.records.sort', { records, field: 'amount', direction: 'asc' }, { records: [records[1], records[0], records[2]] }],
    ['data.records.deduplicate', { records, field: 'kind' }, { records: [records[0], records[1]] }],
    ['data.records.groupCount', { records, field: 'kind' }, { groups: [{ value: 'book', count: 2 }, { value: 'pen', count: 1 }] }],
    ['data.json.canonicalize', { json: '{"z":1,"a":{"b":2,"a":3}}' }, { json: '{"a":{"a":3,"b":2},"z":1}' }],
    ['data.csv.parse', { csv: 'name,note\r\nAda,"hello, world"\r\n' }, { records: [{ name: 'Ada', note: 'hello, world' }] }],
    ['data.csv.generate', { records: [{ name: 'Ada', note: 'hello, world' }], fields: ['name', 'note'] }, { csv: 'name,note\r\nAda,"hello, world"\r\n' }],
    ['data.records.sum', { records, field: 'amount' }, { sum: 6, count: 3 }],
    ['data.records.renameField', { records: [records[0]], from: 'kind', to: 'category' }, { records: [{ category: 'book', amount: 2 }] }],
    ['data.records.filterNumberRange', { records, field: 'amount', minimum: 2, maximum: 3 }, { records: [records[0], records[2]] }],
    ['data.records.groupSum', { records, groupField: 'kind', numberField: 'amount' }, { groups: [
      { value: 'book', sum: 5, count: 2 }, { value: 'pen', sum: 1, count: 1 },
    ] }],
    ['data.text.replace', { text: 'a.b.a', search: 'a', replacement: 'x' }, { text: 'x.b.x' }],
    ['data.text.replace', { text: 'abc', search: 'b', replacement: '$&' }, { text: 'a$&c' }],
    ['data.text.replace', { text: 'abc', search: 'b', replacement: '$`' }, { text: 'a$`c' }],
    ['data.text.replace', { text: 'abc', search: 'b', replacement: "$'" }, { text: "a$'c" }],
    ['data.text.replace', { text: 'abc', search: 'b', replacement: '$$' }, { text: 'a$$c' }],
    ['data.json.selectPointer', { json: '{"a/b":{"~key":["x",42]}}', pointer: '/a~1b/~0key/1' }, { json: '42' }],
    ['data.records.innerJoin', { left: [{ id: 1, name: 'Ada' }, { id: 2, name: 'Bob' }],
      right: [{ key: 1, score: 9 }], leftKey: 'id', rightKey: 'key', rightPrefix: 'right_' },
    { records: [{ id: 1, name: 'Ada', right_key: 1, right_score: 9 }] }],
  ];
  for (const [name, input, result] of cases) {
    const job = await execute(host, name, input);
    assert.equal(job.status, 'completed', `${name}: ${job.steps[0].error}`);
    assert.deepEqual(JSON.parse(JSON.stringify(job.result)), result);
  }
  await host.dispose();
});

test('invalid input is rejected before authorization and denied work has zero executions', async () => {
  let authorizations = 0;
  const denied = runtime({ async authorize() { authorizations++; return { decision: 'deny' }; } });
  const invalid = { records: [], field: '' };
  await assert.rejects(() => execute(denied, 'data.records.deduplicate', invalid));
  assert.equal(authorizations, 0);
  const host = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'deny' }; } } });
  host.use(createDataModule());
  const job = await execute(host, 'data.records.deduplicate', { records: [], field: 'id' });
  assert.notEqual(job.status, 'completed');
  assert.equal(job.events.some(event => event.type === 'capability.started'), false);
  await host.dispose();
  await denied.dispose();
});

test('semantic failures are predictable and do not publish a result', async () => {
  const host = runtime();
  for (const [name, input] of [
    ['data.records.sort', { records: [{ a: 1 }, { a: '2' }], field: 'a', direction: 'asc' }],
    ['data.records.deduplicate', { records: [{}], field: 'missing' }],
    ['data.records.groupCount', { records: [{ a: 1 }], field: 'a' }],
    ['data.records.sum', { records: [{ a: '1' }], field: 'a' }],
    ['data.records.groupSum', { records: [{ group: 'a', amount: '1' }], groupField: 'group', numberField: 'amount' }],
    ['data.json.canonicalize', { json: '{' }],
    ['data.csv.parse', { csv: 'a,b\r\n"bad"x,c' }],
    ['data.csv.generate', { records: [{}], fields: ['a'] }],
    ['data.text.replace', { text: 'a'.repeat(262145), search: 'a', replacement: 'aaaa' }],
    ['data.records.renameField', { records: [{ a: 1, b: 2 }], from: 'a', to: 'b' }],
    ['data.records.filterNumberRange', { records: [{ amount: '2' }], field: 'amount', minimum: 1, maximum: 3 }],
    ['data.json.selectPointer', { json: '{"a":1}', pointer: '/missing' }],
    ['data.json.selectPointer', { json: '[1]', pointer: '/01' }],
    ['data.json.selectPointer', { json: '{"a":1}', pointer: '/~2' }],
    ['data.records.innerJoin', { left: [{ id: 1 }], right: [{ id: 1 }, { id: 1 }],
      leftKey: 'id', rightKey: 'id', rightPrefix: 'right_' }],
  ]) {
    const job = await execute(host, name, input);
    assert.equal(job.status, 'failed');
    assert.equal(job.steps[0].result, undefined);
  }
  await host.dispose();
});
