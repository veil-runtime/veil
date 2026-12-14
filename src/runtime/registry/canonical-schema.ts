import Ajv2020, { type ErrorObject, type ValidateFunction } from 'ajv/dist/2020.js';
import { isProxy } from 'node:util/types';
import type { CapabilityJsonSchema } from './capability.js';

const DIALECT = 'https://json-schema.org/draft/2020-12/schema';
const keywords = new Set(['type', 'description', 'properties', 'required',
  'additionalProperties', 'items', 'minItems', 'maxItems', 'minLength',
  'maxLength', 'minimum', 'maximum', 'enum', 'const']);
const types = new Set(['object', 'array', 'string', 'number', 'integer', 'boolean', 'null']);
const unsafeNames = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_SCHEMA_NODES = 512;
const MAX_SCHEMA_VALUES = 2048;
const MAX_SCHEMA_TEXT = 65536;
const MAX_VALUE_NODES = 10000;
const MAX_VALUE_DEPTH = 64;
const MAX_VALUE_TEXT = 1048576;
const ajv = new Ajv2020({ allErrors: true, strict: true, validateFormats: false });

export interface CanonicalIssue {
  readonly path: string;
  readonly keyword: string;
  readonly message: string;
}

export interface CompiledSchema {
  readonly schema: CapabilityJsonSchema;
  validate(value: unknown): readonly CanonicalIssue[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isScalar(value: unknown): value is string | number | boolean | null {
  return value === null || typeof value === 'string' || typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value));
}

function matchesType(value: string | number | boolean | null, type: unknown): boolean {
  if (type === 'null') return value === null;
  if (type === 'integer') return typeof value === 'number' && Number.isInteger(value);
  return typeof value === type;
}

function captureSchema(value: unknown, depth = 0, state = { count: 0, text: 0, seen: new Set<object>() }): unknown {
  if (++state.count > MAX_SCHEMA_VALUES || depth > 64) throw new Error('Capability JSON Schema is too complex');
  if (typeof value === 'string') {
    state.text += value.length;
    if (state.text > MAX_SCHEMA_TEXT) throw new Error('Capability JSON Schema text budget exceeded');
    return value;
  }
  if (value === null || typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value))) return value;
  if (typeof value !== 'object') throw new Error('Capability JSON Schema contains a non-JSON value');
  if (isProxy(value)) throw new Error('Capability JSON Schema contains a Proxy');
  if (state.seen.has(value)) throw new Error('Capability JSON Schema contains a cycle or shared object');
  state.seen.add(value);
  if (Array.isArray(value)) {
    if (Object.getPrototypeOf(value) !== Array.prototype ||
      Object.keys(value).length !== value.length ||
      Object.getOwnPropertySymbols(value).length > 0)
      throw new Error('Invalid capability JSON Schema array');
    const result: unknown[] = [];
    for (let index = 0; index < value.length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value'))
        throw new Error('Capability JSON Schema contains an array accessor');
      result.push(captureSchema(descriptor.value, depth + 1, state));
    }
    return result;
  }
  if (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)
    throw new Error('Invalid capability JSON Schema object');
  const entries: [string, unknown][] = [];
  for (const [key, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(value))) {
    state.text += key.length;
    if (state.text > MAX_SCHEMA_TEXT) throw new Error('Capability JSON Schema text budget exceeded');
    if (!descriptor.enumerable || !Object.hasOwn(descriptor, 'value'))
      throw new Error('Capability JSON Schema contains an accessor or hidden property');
    entries.push([key, captureSchema(descriptor.value, depth + 1, state)]);
  }
  if (Object.getOwnPropertySymbols(value).length > 0) throw new Error('Capability JSON Schema contains a symbol');
  return Object.fromEntries(entries);
}

