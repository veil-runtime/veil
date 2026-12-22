'use strict';
const { parentPort, workerData } = require('node:worker_threads');
const mammoth = require('mammoth');

mammoth.extractRawText({ buffer: Buffer.from(workerData) }).then(({ value }) => {
  if (typeof value !== 'string' || value.length > 100000) throw new Error('DOCX text limit exceeded');
  parentPort.postMessage({ result: { text: value } });
}).catch(error => parentPort.postMessage({ error: error.message || 'DOCX parsing failed' }));
