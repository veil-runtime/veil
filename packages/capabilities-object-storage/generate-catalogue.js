'use strict';

const fs = require('node:fs');
const { createObjectStorageModule } = require('./index.js');
const metadata = require('./metadata.json');
const manifest = require('./package.json');
const moduleDefinition = createObjectStorageModule({ bucket: 'sample', provider: {
  async get() { return null; }, async put() {}, async delete() {}, async list() { return []; },
} });
const capabilities = moduleDefinition.capabilities;
if (JSON.stringify(moduleDefinition.manifest.capabilities) !== JSON.stringify(capabilities.map(item => item.name)) ||
  capabilities.length !== Object.keys(metadata.capabilities).length ||
  capabilities.some(item => !Object.prototype.hasOwnProperty.call(metadata.capabilities, item.name))) {
  throw new Error('Object storage metadata mismatch');
}
fs.writeFileSync(__dirname + '/catalogue.json', JSON.stringify({
  package: manifest.name, version: manifest.version,
  corePeer: manifest.peerDependencies['@veil-runtime/core'], qualification: metadata.qualification,
  capabilities: capabilities.map(item => ({ name: item.name, version: item.version,
    description: item.description, risk: item.risk, inputJsonSchema: item.inputJsonSchema,
    outputJsonSchema: item.outputJsonSchema, ...metadata.capabilities[item.name] })),
}, null, 2) + '\n');
