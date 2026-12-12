import * as z from 'zod/v4';

import {
  CapabilityInputField,
  CapabilityJsonSchema,
} from '../../../runtime/registry/capability.js';

function createFieldSchema(
  field: CapabilityInputField
): z.ZodType {
  let schema: z.ZodType;

  switch (field.type) {
    case 'string':
      schema = z.string();
      break;

    case 'number':
      schema = z.number();
      break;

    case 'boolean':
      schema = z.boolean();
      break;

    case 'array':
      schema = z.array(z.unknown());
      break;

    case 'object':
      schema = z.record(
        z.string(),
        z.unknown()
      );
      break;

    default:
      schema = z.unknown();
      break;
  }

  if (field.description) {
    schema = schema.describe(
      field.description
    );
  }

  if (!field.required) {
    schema = schema.optional();
  }

  return schema;
}

/** Transport projection of the registered canonical contract. Runtime validation remains authoritative. */
export function createCanonicalMcpInputSchema(schema: CapabilityJsonSchema): z.ZodType {
  function convert(node: CapabilityJsonSchema): z.ZodType {
    let result: z.ZodType;
    switch (node.type) {
      case 'object': {
        const required = new Set(node.required ?? []);
        const properties = Object.fromEntries(Object.entries(node.properties ?? {}).map(([key, child]) => [
          key, required.has(key) ? convert(child) : convert(child).optional(),
        ]));
        result = node.additionalProperties === false ? z.strictObject(properties) : z.looseObject(properties);
        break;
      }
      case 'array': {
        let array = z.array(node.items ? convert(node.items) : z.unknown());
        if (node.minItems !== undefined) array = array.min(node.minItems);
        if (node.maxItems !== undefined) array = array.max(node.maxItems);
        result = array;
        break;
      }
      case 'string': {
        let string = z.string();
        if (node.minLength !== undefined) string = string.min(node.minLength);
        if (node.maxLength !== undefined) string = string.max(node.maxLength);
        result = string;
        break;
      }
      case 'integer':
      case 'number': {
        let number = node.type === 'integer' ? z.number().int() : z.number();
        if (node.minimum !== undefined) number = number.min(node.minimum);
        if (node.maximum !== undefined) number = number.max(node.maximum);
        result = number;
        break;
      }
      case 'boolean': result = z.boolean(); break;
      case 'null': result = z.null(); break;
    }
    if (node.enum) result = z.literal(node.enum as [string | number | boolean | null, ...(string | number | boolean | null)[]]);
    if (node.const !== undefined) result = z.literal(node.const);
    if (node.description) result = result.describe(node.description);
    return result;
  }
  return convert(schema);
}

export function createMcpInputSchema(
  inputSchema: Record<
    string,
    CapabilityInputField
  >
): Record<string, z.ZodType> {
  return Object.fromEntries(
    Object.entries(
      inputSchema
    ).map(
      ([name, field]) => [
        name,
        createFieldSchema(field),
      ]
    )
  );
}
