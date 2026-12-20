'use strict';
const fs = require('node:fs');
const manifest = require('./package.json');
const metadata = require('./metadata.json');
if (metadata.dynamicAdapter !== true || metadata.capabilities.length !== 0) throw new Error('Dynamic adapter metadata mismatch');
fs.writeFileSync(__dirname + '/catalogue.json', JSON.stringify({ package: manifest.name, version: manifest.version,
  corePeer: manifest.peerDependencies['@veil-runtime/core'], qualification: metadata.qualification,
  dynamicAdapter: true, capabilities: [] }, null, 2) + '\n');
