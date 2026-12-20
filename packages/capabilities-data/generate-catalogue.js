'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createDataModule } = require('./index.js');
const metadata = require('./metadata.json');

const moduleDefinition = createDataModule();
const names = moduleDefinition.capabilities.map(capability => capability.name);
if (new Set(names).size !== names.length ||
  JSON.stringify(names) !== JSON.stringify(moduleDefinition.manifest.capabilities) ||
  names.some(name => !Object.prototype.hasOwnProperty.call(metadata.capabilities, name)) ||
  Object.keys(metadata.capabilities).length !== names.length) {
  throw new Error('Catalogue metadata and module manifest must exactly match capabilities');
}
const catalogue = {
  package: moduleDefinition.manifest.name,
  version: moduleDefinition.manifest.version,
  corePeer: require('./package.json').peerDependencies['@veil-runtime/core'],
  qualification: metadata.qualification,
  capabilities: moduleDefinition.capabilities.map(capability => ({
    name: capability.name,
    version: capability.version,
    description: capability.description,
    risk: capability.risk,
    inputJsonSchema: capability.inputJsonSchema,
    outputJsonSchema: capability.outputJsonSchema,
    ...metadata.capabilities[capability.name],
  })),
};
const destination = path.join(__dirname, 'catalogue.json');
fs.writeFileSync(destination, JSON.stringify(catalogue, null, 2) + '\n');
