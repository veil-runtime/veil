'use strict';

const VERSION = '0.1.0';
const row = { type: 'object', additionalProperties: true };
const rows = { type: 'array', maxItems: 10000, items: row };
const field = { type: 'string', minLength: 1, maxLength: 128 };
const text = { type: 'string', maxLength: 1048576 };

function schema(properties, required) {
  function detach(value) {
    if (Array.isArray(value)) return value.map(detach);
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, detach(item)]));
    }
    return value;
  }
  return { type: 'object', properties: detach(properties), required, additionalProperties: false };
}

function own(record, key) {
  return Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined;
}

function primitive(value) {
  return value === null || ['string', 'number', 'boolean'].includes(typeof value);
}

function keyOf(value) {
  if (!primitive(value) || value === undefined || (typeof value === 'number' && !Number.isFinite(value))) {
    throw new Error('Selected field must contain a finite JSON scalar or null');
  }
  return JSON.stringify([value]);
}

function capability(name, description, inputJsonSchema, outputJsonSchema, execute) {
  return { name, version: VERSION, description, risk: 'read', inputJsonSchema, outputJsonSchema,
    async execute(input, context) {
      if (context?.signal?.aborted) throw new Error('Operation cancelled');
      const result = execute(input, context);
      if (context?.signal?.aborted) throw new Error('Operation cancelled');
      return result;
    },
  };
}

function parseCsv(source) {
  const table = [];
  let record = [];
  let cell = '';
  let quoted = false;
  let closed = false;
  for (let index = 0; index < source.length; index++) {
    const character = source[index];
    if (quoted) {
      if (character === '"' && source[index + 1] === '"') { cell += '"'; index++; }
      else if (character === '"') { quoted = false; closed = true; }
      else cell += character;
      continue;
    }
    if (character === '"' && !cell && !closed) { quoted = true; continue; }
    if (character === ',') { record.push(cell); cell = ''; closed = false; }
    else if (character === '\n' || character === '\r') {
      if (character === '\r' && source[index + 1] === '\n') index++;
      record.push(cell); table.push(record); record = []; cell = ''; closed = false;
      if (table.length > 10001) throw new Error('CSV row limit exceeded');
    } else if (closed || character === '"') throw new Error('Malformed CSV quoting');
    else cell += character;
  }
  if (quoted) throw new Error('Unclosed CSV quoted cell');
  if (cell || record.length || closed) { record.push(cell); table.push(record); }
  if (!table.length) throw new Error('CSV header is required');
  const header = table.shift();
  if (!header.length || header.length > 128 || header.some(name => !name || name.length > 128) ||
    new Set(header).size !== header.length || header.some(name => ['__proto__', 'constructor', 'prototype'].includes(name))) {
    throw new Error('CSV header must contain unique safe field names');
  }
  return table.map((cells, index) => {
    if (cells.length !== header.length) throw new Error(`CSV row ${index + 2} has the wrong column count`);
    return Object.fromEntries(header.map((name, column) => [name, cells[column]]));
  });
}

