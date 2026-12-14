import { Capability, CapabilityDescriptor } from './capability.js';
import { compileCapabilitySchema, copyCapabilitySchema, type CompiledSchema } from './canonical-schema.js';

export class CapabilityRegistry {
  private capabilities = new Map<string, Capability>();
  private contracts = new Map<string, { input?: CompiledSchema; output?: CompiledSchema }>();

  register(capability: Capability): void {
    this.registerBatch(new Map([[capability.name, capability]]));
  }

  // Internal transaction: validate every captured name before the first write.
  registerBatch(capabilities: ReadonlyMap<string, Capability>): void {
    const prepared = new Map<string, { input?: CompiledSchema; output?: CompiledSchema }>();
    for (const name of capabilities.keys()) {
      if (this.capabilities.has(name)) {
        throw new Error(`Capability already registered: ${name}`);
      }
    }
    for (const [name, capability] of capabilities) {
      prepared.set(name, {
        ...(capability.inputJsonSchema ? { input: compileCapabilitySchema(capability.inputJsonSchema, true) } : {}),
        ...(capability.outputJsonSchema ? { output: compileCapabilitySchema(capability.outputJsonSchema, false) } : {}),
      });
    }
    for (const [name, capability] of capabilities) {
      this.capabilities.set(name, capability);
      this.contracts.set(name, prepared.get(name)!);
    }
  }

  get(name: string): Capability | undefined {
    return this.capabilities.get(name);
  }

  contract(name: string): { input?: CompiledSchema; output?: CompiledSchema } | undefined {
    return this.contracts.get(name);
  }

  describe(name: string, version?: string): CapabilityDescriptor | undefined {
    const capability = this.get(name);
    if (!capability || (version !== undefined && version !== capability.version)) {
      return undefined;
    }
    return describeCapability(capability, this.contracts.get(name));
  }

  list(): CapabilityDescriptor[] {
    return Array.from(this.capabilities.values(), capability => describeCapability(capability, this.contracts.get(capability.name)));
  }

  clear(): void {
    this.capabilities.clear();
    this.contracts.clear();
  }
}

export const capabilityRegistry = new CapabilityRegistry();

// Explicitly project passive metadata; never copy implementation properties.
function describeCapability(capability: Capability, contract?: { input?: CompiledSchema; output?: CompiledSchema }): CapabilityDescriptor {
  return {
    name: capability.name,
    version: capability.version,
    description: capability.description,
    risk: capability.risk,
    inputSchema: Object.fromEntries(
      Object.entries(capability.inputSchema ?? {}).map(([name, field]) => [name, {
        type: field.type,
        required: field.required,
        description: field.description,
      }])
    ),
    ...(contract?.input ? { inputJsonSchema: copyCapabilitySchema(contract.input.schema) } : {}),
    ...(contract?.output ? { outputJsonSchema: copyCapabilitySchema(contract.output.schema) } : {}),
  };
}
