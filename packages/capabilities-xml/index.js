'use strict';
const { SaxesParser } = require('saxes');

const VERSION = '0.1.0';
const text = { type: 'string', minLength: 1, maxLength: 200000 };
const name = { type: 'string', minLength: 1, maxLength: 128 };
const schema = (properties, required) => ({ type: 'object', properties, required, additionalProperties: false });
const capability = (name, description, inputJsonSchema, outputJsonSchema, execute) => ({
  name, version: VERSION, description, risk: 'read', inputJsonSchema, outputJsonSchema,
  async execute(input, context) {
    if (context?.signal?.aborted) throw new Error('Operation cancelled');
    const result = execute(input);
    if (context?.signal?.aborted) throw new Error('Operation cancelled');
    return result;
  },
});
function parse(xml) {
  if (Buffer.byteLength(xml, 'utf8') > 200000) throw new Error('XML byte limit exceeded');
  const parser = new SaxesParser({ xmlns: false });
  const stack = [];
  let root;
  let nodes = 0;
  let textLength = 0;
  parser.on('doctype', () => { throw new Error('XML DTD is forbidden'); });
  parser.on('processinginstruction', instruction => {
    if (instruction.target.toLowerCase() !== 'xml') throw new Error('XML processing instructions are forbidden');
  });
  parser.on('opentag', tag => {
    if (++nodes > 2000 || stack.length >= 32) throw new Error('XML node or depth limit exceeded');
    const attrs = Object.entries(tag.attributes);
    if (attrs.length > 20 || attrs.some(([key, value]) => key.length > 128 || value.length > 2000)) throw new Error('XML attribute limit exceeded');
    const node = { name: tag.name, attributes: Object.fromEntries(attrs), children: [], text: '' };
    if (stack.length) stack.at(-1).children.push(node);
    else if (root) throw new Error('Multiple XML roots');
    else root = node;
    stack.push(node);
  });
  parser.on('text', value => {
    textLength += value.length;
    if (textLength > 100000) throw new Error('XML text limit exceeded');
    if (stack.length) stack.at(-1).text += value;
  });
  parser.on('cdata', value => {
    textLength += value.length;
    if (textLength > 100000) throw new Error('XML text limit exceeded');
    if (stack.length) stack.at(-1).text += value;
  });
  parser.on('closetag', () => { stack.pop(); });
  parser.write(xml).close();
  if (!root || stack.length) throw new Error('XML root is required');
  return root;
}
function escapeXml(value) {
  return value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);
}
function serialize(node) {
  const attributes = Object.entries(node.attributes).map(([key, value]) => ` ${key}="${escapeXml(value)}"`).join('');
  const content = escapeXml(node.text) + node.children.map(serialize).join('');
  return `<${node.name}${attributes}>${content}</${node.name}>`;
}
function validName(value) {
  return /^[A-Za-z_][A-Za-z0-9_.-]*$/.test(value) && !/^xml/i.test(value);
}
function createXmlModule() {
  const capabilities = [
    capability('data.xml.parseTree', 'Parse bounded XML into a JSON tree encoded as text.',
      schema({ xml: text }, ['xml']), schema({ json: { type: 'string', maxLength: 500000 } }, ['json']),
      ({ xml }) => {
        const json = JSON.stringify(parse(xml));
        if (json.length > 500000) throw new Error('XML JSON output limit exceeded');
        return { json };
      }),
    capability('data.xml.selectText', 'Select direct-child element paths and return text values.',
      schema({ xml: text, path: { type: 'string', minLength: 1, maxLength: 1024 } }, ['xml', 'path']),
      schema({ values: { type: 'array', maxItems: 2000, items: { type: 'string', maxLength: 100000 } } }, ['values']),
      ({ xml, path }) => {
        const segments = path.split('/');
        if (segments.length > 32 || segments.some(segment => !validName(segment))) throw new Error('Invalid element path');
        const root = parse(xml);
        if (segments[0] !== root.name) return { values: [] };
        let current = [root];
        for (const segment of segments.slice(1)) current = current.flatMap(node => node.children.filter(child => child.name === segment));
        return { values: current.map(node => node.text) };
      }),
    capability('data.xml.renameElement', 'Rename matching elements and serialize bounded XML.',
      schema({ xml: text, from: name, to: { type: 'string', minLength: 1, maxLength: 128 } }, ['xml', 'from', 'to']),
      schema({ xml: { type: 'string', maxLength: 500000 } }, ['xml']),
      ({ xml, from, to }) => {
        if (!validName(from) || !validName(to)) throw new Error('Invalid XML element name');
        const root = parse(xml);
        function rename(node) {
          if (node.children.length && node.text.trim()) throw new Error('Mixed XML content cannot be transformed');
          if (node.name === from) node.name = to;
          for (const child of node.children) rename(child);
        }
        rename(root);
        const transformed = serialize(root);
        if (transformed.length > 500000) throw new Error('XML output limit exceeded');
        return { xml: transformed };
      }),
  ];
  return { manifest: { name: '@veil-runtime/capabilities-xml', version: VERSION,
    description: 'Bounded XML data operations', capabilities: capabilities.map(item => item.name),
    operator: { minVersion: '1.1.0' } }, capabilities };
}
module.exports = { createXmlModule };