function csvCell(value) {
  if (typeof value !== 'string') throw new Error('CSV fields must be strings');
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

const definitions = [
  capability('data.records.filterEquals', 'Keep records whose own field equals a string value.',
    schema({ records: rows, field, value: text }, ['records', 'field', 'value']),
    schema({ records: rows }, ['records']),
    ({ records, field, value }) => ({ records: records.filter(record => own(record, field) === value) })),
  capability('data.records.select', 'Project named own fields from records.',
    schema({ records: rows, fields: { type: 'array', minItems: 1, maxItems: 128, items: field } }, ['records', 'fields']),
    schema({ records: rows }, ['records']),
    ({ records, fields }) => ({ records: records.map(record => {
      const selectedFields = new Set(fields);
      return Object.fromEntries(Object.entries(record).filter(([name]) => selectedFields.has(name)));
    }) })),
  capability('data.records.sort', 'Stably sort records by one string or finite numeric field.',
    schema({ records: rows, field, direction: { type: 'string', enum: ['asc', 'desc'] } }, ['records', 'field', 'direction']),
    schema({ records: rows }, ['records']),
    ({ records, field, direction }) => {
      const values = records.map(record => own(record, field));
      const kind = typeof values[0];
      if (values.some(value => !['string', 'number'].includes(typeof value) || typeof value !== kind ||
        (typeof value === 'number' && !Number.isFinite(value)))) {
        throw new Error('Sort field must be present with one consistent string or finite number type');
      }
      const sign = direction === 'asc' ? 1 : -1;
      return { records: records.map((record, index) => ({ record, index })).sort((a, b) => {
        const left = values[a.index];
        const right = values[b.index];
        const order = left < right ? -1 : left > right ? 1 : 0;
        return sign * order || a.index - b.index;
      }).map(item => item.record) };
    }),
  capability('data.records.deduplicate', 'Keep the first record for each scalar field value.',
    schema({ records: rows, field }, ['records', 'field']),
    schema({ records: rows }, ['records']),
    ({ records, field }) => {
      const seen = new Set();
      return { records: records.filter(record => {
        const key = keyOf(own(record, field));
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }) };
    }),
  capability('data.records.groupCount', 'Count records by a string field in first-seen order.',
    schema({ records: rows, field }, ['records', 'field']),
    schema({ groups: { type: 'array', maxItems: 10000, items: schema({ value: text, count: { type: 'integer', minimum: 1 } }, ['value', 'count']) } }, ['groups']),
    ({ records, field }) => {
      const counts = new Map();
      for (const record of records) {
        const value = own(record, field);
        if (typeof value !== 'string') throw new Error('Group field must be a string in every record');
        counts.set(value, (counts.get(value) ?? 0) + 1);
      }
      return { groups: [...counts].map(([value, count]) => ({ value, count })) };
    }),
  capability('data.json.canonicalize', 'Parse JSON and emit deterministically ordered object keys.',
    schema({ json: text }, ['json']), schema({ json: text }, ['json']),
    ({ json }) => {
      function canonical(value, depth = 0) {
        if (depth > 64) throw new Error('JSON nesting limit exceeded');
        if (Array.isArray(value)) return value.map(item => canonical(item, depth + 1));
        if (value && typeof value === 'object') {
          const sorted = Object.create(null);
          for (const key of Object.keys(value).sort()) sorted[key] = canonical(value[key], depth + 1);
          return sorted;
        }
        return value;
      }
      const output = JSON.stringify(canonical(JSON.parse(json)));
      if (output.length > 1048576) throw new Error('Canonical JSON exceeds output limit');
      return { json: output };
    }),
  capability('data.csv.parse', 'Parse header-based RFC 4180 style CSV into string records.',
    schema({ csv: text }, ['csv']), schema({ records: rows }, ['records']),
    ({ csv }) => ({ records: parseCsv(csv) })),
  capability('data.csv.generate', 'Generate CSV with explicit ordered columns from string records.',
    schema({ records: rows, fields: { type: 'array', minItems: 1, maxItems: 128, items: field } }, ['records', 'fields']),
    schema({ csv: text }, ['csv']),
    ({ records, fields }) => {
      if (new Set(fields).size !== fields.length || fields.some(name => ['__proto__', 'constructor', 'prototype'].includes(name))) {
        throw new Error('CSV fields must be unique safe names');
      }
      const lines = [fields.map(csvCell).join(',')];
      let length = lines[0].length + 2;
      for (const record of records) {
        const line = fields.map(name => csvCell(own(record, name))).join(',');
        length += line.length + 2;
        if (length > 1048576) throw new Error('CSV output limit exceeded');
        lines.push(line);
      }
      const csv = lines.join('\r\n') + '\r\n';
      if (csv.length > 1048576) throw new Error('CSV output limit exceeded');
      return { csv };
    }),
  capability('data.records.sum', 'Sum a finite numeric field across records.',
    schema({ records: rows, field }, ['records', 'field']),
    schema({ sum: { type: 'number' }, count: { type: 'integer', minimum: 0 } }, ['sum', 'count']),
    ({ records, field }) => {
      let sum = 0;
      for (const record of records) {
        const value = own(record, field);
        if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('Sum field must be finite number');
        sum += value;
      }
      if (!Number.isFinite(sum)) throw new Error('Sum exceeds finite number range');
      return { sum, count: records.length };
    }),
  capability('data.records.renameField', 'Rename one own field without overwriting a target field.',
    schema({ records: rows, from: field, to: field }, ['records', 'from', 'to']),
    schema({ records: rows }, ['records']),
    ({ records, from, to }) => {
      if (['__proto__', 'constructor', 'prototype'].includes(to)) throw new Error('Unsafe target field');
      return { records: records.map(record => {
        if (Object.prototype.hasOwnProperty.call(record, to) && to !== from) throw new Error('Target field already exists');
        return Object.fromEntries(Object.entries(record).map(([name, value]) => [name === from ? to : name, value]));
      }) };
    }),
  capability('data.records.filterNumberRange', 'Keep records whose finite numeric field lies in an inclusive range.',
    schema({ records: rows, field, minimum: { type: 'number' }, maximum: { type: 'number' } },
      ['records', 'field', 'minimum', 'maximum']),
    schema({ records: rows }, ['records']),
    ({ records, field, minimum, maximum }) => {
      if (minimum > maximum) throw new Error('Minimum exceeds maximum');
      return { records: records.filter(record => {
        const value = own(record, field);
        if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('Range field must be a finite number');
        return value >= minimum && value <= maximum;
      }) };
    }),
  capability('data.records.groupSum', 'Sum a numeric field for each string group in first-seen order.',
    schema({ records: rows, groupField: field, numberField: field }, ['records', 'groupField', 'numberField']),
    schema({ groups: { type: 'array', maxItems: 10000, items: schema({
      value: text, sum: { type: 'number' }, count: { type: 'integer', minimum: 1 },
    }, ['value', 'sum', 'count']) } }, ['groups']),
    ({ records, groupField, numberField }) => {
      const groups = new Map();
      for (const record of records) {
        const group = own(record, groupField);
        const number = own(record, numberField);
        if (typeof group !== 'string' || typeof number !== 'number' || !Number.isFinite(number)) {
          throw new Error('Group sum requires a string group and finite numeric value');
        }
        const current = groups.get(group) ?? { value: group, sum: 0, count: 0 };
        current.sum += number;
        if (!Number.isFinite(current.sum)) throw new Error('Group sum exceeds finite number range');
        current.count++;
        groups.set(group, current);
      }
      return { groups: [...groups.values()] };
    }),
  capability('data.text.replace', 'Replace all literal occurrences of a string.',
    schema({ text, search: { type: 'string', minLength: 1, maxLength: 1048576 }, replacement: text },
      ['text', 'search', 'replacement']), schema({ text }, ['text']),
    ({ text: source, search, replacement }) => {
      let projected = source.length;
      let offset = 0;
      while ((offset = source.indexOf(search, offset)) !== -1) {
        projected += replacement.length - search.length;
        if (projected > 1048576) throw new Error('Text output limit exceeded');
        offset += search.length;
      }
      const output = source.replaceAll(search, replacement);
      if (output.length > 1048576) throw new Error('Text output limit exceeded');
      return { text: output };
    }),
  capability('data.json.selectPointer', 'Select a JSON value using an RFC 6901 pointer and return JSON text.',
    schema({ json: text, pointer: { type: 'string', maxLength: 1024 } }, ['json', 'pointer']),
    schema({ json: text }, ['json']),
    ({ json, pointer }) => {
      let value = JSON.parse(json);
      if (pointer !== '') {
        if (!pointer.startsWith('/')) throw new Error('JSON pointer must start with a slash');
        const segments = pointer.slice(1).split('/');
        if (segments.length > 64) throw new Error('JSON pointer exceeds segment limit');
        for (const encoded of segments) {
          if (/~(?![01])/.test(encoded)) throw new Error('Invalid JSON pointer escape');
          const segment = encoded.replace(/~1/g, '/').replace(/~0/g, '~');
          if (Array.isArray(value)) {
            if (!/^(0|[1-9][0-9]*)$/.test(segment) || Number(segment) >= value.length) throw new Error('JSON pointer array index is absent');
            value = value[Number(segment)];
          } else if (value && typeof value === 'object' && Object.hasOwn(value, segment)) {
            value = value[segment];
          } else throw new Error('JSON pointer field is absent');
        }
      }
      const selected = JSON.stringify(value);
      if (selected.length > 1048576) throw new Error('Selected JSON exceeds output limit');
      return { json: selected };
    }),
  capability('data.records.innerJoin', 'Join records on equal scalar keys with prefixed right fields.',
    schema({ left: rows, right: rows, leftKey: field, rightKey: field,
      rightPrefix: { type: 'string', minLength: 1, maxLength: 32 } }, ['left', 'right', 'leftKey', 'rightKey', 'rightPrefix']),
    schema({ records: rows }, ['records']),
    ({ left, right, leftKey, rightKey, rightPrefix }) => {
      if (!/^[A-Za-z][A-Za-z0-9_]*_$/.test(rightPrefix)) throw new Error('Right prefix must be an identifier ending in underscore');
      const indexed = new Map();
      for (const record of right) {
        const key = keyOf(own(record, rightKey));
        if (indexed.has(key)) throw new Error('Right join keys must be unique');
        indexed.set(key, record);
      }
      const records = [];
      let outputCharacters = 0;
      for (const record of left) {
        const match = indexed.get(keyOf(own(record, leftKey)));
        if (!match) continue;
        const joined = { ...record };
        for (const [name, value] of Object.entries(match)) {
          const target = rightPrefix + name;
          if (Object.hasOwn(joined, target)) throw new Error('Join would overwrite a left field');
          Object.defineProperty(joined, target, { value, enumerable: true, writable: true, configurable: true });
        }
        outputCharacters += JSON.stringify(joined).length;
        if (outputCharacters > 1048576) throw new Error('Joined output exceeds text limit');
        records.push(joined);
      }
      return { records };
    }),
];

function createDataModule() {
  const capabilities = definitions.map(definition => ({ ...definition }));
  return {
    manifest: {
      name: '@veil-runtime/capabilities-data', version: VERSION,
      description: 'Deterministic data transformations',
      capabilities: capabilities.map(item => item.name),
      operator: { minVersion: '1.1.0' },
    },
    capabilities,
  };
}

module.exports = { createDataModule };
