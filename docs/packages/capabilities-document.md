---
title: Documents package
description: Install, configure and execute @veil-runtime/capabilities-document.
---
# @veil-runtime/capabilities-document

Generate bounded Markdown, HTML, templates, ASCII PDF and inline-string XLSX, and read supported PDF, XLSX and DOCX subsets.

Published version: `0.1.0`. Requires Node.js 24 or newer and `@veil-runtime/core` `>=1.1.0 <2`.
The published npm README may lag this source tree until a later package version is published.

## Install

```bash
npm install @veil-runtime/core@1.2.0 @veil-runtime/capabilities-document@0.1.0
```

Peer dependencies: `@veil-runtime/core` `>=1.1.0 <2`.
Package dependencies: `fflate` `0.8.4`, `mammoth` `1.13.1`, `pdfjs-dist` `6.5.438`, `read-excel-file` `9.3.30`, `saxes` `6.0.0`, `yauzl` `3.4.0`.

Native or vendor drivers, when present, may need local build tools.

## Register and execute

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

Register the module with `runtime.use(...)` before submitting a plan. Registration grants no authority.
The default Core authorizer allows `read` risk and denies `write` and `destructive` risk.

## Configuration

`createDocumentModule()` takes no host configuration. All operations are deterministic and have no credentials.

Factory: `createDocumentModule`.

## Operations

| Operation | Risk | Inputs | Outputs |
| --- | --- | --- | --- |
| `document.markdown.table` | read | `headers`:string[], `rows`:array[] | `markdown`:string |
| `document.html.report` | read | `title`:string, `sections`:object[] | `html`:string |
| `document.template.render` | read | `template`:string, `variables`:object | `text`:string |
| `document.pdf.asciiText` | read | `lines`:string[] | `pdfBase64`:string |
| `document.pdf.readAsciiText` | read | `pdfBase64`:string | `lines`:string[] |
| `document.pdf.readText` | read | `pdfBase64`:string | `pages`:string[] |
| `document.xlsx.generateStrings` | read | `headers`:string[], `rows`:array[] | `xlsxBase64`:string |
| `document.xlsx.readInlineStrings` | read | `xlsxBase64`:string | `sheetName`:string, `headers`:string[], `rows`:array[] |
| `document.xlsx.readWorkbook` | read | `xlsxBase64`:string | `sheets`:object[] |
| `document.docx.readText` | read | `docxBase64`:string | `blocks`:object[] |
| `document.docx.extractText` | read | `docxBase64`:string | `text`:string |

The authoritative schemas are in the package `catalogue.json` and the
[capability operation reference](../reference/capability-operations.html).

## Security boundaries and limitations

Markdown tables escape pipes and line breaks. HTML reports escape supplied text. Template replacement is literal plain text and is not HTML, SQL or shell escaped. PDF generation is one page of at most 40 printable ASCII lines of 100 characters. `document.pdf.readAsciiText` reads only that package format. `document.pdf.readText` extracts native text from at most 20 pages and does not OCR. `document.xlsx.generateStrings` writes one inline-string sheet. `document.xlsx.readInlineStrings` accepts only the strict one-sheet inline-string subset. `document.xlsx.readWorkbook` accepts ordinary worksheets with shared strings, numbers, booleans, dates and cached formula values, and never evaluates formulae. DOCX readers enforce ZIP/XML bounds and reject macros, DTDs and external relationships. Office-suite compatibility remains unverified.

Host applications own credentials, allowlists, authorization, provider lifetime and external-service qualification.
A successful job does not prove exactly-once external effects.

