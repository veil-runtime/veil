'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createQueueModule } = require('./index.js');
const metadata = require('./metadata.json');
const provider = { send() {}, receive() {}, acknowledge() {}, inspect() {} };
const moduleDefinition = createQueueModule({ provider, allowedQueues: ['catalogue-fixture'] });
const names = moduleDefinition.capabilities.map(item => item.name);
if (new Set(names).size !== names.length || JSON.stringify(names) !== JSON.stringify(moduleDefinition.manifest.capabilities) ||
  names.some(name => !Object.hasOwn(metadata.capabilities, name)) || names.length !== Object.keys(metadata.capabilities).length) throw new Error('Catalogue metadata mismatch');
const catalogue = { package: moduleDefinition.manifest.name, version: moduleDefinition.manifest.version,
  corePeer: require('./package.json').peerDependencies['@veil-runtime/core'], qualification: metadata.qualification,
  capabilities: moduleDefinition.capabilities.map(item => ({ name: item.name, version: item.version,
    description: item.description, risk: item.risk, inputJsonSchema: item.inputJsonSchema,
    outputJsonSchema: item.outputJsonSchema, ...metadata.capabilities[item.name] })) };
fs.writeFileSync(path.join(__dirname, 'catalogue.json'), JSON.stringify(catalogue, null, 2) + '\n');
