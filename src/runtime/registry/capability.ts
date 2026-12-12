import { ExecutionContext } from '../execution/execution-context.js';

export type CapabilityRisk =
  | 'read'
  | 'write'
  | 'destructive';

export interface CapabilityInputField {
  type: string;
  required: boolean;
  description: string;
}

/** Supported JSON Schema Draft 2020-12 subset; see ADR-0012. */
export interface CapabilityJsonSchema {
  readonly type: 'object' | 'array' | 'string' | 'number' | 'integer' | 'boolean' | 'null';
  readonly description?: string;
  readonly properties?: Readonly<Record<string, CapabilityJsonSchema>>;
  readonly required?: readonly string[];
  readonly additionalProperties?: boolean;
  readonly items?: CapabilityJsonSchema;
  readonly minItems?: number;
  readonly maxItems?: number;
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly minimum?: number;
  readonly maximum?: number;
  readonly enum?: readonly (string | number | boolean | null)[];
  readonly const?: string | number | boolean | null;
}

export interface Capability<
  TInput = unknown,
  TResult = unknown
> {
  readonly name: string;

  readonly version: string;

  readonly description: string;

  readonly risk: CapabilityRisk;

  inputSchema?: Record<
    string,
    CapabilityInputField
  >;
  /** Canonical input contract. Takes precedence over the legacy field map. */
  inputJsonSchema?: CapabilityJsonSchema;
  /** Optional post-execution result contract. */
  outputJsonSchema?: CapabilityJsonSchema;

  execute(
    input: TInput,
    context?: ExecutionContext
  ): Promise<TResult>;
}

/** Detached execution metadata. Introspection is not authorization. */
export interface CapabilityDescriptor {
  name: string;
  version: string;
  description: string;
  risk: CapabilityRisk;
  /** Limited Veil field contract, not full JSON Schema. */
  inputSchema: Record<string, CapabilityInputField>;
  inputJsonSchema?: CapabilityJsonSchema;
  outputJsonSchema?: CapabilityJsonSchema;
}
