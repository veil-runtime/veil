import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const packagesRoot = join(root, 'packages');
const names = readdirSync(packagesRoot).filter(name => name.startsWith('capabilities-')).sort();
const records = [];
const seen = new Set();
for (const directory of names) {
  const base = join(packagesRoot, directory);
  const manifest = JSON.parse(readFileSync(join(base, 'package.json'), 'utf8'));
  const catalogue = JSON.parse(readFileSync(join(base, 'catalogue.json'), 'utf8'));
  assert.equal(catalogue.package, manifest.name);
  assert.equal(catalogue.version, manifest.version);
  assert.equal(catalogue.corePeer, manifest.peerDependencies['@veil-runtime/core']);
  assert.deepEqual(Object.keys(catalogue.qualification ?? {}).sort(),
    ['contract', 'externalService', 'functional', 'governance', 'localIntegration']);
  assert.ok(Array.isArray(catalogue.capabilities) &&
    (catalogue.capabilities.length > 0 || catalogue.dynamicAdapter === true));
  for (const capability of catalogue.capabilities) {
    assert.ok(!seen.has(capability.name), `Duplicate capability name: ${capability.name}`);
    seen.add(capability.name);
    assert.ok(['read', 'write', 'destructive'].includes(capability.risk));
    assert.ok(capability.inputJsonSchema && capability.outputJsonSchema);
    assert.ok(typeof capability.effects === 'string' && capability.effects);
    assert.ok(typeof capability.replaySafety === 'string' && capability.replaySafety);
  }
  records.push({ ...catalogue,
    capabilities: catalogue.capabilities.map(capability => ({ ...capability,
      qualification: catalogue.qualification,
      evidence: { packageTests: `${directory}/test`, packedConsumer: 'tools/qualify-capabilities.mjs' },
    })),
  });
}
const output = { formatVersion: 1, packages: records, totalCapabilities: seen.size,
  dynamicAdapters: records.filter(record => record.dynamicAdapter === true).length };
writeFileSync(join(root, 'docs/release/capability-ecosystem/catalogue.json'), JSON.stringify(output, null, 2) + '\n');
console.log(`Generated passive catalogue: ${records.length} packages, ${seen.size} capabilities`);
