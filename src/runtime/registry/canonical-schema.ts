import Ajv2020, { type ErrorObject, type ValidateFunction } from 'ajv/dist/2020.js';
import type { CapabilityJsonSchema } from './capability.js';

const DIALECT = 'https://json-schema.org/draft/2020-12/schema';
const keywords = new Set(['type', 'description', 'properties', 'required',
  'additionalProperties', 'items', 'minItems', 'maxItems', 'minLength',
  'maxLength', 'minimum', 'maximum', 'enum', 'const']);
const types = new Set(['object', 'array', 'string', 'number', 'integer', 'boolean', 'null']);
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

function inspect(value: unknown, path: string, depth: number): void {
  if (!isRecord(value) || depth > 32) throw new Error(`Invalid capability JSON Schema at ${path}`);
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
    for (const [key, child] of Object.entries(value.properties)) inspect(child, `${path}/properties/${key}`, depth + 1);
  }
  if (value.items !== undefined) inspect(value.items, `${path}/items`, depth + 1);
  if (value.required !== undefined) {
    if (!Array.isArray(value.required) || !value.required.every(item => typeof item === 'string') ||
      new Set(value.required).size !== value.required.length) throw new Error(`Invalid required at ${path}`);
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

export function compileCapabilitySchema(schema: CapabilityJsonSchema, rootObject: boolean): CompiledSchema {
  inspect(schema, '', 0);
  if (rootObject && schema.type !== 'object') throw new Error('Capability input JSON Schema root must be an object');
  // JSON serialization detaches author-owned objects and excludes executable values.
  const copy = JSON.parse(JSON.stringify(schema)) as CapabilityJsonSchema;
  const validate: ValidateFunction = ajv.compile({ $schema: DIALECT, ...copy });
  return {
    schema: copy,
    validate(value) {
      if (validate(value)) return [];
      return (validate.errors ?? []).map(issue);
    },
  };
}

export function copyCapabilitySchema(schema: CapabilityJsonSchema): CapabilityJsonSchema {
  return JSON.parse(JSON.stringify(schema)) as CapabilityJsonSchema;
}