function inspect(value: unknown, path: string, depth: number, state: { nodes: number; seen: Set<object> }): void {
  if (!isRecord(value) || depth > 32) throw new Error(`Invalid capability JSON Schema at ${path}`);
  if (++state.nodes > MAX_SCHEMA_NODES || state.seen.has(value))
    throw new Error(`Capability JSON Schema is too complex at ${path}`);
  state.seen.add(value);
  if (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)
    throw new Error(`Invalid capability JSON Schema object at ${path}`);
  for (const descriptor of Object.values(Object.getOwnPropertyDescriptors(value))) {
    if (!Object.hasOwn(descriptor, 'value')) throw new Error(`Invalid capability JSON Schema accessor at ${path}`);
  }
  if (Object.getOwnPropertySymbols(value).length > 0) throw new Error(`Invalid capability JSON Schema symbol at ${path}`);
  for (const key of Object.keys(value)) {
    if (!keywords.has(key)) throw new Error(`Unsupported capability JSON Schema keyword '${key}' at ${path}`);
  }
  if (!types.has(value.type as string)) throw new Error(`Unsupported capability JSON Schema type at ${path}`);
  const type = value.type;
  const allowed = new Set(['type', 'description', 'enum', 'const']);
  if (type === 'object') ['properties', 'required', 'additionalProperties'].forEach(key => allowed.add(key));
  if (type === 'array') ['items', 'minItems', 'maxItems'].forEach(key => allowed.add(key));
  if (type === 'string') ['minLength', 'maxLength'].forEach(key => allowed.add(key));
  if (type === 'number' || type === 'integer') ['minimum', 'maximum'].forEach(key => allowed.add(key));
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) throw new Error(`Capability JSON Schema keyword '${key}' does not apply at ${path}`);
  }
  if (value.properties !== undefined) {
    if (!isRecord(value.properties)) throw new Error(`Invalid properties at ${path}`);
    for (const [key, child] of Object.entries(value.properties)) {
      if (unsafeNames.has(key)) throw new Error(`Unsafe capability JSON Schema property '${key}' at ${path}`);
      inspect(child, `${path}/properties/${key}`, depth + 1, state);
    }
  }
  if (value.items !== undefined) inspect(value.items, `${path}/items`, depth + 1, state);
  if (value.required !== undefined) {
    if (!Array.isArray(value.required) || !value.required.every(item => typeof item === 'string') ||
      new Set(value.required).size !== value.required.length) throw new Error(`Invalid required at ${path}`);
    if (value.required.some(name => unsafeNames.has(name) || !Object.hasOwn(value.properties ?? {}, name)))
      throw new Error(`Required properties must be declared and safe at ${path}`);
  }
  for (const key of ['minItems', 'maxItems', 'minLength', 'maxLength', 'minimum', 'maximum']) {
    if (value[key] !== undefined && (typeof value[key] !== 'number' || !Number.isFinite(value[key])))
      throw new Error(`Invalid ${key} at ${path}`);
  }
  if (value.additionalProperties !== undefined && typeof value.additionalProperties !== 'boolean')
    throw new Error(`Invalid additionalProperties at ${path}`);
  if (value.description !== undefined && typeof value.description !== 'string') throw new Error(`Invalid description at ${path}`);
  if (value.enum !== undefined && (!Array.isArray(value.enum) || value.enum.length === 0 ||
    !value.enum.every(item => isScalar(item) && matchesType(item, type)))) throw new Error(`Invalid enum at ${path}`);
  if (value.const !== undefined && (!isScalar(value.const) || !matchesType(value.const, type)))
    throw new Error(`Invalid const at ${path}`);
  if ((value.enum !== undefined || value.const !== undefined) &&
    ['minLength', 'maxLength', 'minimum', 'maximum'].some(key => value[key] !== undefined))
    throw new Error(`Value bounds cannot be combined with enum or const at ${path}`);
}

function issue(error: ErrorObject): CanonicalIssue {
  const property = error.keyword === 'required' ? error.params.missingProperty
    : error.keyword === 'additionalProperties' ? error.params.additionalProperty : undefined;
  const extra = property === undefined ? '' : `/${String(property).replaceAll('~', '~0').replaceAll('/', '~1')}`;
  return { path: `${error.instancePath}${extra}`, keyword: error.keyword,
    message: error.message ?? 'Schema validation failed' };
}

