'use strict';
const fs = require('node:fs');
const { createSqlServerModule } = require('./index.js');
const metadata = require('./metadata.json');
const manifest = require('./package.json');
const provider = Object.fromEntries(['validate', 'listTables', 'listColumns', 'select', 'insert', 'batchInsert', 'update', 'delete'].map(name => [name, () => {}]));
const moduleDefinition = createSqlServerModule(provider);
const capabilities = moduleDefinition.capabilities;
if (JSON.stringify(capabilities.map(item => item.name)) !== JSON.stringify(moduleDefinition.manifest.capabilities) ||
    capabilities.length !== Object.keys(metadata.capabilities).length ||
    capabilities.some(item => !Object.hasOwn(metadata.capabilities, item.name))) throw new Error('Catalogue mismatch');
fs.writeFileSync(__dirname + '/catalogue.json', JSON.stringify({ package: manifest.name, version: manifest.version,
  corePeer: manifest.peerDependencies['@veil-runtime/core'], qualification: metadata.qualification,
  capabilities: capabilities.map(item => ({ name: item.name, version: item.version, description: item.description,
    risk: item.risk, inputJsonSchema: item.inputJsonSchema, outputJsonSchema: item.outputJsonSchema,
    ...metadata.capabilities[item.name] })) }, null, 2) + '\n');
