# Independent document fixtures

These files are test inputs only; they are excluded from the published package.

| Files | Source and provenance | Licence |
| --- | --- | --- |
| `word-paragraph.docx`, `word-tables.docx` | Mammoth 1.13.1 test data (`node_modules/mammoth/test/test-data/`). Their package metadata identifies Microsoft Office Word. This is producer metadata, not independent proof of every Office version. SHA-256: `7d89bf44b4d6940234efb6973d24706c881aa875bb794bfbe54efd92f9c6cf3e`, `9f75a82d36530d91989a43fcb8940f2e753051787714cecbf6a1f49a22e58ded`. | BSD-2-Clause; see `mammoth-fixture-license.txt`. |
| `sheetparity-*.xlsx` | [SheetParity CC0 fixture corpus](https://github.com/Atomics-hub/sheetparity), commit `1a09f01f5f9c15cb1a724f7f0eeef10aabb6faae`; synthetic workbooks selected from its manifest. | CC0-1.0; see `sheetparity-fixture-license.txt`. |

SheetParity SHA-256 values: `good-03-dates` `c2505cc46ca1736fc019565b111738e6b9d170ff9a29109a2c608efe4e448200`; `good-18-multiple-sheets` `682e2243f654b20bbcf484d1c2d22527080bfd7e23a6fa7eb4134c454964d2fa`; `bad-09-malformed-workbook-xml` `a6aa6e4347c913f7ccdf522c31c08d451b7582186f2c778053ea4e42bb8fb124`; `bad-11-broken-relationship-target` `7e29c832360ab063f59bcd6340bdc3deead60d1257d57132b01f8721c1bd5b61`; `bad-17-stale-cache-d6` `f351ed0b57c8870f72d1c88a70ad12a5802d99be48aacd26df79fd0781003ec8`.

The stale formula fixture checks that the reader returns the stored cache literally. It does not recalculate formulas. These fixtures add compatibility evidence but do not establish all Excel or Word producer/version behavior.
