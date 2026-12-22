'use strict';
const { Worker } = require('node:worker_threads');
const path = require('node:path');

function readPdfText(encoded, signal) {
  if (typeof encoded !== 'string' || !encoded || encoded.length > 2800000 ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) {
    throw new Error('Invalid PDF base64');
  }
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.length > 2000000 || !bytes.subarray(0, 8).toString('ascii').startsWith('%PDF-')) {
    throw new Error('Unsupported PDF input');
  }
  if (signal?.aborted) throw new Error('Operation cancelled');
  return new Promise((resolve, reject) => {
    const worker = new Worker(path.join(__dirname, 'pdf-reader-worker.js'), {
      workerData: bytes, resourceLimits: { maxOldGenerationSizeMb: 64, maxYoungGenerationSizeMb: 16, stackSizeMb: 2 },
    });
    let settled = false;
    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      worker.terminate().catch(() => {});
      if (error) reject(error); else resolve(result);
    };
    const abort = () => finish(new Error('Operation cancelled'));
    const timer = setTimeout(() => finish(new Error('PDF parsing time limit exceeded')), 3000);
    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) abort();
    worker.once('message', message => message.error ? finish(new Error(message.error)) : finish(null, message.result));
    worker.once('error', error => finish(error));
    worker.once('exit', code => { if (code !== 0) finish(new Error('PDF parser worker exited')); });
  });
}
module.exports = { readPdfText };
