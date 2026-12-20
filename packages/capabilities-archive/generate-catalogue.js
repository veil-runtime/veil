'use strict';
const fs = require('node:fs');
const manifest = require('./package.json');
const metadata = require('./metadata.json');
const { createArchiveModule } = require('./index.js');
const moduleDefinition = createArchiveModule();
if (JSON.stringify(moduleDefinition.capabilities.map(item => item.name)) !== JSON.stringify(moduleDefinition.manifest.capabilities) ||
    moduleDefinition.capabilities.length !== Object.keys(metadata.capabilities).length) throw new Error('Catalogue mismatch');
fs.writeFileSync(__dirname + '/catalogue.json', JSON.stringify({ package: manifest.name, version: manifest.version,
  corePeer: manifest.peerDependencies['@veil-runtime/core'], qualification: metadata.qualification,
  capabilities: moduleDefinition.capabilities.map(item => ({ name: item.name, version: item.version,
    description: item.description, risk: item.risk, inputJsonSchema: item.inputJsonSchema,
    outputJsonSchema: item.outputJsonSchema, ...metadata.capabilities[item.name] })) }, null, 2) + '\n');
