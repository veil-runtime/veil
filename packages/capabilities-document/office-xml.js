'use strict';
const { SaxesParser } = require('saxes');
function parseXml(xml) {
  const parser = new SaxesParser({ xmlns: false });
  const stack = [];
  let root;
  let nodes = 0;
  let characters = 0;
  parser.on('doctype', () => { throw new Error('Office XML DTD is forbidden'); });
  parser.on('processinginstruction', item => {
    if (item.target.toLowerCase() !== 'xml') throw new Error('Office XML processing instruction is forbidden');
  });
  parser.on('opentag', tag => {
    if (++nodes > 5000 || stack.length >= 8 || Object.keys(tag.attributes).length > 8) {
      throw new Error('Office XML XML structure limit exceeded');
    }
    const node = { name: tag.name, attrs: tag.attributes, children: [], text: '' };
    if (stack.length) stack.at(-1).children.push(node);
    else if (root) throw new Error('Multiple Office XML XML roots');
    else root = node;
    stack.push(node);
  });
  const addText = value => {
    characters += value.length;
    if (characters > 100000) throw new Error('Office XML XML text limit exceeded');
    if (stack.length) stack.at(-1).text += value;
  };
  parser.on('text', addText);
  parser.on('cdata', () => { throw new Error('Office XML CDATA is unsupported'); });
  parser.on('closetag', () => { stack.pop(); });
  parser.write(xml).close();
  if (!root || stack.length) throw new Error('Office XML XML root is required');
  return root;
}
function exact(node, name, children, attributes) {
  if (!node || node.name !== name || node.text.trim() ||
      node.children.some(child => !children.includes(child.name)) ||
      Object.keys(node.attrs).some(key => !attributes.includes(key))) {
    throw new Error(`Unsupported Office XML ${name} structure`);
  }
  return node;
}
module.exports = { parseXml, exact };
