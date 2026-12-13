import { randomUUID } from 'node:crypto';
import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod/v4';
import { OperatorRuntime } from '../../../runtime/operator-runtime.js';
import { ExecutionPlan } from '../../../runtime/planner/planner.js';
import { createMcpInputSchema, createCanonicalMcpInputSchema } from './capability-schema.js';

/** MCP v2 transport for the existing, construction-time capability inventory. */
export function createModernMcpServer(
  runtime: OperatorRuntime,
  options: { readonly resourceCapabilities?: readonly string[] } = {}
): McpServer {
  const server = new McpServer({ name: 'veil', version: '1.0.0' });

  const capabilities = runtime.listCapabilities();
  const requested = options.resourceCapabilities ?? [];
  if (!Array.isArray(requested) || requested.length > 32 || new Set(requested).size !== requested.length) {
    throw new Error('Invalid MCP resource capability allowlist');
  }
  for (const name of requested) {
    const descriptor = capabilities.find(capability => capability.name === name);
    if (!descriptor) throw new Error(`MCP resource capability is not exposed: ${name}`);
    const text = JSON.stringify(descriptor);
    if (text.length > 65536) throw new Error(`MCP resource descriptor exceeds size limit: ${name}`);
    const uri = `veil://capabilities/${encodeURIComponent(name)}`;
    server.registerResource(name, uri, { description: descriptor.description, mimeType: 'application/json' },
      async () => ({ contents: [{ uri, mimeType: 'application/json', text }] }));
  }

  for (const capability of capabilities) {
    server.registerTool(capability.name, {
      description: capability.description,
      inputSchema: capability.inputJsonSchema
        ? createCanonicalMcpInputSchema(capability.inputJsonSchema)
        : z.object(createMcpInputSchema(capability.inputSchema)),
      ...(capability.outputJsonSchema?.type === 'object'
        ? { outputSchema: createCanonicalMcpInputSchema(capability.outputJsonSchema) } : {}),
    }, async (input, context) => {
      try {
        const plan: ExecutionPlan = {
          version: '1.0',
          goal: `Execute MCP tool ${capability.name}`,
          metadata: { source: 'mcp', tool: capability.name },
          steps: [{
            id: randomUUID(),
            capability: capability.name,
            input,
            reason: 'Requested through MCP',
          }],
        };
        const job = await runtime.executePlan(plan, {
          caller: { metadata: { transport: 'mcp' } },
          signal: context.mcpReq.signal,
        });
        const step = job.steps[0];
        if (!step) {
          return { isError: true, content: [{ type: 'text', text:
            'Veil execution completed without a job step result' }] };
        }
        if (job.status === 'failed' || step.status === 'failed') {
          return { isError: true, content: [{ type: 'text', text: step.error ?? job.error ??
            'Veil capability execution failed' }] };
        }
        return { content: [{ type: 'text', text: JSON.stringify(step.result ?? null, null, 2) }],
          ...(capability.outputJsonSchema?.type === 'object'
            ? { structuredContent: step.result as Record<string, unknown> } : {}) };
      } catch (error) {
        return { isError: true, content: [{ type: 'text', text:
          error instanceof Error ? error.message : 'Unknown Veil execution error' }] };
      }
    });
  }

  return server;
}
