import type { PlanAdmissionIssueCode } from './plan-admission-error.js';
import { ExecutionStep } from '../planner/planner.js';
import { Capability, type CapabilityJsonSchema } from '../registry/capability.js';
import { capabilityRegistry, type CapabilityRegistry } from '../registry/registry.js';
import { checkCapabilityValueBudget, compileCapabilitySchema, type CanonicalIssue } from '../registry/canonical-schema.js';
import { isResultReference, parseResultReference } from './result-reference.js';

export interface PlanValidationError {
  code: PlanAdmissionIssueCode;
  stepIndex?: number;
  stepId: string;
  capability: string;
  field?: string;
  message: string;
}

export interface PlanValidationResult {
  valid: boolean;
  errors: PlanValidationError[];
}

const TYPE_CHECKS: Record<string, (value: unknown) => boolean> = {
  string: (value) => typeof value === 'string',
  number: (value) => typeof value === 'number' && Number.isFinite(value),
  boolean: (value) => typeof value === 'boolean',
  object: (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value),
  array: (value) => Array.isArray(value),
};

function pointer(name: string): string { return name.replaceAll('~', '~0').replaceAll('/', '~1'); }

function validateWithReferences(value: unknown, schema: CapabilityJsonSchema, path = ''): CanonicalIssue[] {
  if (isResultReference(value)) return [];
  if (collectReferences(value).length === 0) {
    return compileCapabilitySchema(schema, false).validate(value).map(issue => ({
      ...issue, path: path + issue.path,
    }));
  }
  const issues: CanonicalIssue[] = [];
  if (schema.type === 'object' && value && typeof value === 'object' && !Array.isArray(value)) {
    const object = value as Record<string, unknown>;
    for (const name of schema.required ?? []) {
      if (!Object.hasOwn(object, name)) issues.push({ path: `${path}/${pointer(name)}`,
        keyword: 'required', message: `must have required property '${name}'` });
    }
    for (const [name, child] of Object.entries(object)) {
      const childPath = `${path}/${pointer(name)}`;
      const childSchema = schema.properties?.[name];
      if (childSchema) issues.push(...validateWithReferences(child, childSchema, childPath));
      else if (schema.additionalProperties === false) issues.push({ path: childPath,
        keyword: 'additionalProperties', message: 'must NOT have additional properties' });
    }
  } else if (schema.type === 'array' && Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) issues.push({ path,
      keyword: 'minItems', message: `must NOT have fewer than ${schema.minItems} items` });
    if (schema.maxItems !== undefined && value.length > schema.maxItems) issues.push({ path,
      keyword: 'maxItems', message: `must NOT have more than ${schema.maxItems} items` });
    if (schema.items) value.forEach((item, index) => issues.push(...validateWithReferences(item, schema.items!, `${path}/${index}`)));
  } else {
    issues.push(...compileCapabilitySchema(schema, false).validate(value).map(issue => ({
      ...issue, path: path + issue.path,
    })));
  }
  return issues;
}

function validateInput(
  step: ExecutionStep,
  capability: Capability,
  allowReferences: boolean,
  registry: CapabilityRegistry
): PlanValidationError[] {
  const canonical = registry.contract(step.capability)?.input;
  if (canonical) {
    const budgetIssue = checkCapabilityValueBudget(step.input);
    const issues = budgetIssue ? [budgetIssue] : allowReferences && collectReferences(step.input).length > 0
      ? validateWithReferences(step.input, canonical.schema)
      : canonical.validate(step.input);
    return issues.map(issue => ({
      stepId: step.id,
      capability: step.capability,
      field: issue.path || '/',
      code: 'INPUT_SCHEMA_MISMATCH' as const,
      message: `Input ${issue.path || '/'} violates capability '${step.capability}' schema (${issue.keyword}: ${issue.message})`,
    }));
  }
  const errors: PlanValidationError[] = [];
  const input = step.input && typeof step.input === 'object' && !Array.isArray(step.input)
    ? step.input as Record<string, unknown>
    : {};

  for (const [field, definition] of Object.entries(capability.inputSchema ?? {})) {
    const value = input[field];
    if (definition.required && (value === undefined || value === null || value === '')) {
      errors.push({
        stepId: step.id,
        capability: step.capability,
        field,
        code: 'REQUIRED_INPUT_MISSING',
        message: `Required input '${field}' is missing for capability '${step.capability}'`,
      });
      continue;
    }

    if (value === undefined || (allowReferences && isResultReference(value))) {
      continue;
    }

    const check = TYPE_CHECKS[definition.type];
    if (!check) {
      errors.push({
        stepId: step.id,
        capability: step.capability,
        field,
        code: 'UNSUPPORTED_INPUT_SCHEMA',
        message: `Unsupported schema type '${definition.type}' for capability '${step.capability}'`,
      });
    } else if (!check(value)) {
      errors.push({
        stepId: step.id,
        capability: step.capability,
        field,
        code: 'INPUT_TYPE_MISMATCH',
        message: `Input '${field}' must be of type '${definition.type}' for capability '${step.capability}'`,
      });
    }
  }

  return errors;
}

