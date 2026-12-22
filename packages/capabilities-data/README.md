# @veil-runtime/capabilities-data

Deterministic data operations for Veil Core `>=1.1.0 <2`, including the 1.2.0 candidate. Install alongside
`@veil-runtime/core`, create the module, and register it explicitly:

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createDataModule } = require('@veil-runtime/capabilities-data');

const runtime = new OperatorRuntime({ state: 'isolated' });
runtime.use(createDataModule());
const job = await runtime.executePlan({
  version: '1.0',
  steps: [{ id: 'filter', capability: 'data.records.filterEquals',
    input: { records: [{ kind: 'book' }, { kind: 'pen' }], field: 'kind', value: 'book' } }],
});
```

The host owns authorization. All fifteen operations are pure, have `read` risk,
require no credentials, and have no external effects. Inputs and outputs are
bounded by canonical schemas. An invalid field value in sort, group or
deduplication fails the step. Cancellation is cooperative; each operation
checks the signal before and after its synchronous transformation.
JSON Pointer selection returns JSON text so it can represent any selected JSON
type. Inner joins require unique scalar keys on the right and prefix every
right-side field; they reject key or output-field collisions.
`data.text.replace` replaces every literal occurrence of the search string.
Replacement text is also literal, including `$&`, `` $` ``, `$'` and `$$`.
CSV generation preserves cell text literally. A host exporting untrusted CSV
for a spreadsheet must apply its own formula-cell policy before opening it in
software that evaluates leading `=`, `+`, `-` or `@` as formulas.

Run `npm test` after building Core, then `npm run catalogue` to regenerate
the package-owned catalogue from source contracts and `metadata.json`.
