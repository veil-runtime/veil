# @veil-runtime/capabilities-document

Bounded document generation and strict inline-string XLSX reading for Veil Core `>=1.1.0 <2`, including the 1.2.0 candidate. Register
`createDocumentModule()` explicitly with `OperatorRuntime.use`. The host owns
authorization. All eleven operations are deterministic and have no external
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
`document.pdf.readAsciiText` extracts those lines only from the exact bounded
one-page ASCII format emitted by this package. It checks the text commands,
regenerates the PDF and requires a byte-for-byte match. Arbitrary PDFs,
encrypted files, scanned pages and active content are rejected; this reader
does not claim general native-text extraction.
`document.xlsx.generateStrings` produces a single `Sheet1` workbook with
inline string cells, up to 20 columns, 1000 data rows and 200000 text characters.
Strings are XML escaped and stored as strings, so formula-looking input is not
executed as a formula. It returns base64 XLSX bytes.

`document.xlsx.readInlineStrings` reads only a small, dense, one-sheet XLSX
subset with inline string cells. It returns the sheet name, header strings and
up to 100 data rows of at most 20 cells each. The strict ZIP reader requires
exactly the five expected XML parts, at most 750000 compressed/uncompressed
bytes overall, at most 100000 text characters per ZIP entry and a 1000:1
DEFLATE ratio ceiling. XML parsing caps nodes, depth, attributes and text.
Formulas, shared strings, sparse sheets, dates, external relationships,
additional parts, macros and embedded objects are rejected. Cells are returned
as literal text; formula-looking inline strings are not evaluated. The reader
is qualified against the package writer and hostile local fixtures; general
office-suite workbook compatibility is unverified.

`document.xlsx.readWorkbook` accepts ordinary XLSX worksheets with shared
strings, numeric and boolean cells, dates and cached formula values. It returns
up to ten sheets, each with at most 1001 rows and 40 cells per row. Worksheet
dimension, row and cell references are checked before the workbook is materialized.
Parsing runs in a separate process with a 64 MiB JavaScript heap and a five-second
deadline; parser failure or exhaustion fails the capability while the host survives.
Each cell has a kind
and string value; formulas are never evaluated. ZIP input is capped at 2 MB
and preflight limits entries and declared expansion before parsing.
Unsupported or malformed workbooks fail. The independent Python ZIP fixture
covers shared strings, numbers, a cached formula and two sheets. An ExcelJS
workbook covers styled dates, booleans and multiple sheets; office-suite
compatibility remains unverified. Styled date cells are returned as UTC ISO
timestamps; unstyled serials remain numbers. Local adversarial fixtures cover
duplicate paths, external relationships, active parts, DTDs and expansion bounds.

`document.pdf.readText` extracts native page text with PDF.js in a worker with
a three-second deadline and 64 MiB old-generation heap limit. Input is capped
at 2 MB, output at 20 pages and 100000 characters. It does not OCR scanned
pages, render annotations or execute document actions. PDFKit fixtures cover
two pages, encrypted input and the 20-page ceiling. PDF text order follows
the parser's page text items and may differ from visual reading order.

`document.docx.extractText` uses Mammoth in an isolated worker after ZIP
preflight. It accepts at most 2 MB compressed input, 200 entries and 8 MB
declared expansion, and returns at most 100000 plain-text characters. External
relationships, macros, embedded objects, DTDs and links are rejected. It does
not preserve layout or rich formatting. A third-party DOCX library fixture
covers headings, paragraphs and table text; office-suite compatibility remains
unverified.

`document.docx.readText` extracts bounded plain paragraphs, headings and
rectangular tables from a three-part DOCX subset. It returns ordered blocks;
table rows use tabs between cells and newlines between rows. ZIP inflation and
XML structure are bounded. DTDs, external relationships, macros, embedded
objects, field instructions, extra package parts and unsupported Word markup
are rejected. The local fixture uses Python's ZIP writer and a synthetic Word
document; compatibility with office-suite DOCX files is unverified.

General HTML transformation is deferred pending separate bounded parser and security review. Cancellation is checked around synchronous generation and parsing;
large outputs are limited by canonical schemas and explicit bounds.
