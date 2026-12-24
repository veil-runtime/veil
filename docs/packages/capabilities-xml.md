---
title: XML package
description: Install, configure and execute @veil-runtime/capabilities-xml.
---
# @veil-runtime/capabilities-xml

Parse bounded XML into JSON text, select direct-child text and rename elements.

Published version: `0.1.0`. Requires Node.js 24 or newer and `@veil-runtime/core` `>=1.1.0 <2`.
The published npm README may lag this source tree until a later package version is published.

## Install

```bash
npm install @veil-runtime/core@1.2.0 @veil-runtime/capabilities-xml@0.1.0
```

Peer dependencies: `@veil-runtime/core` `>=1.1.0 <2`.
Package dependencies: `saxes` `6.0.0`.

Native or vendor drivers, when present, may need local build tools.

## Register and execute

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

Register the module with `runtime.use(...)` before submitting a plan. Registration grants no authority.
The default Core authorizer allows `read` risk and denies `write` and `destructive` risk.

## Configuration

`createXmlModule()` takes no host configuration. All operations are deterministic reads.

Factory: `createXmlModule`.

## Operations

| Operation | Risk | Inputs | Outputs |
| --- | --- | --- | --- |
| `data.xml.parseTree` | read | `xml`:string | `json`:string |
| `data.xml.selectText` | read | `xml`:string, `path`:string | `values`:string[] |
| `data.xml.renameElement` | read | `xml`:string, `from`:string, `to`:string | `xml`:string |

The authoritative schemas are in the package `catalogue.json` and the
[capability operation reference](../reference/capability-operations.html).

## Security boundaries and limitations

Input is limited to 200000 UTF-8 bytes, 2000 elements, depth 32, 20 attributes per element and 100000 decoded text characters. DTDs are rejected. The tree operation returns JSON text. `selectText` follows direct-child element names. `renameElement` rejects mixed content with non-whitespace parent text. Namespaces, schema validation and general XSLT are not claimed.

Host applications own credentials, allowlists, authorization, provider lifetime and external-service qualification.
A successful job does not prove exactly-once external effects.

