# @veil-runtime/capabilities-xml

Three bounded XML operations for Veil Core `>=1.1.0 <2`, including the 1.2.0 candidate. Register `createXmlModule()`
explicitly; the host owns authorization. All operations are deterministic,
`read` risk, and have no external effects.

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createXmlModule } = require('@veil-runtime/capabilities-xml');
const runtime = new OperatorRuntime({ state: 'isolated' });
runtime.use(createXmlModule());
const job = await runtime.executePlan({ version: '1.0', steps: [
  { id: 'names', capability: 'data.xml.selectText',
    input: { xml: '<items><item>Ada</item></items>', path: 'items/item' } },
] });
```

Input is limited to 200000 UTF-8 bytes, 2000 elements, depth 32, 20 attributes
per element and 100000 decoded text characters. DTDs and processing
instructions other than the XML declaration are rejected. The parser does not
fetch external entities; rejection of DTDs also blocks custom entity expansion.
The tree operation returns JSON text to fit arbitrary nested XML data within
Core's canonical schema subset. `selectText` follows direct-child element names.
`renameElement` serializes elements, attributes and text, but rejects mixed
content with non-whitespace parent text because its order cannot be preserved.
Comments and formatting whitespace are not preserved by transformation.
Namespaces, schema validation and general XSLT are not claimed.

Dependency: `saxes@6.0.0` (ISC, one runtime dependency `xmlchars`). Local
`npm audit --omit=dev` reported zero vulnerabilities at qualification time.
