'use strict';
const { parentPort, workerData } = require('node:worker_threads');
const path = require('node:path');

(async () => {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = pdfjs.getDocument({ data: new Uint8Array(workerData), useSystemFonts: false,
    disableFontFace: true, isEvalSupported: false, stopAtErrors: true,
    standardFontDataUrl: path.join(path.dirname(require.resolve('pdfjs-dist/legacy/build/pdf.mjs')), '../../standard_fonts') + path.sep });
  try {
    const document = await task.promise;
    if (document.numPages < 1 || document.numPages > 20) throw new Error('PDF page limit exceeded');
    let total = 0;
    const pages = [];
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number);
      const content = await page.getTextContent();
      if (content.items.length > 5000) throw new Error('PDF text item limit exceeded');
      let text = '';
      for (const item of content.items) {
        if (typeof item.str !== 'string') continue;
        text += item.str + (item.hasEOL ? '\n' : '');
        if (text.length > 20000) throw new Error('PDF page text limit exceeded');
      }
      total += text.length;
      if (total > 100000) throw new Error('PDF text limit exceeded');
      pages.push(text);
      page.cleanup();
    }
    parentPort.postMessage({ result: { pages } });
    await document.destroy();
  } finally {
    await task.destroy();
  }
})().catch(error => parentPort.postMessage({ error: error.message || 'PDF parsing failed' }));
