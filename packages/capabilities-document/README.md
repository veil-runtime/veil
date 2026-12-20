# @veil-runtime/capabilities-document

Bounded document generation for Veil Core 1.1.x. Register
`createDocumentModule()` explicitly with `OperatorRuntime.use`. The host owns
authorization. All five operations are deterministic and have no external
effects or credentials.

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createDocumentModule } = require('@veil-runtime/capabilities-document');
const runtime = new OperatorRuntime({ state: 'isolated' });
runtime.use(createDocumentModule());
const job = await runtime.executePlan({ version: '1.0', steps: [
  { id: 'table', capability: 'document.markdown.table',
    input: { headers: ['Name'], rows: [['Alice']] } },
] });
```

Markdown table cells escape pipes and line breaks. HTML reports escape all
supplied text and produce a fixed document structure. Template replacement is
literal plain text; its output is not HTML, SQL or shell escaped. PDF generation
supports one page with at most 40 printable ASCII lines of 100 characters;
it returns base64 PDF bytes. It has no font embedding or accessibility tagging.
`document.xlsx.generateStrings` produces a single `Sheet1` workbook with
inline string cells, up to 20 columns, 1000 data rows and 200000 text characters.
Strings are XML escaped and stored as strings, so formula-looking input is not
executed as a formula. It returns base64 XLSX bytes.

PDF text extraction, Word, XLSX reading and general HTML transformation are
deferred pending bounded parser dependency and security review. Cancellation is checked around synchronous generation;
large outputs are limited by canonical schemas and explicit bounds.
