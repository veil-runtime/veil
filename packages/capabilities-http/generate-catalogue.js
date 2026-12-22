'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHttpModule } = require('./index.js');
const metadata = require('./metadata.json');
const definitions = createHttpModule({ allowedOrigins: ['https://example.invalid'] });
const names = definitions.capabilities.map(item => item.name);
if (JSON.stringify(names) !== JSON.stringify(definitions.manifest.capabilities) ||
  names.length !== Object.keys(metadata.capabilities).length ||
  names.some(name => !Object.hasOwn(metadata.capabilities, name))) throw new Error('Catalogue mismatch');
const catalogue = { package: definitions.manifest.name, version: definitions.manifest.version,
  corePeer: require('./package.json').peerDependencies['@veil-runtime/core'], qualification: metadata.qualification,
  capabilities: definitions.capabilities.map(item => ({ name: item.name, version: item.version,
    description: item.description, risk: item.risk, inputJsonSchema: item.inputJsonSchema,
    outputJsonSchema: item.outputJsonSchema, ...metadata.capabilities[item.name] })) };
fs.writeFileSync(path.join(__dirname, 'catalogue.json'), JSON.stringify(catalogue, null, 2) + '\n');