export function checkCapabilityValueBudget(value: unknown): CanonicalIssue | undefined {
  const stack: ({ value: unknown; path: string; depth: number } | { exit: object })[] = [{ value, path: '', depth: 0 }];
  const active = new Set<object>();
  let nodes = 0;
  let textLength = 0;
  const fail = (path: string, keyword: string, message: string): CanonicalIssue => ({ path, keyword, message });
  const pointer = (key: string): string => key.replaceAll('~', '~0').replaceAll('/', '~1');
  while (stack.length > 0) {
    const current = stack.pop()!;
    if ('exit' in current) { active.delete(current.exit); continue; }
    if (++nodes > MAX_VALUE_NODES) return fail(current.path, 'maxValueNodes', `must contain no more than ${MAX_VALUE_NODES} values`);
    if (current.depth > MAX_VALUE_DEPTH) return fail(current.path, 'maxValueDepth', `must nest no deeper than ${MAX_VALUE_DEPTH} levels`);
    const item = current.value;
    if (typeof item === 'string') {
      textLength += item.length;
      if (textLength > MAX_VALUE_TEXT) return fail(current.path, 'maxValueText', `must contain no more than ${MAX_VALUE_TEXT} text characters`);
      continue;
    }
    if (typeof item === 'number' && !Number.isFinite(item))
      return fail(current.path, 'jsonValue', 'must contain finite numbers');
    if (item === null || typeof item === 'boolean' || typeof item === 'number' || item === undefined) continue;
    if (typeof item !== 'object') return fail(current.path, 'jsonValue', 'must contain only JSON-compatible values');
    if (isProxy(item)) return fail(current.path, 'jsonValue', 'must not contain Proxy values');
    const prototype = Object.getPrototypeOf(item);
    if (prototype !== Object.prototype && prototype !== null && !(Array.isArray(item) && prototype === Array.prototype))
      return fail(current.path, 'jsonValue', 'must contain only plain objects and arrays');
    if (active.has(item)) return fail(current.path, 'jsonValue', 'must not contain cycles');
    active.add(item);
    stack.push({ exit: item });
    if (Array.isArray(item)) {
      if (item.length > MAX_VALUE_NODES) return fail(current.path, 'maxValueNodes', `array must contain no more than ${MAX_VALUE_NODES} items`);
      for (let index = item.length - 1; index >= 0; index--) {
        const descriptor = Object.getOwnPropertyDescriptor(item, String(index));
        if (!descriptor) continue;
        if (!descriptor.enumerable || !Object.hasOwn(descriptor, 'value'))
          return fail(`${current.path}/${index}`, 'jsonValue', 'must contain only enumerable data properties');
        stack.push({ value: descriptor.value, path: `${current.path}/${index}`, depth: current.depth + 1 });
      }
      continue;
    }
    const descriptors = Object.getOwnPropertyDescriptors(item);
    for (const [key, descriptor] of Object.entries(descriptors)) {
      const path = `${current.path}/${pointer(key)}`;
      if (!descriptor.enumerable || !Object.hasOwn(descriptor, 'value'))
        return fail(path, 'jsonValue', 'must contain only enumerable data properties');
      textLength += key.length;
      if (textLength > MAX_VALUE_TEXT) return fail(path, 'maxValueText', `must contain no more than ${MAX_VALUE_TEXT} text characters`);
      stack.push({ value: descriptor.value, path, depth: current.depth + 1 });
    }
  }
  return undefined;
}

export function compileCapabilitySchema(schema: CapabilityJsonSchema, rootObject: boolean): CompiledSchema {
  const copy = captureSchema(schema) as CapabilityJsonSchema;
  inspect(copy, '', 0, { nodes: 0, seen: new Set() });
  if (rootObject && copy.type !== 'object') throw new Error('Capability input JSON Schema root must be an object');
  const validate: ValidateFunction = ajv.compile({ $schema: DIALECT, ...copy });
  return {
    schema: copy,
    validate(value) {
      const budgetIssue = checkCapabilityValueBudget(value);
      if (budgetIssue) return [budgetIssue];
      if (validate(value)) return [];
      return (validate.errors ?? []).map(issue);
    },
  };
}

export function copyCapabilitySchema(schema: CapabilityJsonSchema): CapabilityJsonSchema {
  return JSON.parse(JSON.stringify(schema)) as CapabilityJsonSchema;
}
