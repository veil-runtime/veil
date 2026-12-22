'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { OperatorRuntime } = require('../../dist/index.js');
const { createDataModule } = require('../../packages/capabilities-data');
const { createOracleModule } = require('../../packages/capabilities-oracle');
const { createSqlServerModule } = require('../../packages/capabilities-sqlserver');

for (const [name, createModule] of [
  ['oracle', createOracleModule],
  ['sqlserver', createSqlServerModule],
]) {
  test(`${name} composes with data under V2 references and denies a later mutation`, async () => {
    for (const allowed of [false, true]) {
      let selections = 0;
      let insertions = 0;
      const provider = {
        async validate() { return { connected: true }; },
        async listTables() { return ['ITEMS']; },
        async listColumns() { return []; },
        async select() {
          selections++;
          return [{ id: 'a', kind: 'book' }, { id: 'b', kind: 'pen' }];
        },
        async insert() { insertions++; return { changes: 1 }; },
        async batchInsert() { return { changes: 1 }; },
        async update() { return { changes: 1 }; },
        async delete() { return { changes: 1 }; },
        async callProcedure() { return { outputs: {} }; },
      };
      const runtime = new OperatorRuntime({ state: 'isolated', planVersions: ['2.0'], authorizer: {
        async authorize({ capability }) {
          return { decision: capability.name === `${name}.rows.insert` && !allowed ? 'deny' : 'allow' };
        },
      } });
      try {
        runtime.use(createModule(provider));
        runtime.use(createDataModule());
        const job = await runtime.executePlan({ version: '2.0', steps: [
          { id: 'read', capability: `${name}.rows.select`, input: { table: 'ITEMS', limit: 10 } },
          { id: 'filter', capability: 'data.records.filterEquals', input: {
            records: { $ref: 'steps.read.result.rows' }, field: 'kind', value: 'book',
          } },
          { id: 'insert', capability: `${name}.rows.insert`, input: { table: 'ITEMS', values: { id: 'c', kind: 'book' } } },
        ] });
        assert.equal(job.status, allowed ? 'completed' : 'failed');
        assert.deepEqual(job.steps[1].result, { records: [{ id: 'a', kind: 'book' }] });
        assert.equal(selections, 1);
        assert.equal(insertions, allowed ? 1 : 0);
        assert.equal(job.events.some(event => event.type === 'capability.started' &&
          event.data?.capability === `${name}.rows.insert`), allowed);
      } finally { await runtime.dispose(); }
    }
  });
}
