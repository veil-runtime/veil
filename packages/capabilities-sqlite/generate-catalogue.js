'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createSqliteModule } = require('./index.js');
const metadata = require('./metadata.json');
const moduleDefinition = createSqliteModule({ listTables() {}, listColumns() {}, select() {}, insert() {}, batchInsert() {}, update() {}, delete() {} });
const names = moduleDefinition.capabilities.map(item => item.name);
if (JSON.stringify(names) !== JSON.stringify(moduleDefinition.manifest.capabilities) ||
    names.length !== Object.keys(metadata.capabilities).length ||
    names.some(name => !Object.hasOwn(metadata.capabilities, name))) throw new Error('Catalogue mismatch');
const catalogue = { package: moduleDefinition.manifest.name, version: moduleDefinition.manifest.version,
  corePeer: require('./package.json').peerDependencies['@veil-runtime/core'], qualification: metadata.qualification,
  capabilities: moduleDefinition.capabilities.map(item => ({ name: item.name, version: item.version,
    description: item.description, risk: item.risk, inputJsonSchema: item.inputJsonSchema,
    outputJsonSchema: item.outputJsonSchema, ...metadata.capabilities[item.name] })) };
fs.writeFileSync(path.join(__dirname, 'catalogue.json'), JSON.stringify(catalogue, null, 2) + '\n');
