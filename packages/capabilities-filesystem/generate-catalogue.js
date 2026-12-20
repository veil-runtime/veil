'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createFilesystemModule } = require('./index.js');
const metadata = require('./metadata.json');
const moduleDefinition = createFilesystemModule({ root: os.tmpdir() });
const names = moduleDefinition.capabilities.map(item => item.name);
if (JSON.stringify(names) !== JSON.stringify(moduleDefinition.manifest.capabilities) ||
  names.some(name => !Object.hasOwn(metadata.capabilities, name)) ||
  names.length !== Object.keys(metadata.capabilities).length) throw new Error('Catalogue metadata mismatch');
const catalogue = { package: moduleDefinition.manifest.name, version: moduleDefinition.manifest.version,
  corePeer: require('./package.json').peerDependencies['@veil-runtime/core'], qualification: metadata.qualification,
  capabilities: moduleDefinition.capabilities.map(item => ({ name: item.name, version: item.version,
    description: item.description, risk: item.risk, inputJsonSchema: item.inputJsonSchema,
    outputJsonSchema: item.outputJsonSchema, ...metadata.capabilities[item.name] })) };
fs.writeFileSync(path.join(__dirname, 'catalogue.json'), JSON.stringify(catalogue, null, 2) + '\n');