function collectReferences(value: unknown): string[] {
  if (isResultReference(value)) return [value.$ref];
  if (Array.isArray(value)) return value.flatMap(collectReferences);
  if (value && typeof value === 'object') {
    return Object.values(value).flatMap(collectReferences);
  }
  return [];
}

export function validateStepInput(
  step: ExecutionStep,
  input: unknown,
  registry: CapabilityRegistry = capabilityRegistry
): PlanValidationResult {
  const capability = registry.get(step.capability);
  if (!capability) {
    return {
      valid: false,
      errors: [{
        stepId: step.id,
        capability: step.capability,
        code: 'UNKNOWN_CAPABILITY',
        message: `Unknown capability: ${step.capability}`,
      }],
    };
  }

  const errors = validateInput({ ...step, input }, capability, false, registry);
  return { valid: errors.length === 0, errors };
}

export function validatePlan(
  steps: readonly ExecutionStep[],
  registry: CapabilityRegistry = capabilityRegistry,
  graph = false
): PlanValidationResult {
  const errors: PlanValidationError[] = [];
  const seenStepIds = new Set<string>();

  for (const [stepIndex, step] of steps.entries()) {
    const firstIssue = errors.length;
    if (seenStepIds.has(step.id)) {
      errors.push({
        stepId: step.id,
        capability: step.capability,
        code: 'DUPLICATE_STEP_ID',
        message: `Duplicate step ID: ${step.id}`,
      });
    }

    const capability = registry.get(step.capability);
    if (!capability) {
      errors.push({
        stepId: step.id,
        capability: step.capability,
        code: 'UNKNOWN_CAPABILITY',
        message: `Unknown capability: ${step.capability}`,
      });
      for (let i = firstIssue; i < errors.length; i++) errors[i].stepIndex = stepIndex;
      seenStepIds.add(step.id);
      continue;
    }

    if (step.capabilityVersion !== undefined && step.capabilityVersion !== capability.version) {
      errors.push({
        stepId: step.id,
        capability: step.capability,
        code: 'CAPABILITY_VERSION_MISMATCH',
        message: `Capability version mismatch for '${step.capability}': requested ${step.capabilityVersion}, registered ${capability.version}`,
      });
    }

    errors.push(...validateInput(step, capability, true, registry));

    const references = registry.contract(step.capability)?.input && checkCapabilityValueBudget(step.input)
      ? [] : collectReferences(step.input);
    for (const reference of references) {
      try {
        const { stepId } = parseResultReference(reference);
        if (graph && !(Array.isArray(step.dependsOn) && step.dependsOn.includes(stepId))) {
          errors.push({ stepId: step.id, capability: step.capability,
            code: 'RESULT_REFERENCE_NOT_DEPENDENCY',
            message: `Graph result reference requires dependency on ${stepId}` });
        } else if (!seenStepIds.has(stepId) && !graph) {
          errors.push({
            stepId: step.id,
            capability: step.capability,
            code: 'RESULT_REFERENCE_NOT_EARLIER',
            message: `Result reference must target an earlier step: ${reference}`,
          });
        }
      } catch (error) {
        errors.push({
          stepId: step.id,
          capability: step.capability,
          code: 'INVALID_RESULT_REFERENCE',
          message: error instanceof Error ? error.message : 'Invalid result reference',
        });
      }
    }

    for (let i = firstIssue; i < errors.length; i++) errors[i].stepIndex = stepIndex;
    seenStepIds.add(step.id);
  }

  return { valid: errors.length === 0, errors };
}
