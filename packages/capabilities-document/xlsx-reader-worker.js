'use strict';
const { parseWorkbook } = require('./xlsx-reader.js');
process.once('message', encoded => {
  parseWorkbook(encoded).then(result => {
    if (process.connected) process.send({ result }, () => process.exit(0));
  }).catch(error => {
    if (process.connected) process.send({ error: error.message || 'XLSX parsing failed' }, () => process.exit(0));
  });
});
