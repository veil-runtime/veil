'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { OperatorRuntime } = require('../../../dist/index.js');
const { createXmlModule } = require('../index.js');
function host(authorizer = { async authorize() { return { decision: 'allow' }; } }) {
  const runtime = new OperatorRuntime({ state: 'isolated', authorizer });
  runtime.use(createXmlModule());
  return runtime;
}
const run = (runtime, capability, input) => runtime.executePlan({ version: '1.0', steps: [{ id: 'one', capability, input }] });

test('manifest and catalogue match canonical contracts', () => {
  const moduleDefinition = createXmlModule();
  assert.deepEqual(moduleDefinition.manifest.capabilities, moduleDefinition.capabilities.map(item => item.name));
  assert.deepEqual(require('../catalogue.json').capabilities.map(item => item.name), moduleDefinition.manifest.capabilities);
  assert.ok(moduleDefinition.capabilities.every(item => item.inputJsonSchema && item.outputJsonSchema));
});

test('parse, select and rename bounded XML', async () => {
  const runtime = host();
  const xml = '<items><item id="1">Ada &amp; Bob</item><item id="2"><![CDATA[Cleo]]></item></items>';
  const parsed = JSON.parse((await run(runtime, 'data.xml.parseTree', { xml })).result.json);
  assert.equal(parsed.name, 'items');
  assert.equal(parsed.children[0].attributes.id, '1');
  assert.deepEqual((await run(runtime, 'data.xml.selectText', { xml, path: 'items/item' })).result,
    { values: ['Ada & Bob', 'Cleo'] });
  assert.deepEqual((await run(runtime, 'data.xml.renameElement', { xml, from: 'item', to: 'entry' })).result,
    { xml: '<items><entry id="1">Ada &amp; Bob</entry><entry id="2">Cleo</entry></items>' });
  await runtime.dispose();
});

test('DTD, malformed XML, depth and mixed content fail', async () => {
  const runtime = host();
  for (const xml of [
    '<!DOCTYPE x [<!ENTITY a "boom">]><x>&a;</x>',
    '<!DOCTYPE x SYSTEM "file:///etc/passwd"><x/>',
    '<x><bad></x>',
    '<x>' + '<a>'.repeat(33) + '</a>'.repeat(33) + '</x>',
  ]) assert.equal((await run(runtime, 'data.xml.parseTree', { xml })).status, 'failed');
  assert.equal((await run(runtime, 'data.xml.selectText', { xml: '<x/>', path: 'x/../bad' })).status, 'failed');
  assert.equal((await run(runtime, 'data.xml.renameElement', { xml: '<p>A<b>B</b>C</p>', from: 'b', to: 'strong' })).status, 'failed');
  await runtime.dispose();
});

test('invalid input and denial prevent execution', async () => {
  let authorizations = 0;
  const runtime = host({ async authorize() { authorizations++; return { decision: 'deny' }; } });
  await assert.rejects(() => run(runtime, 'data.xml.parseTree', { xml: '' }));
  assert.equal(authorizations, 0);
  assert.notEqual((await run(runtime, 'data.xml.parseTree', { xml: '<x/>' })).status, 'completed');
  assert.equal(authorizations, 1);
  await runtime.dispose();
});
