import {
  randomUUID,
} from 'node:crypto';

import {
  McpServer,
} from '@modelcontextprotocol/sdk/server/mcp.js';

import {
  OperatorRuntime,
} from '../../../runtime/operator-runtime.js';

import {
  ExecutionPlan,
} from '../../../runtime/planner/planner.js';

import {
  createMcpInputSchema,
  createCanonicalMcpInputSchema,
} from './capability-schema.js';
import type { Job } from '../../../runtime/jobs/job.js';
import type { JobStep } from '../../../runtime/jobs/job-step.js';
import { isPlanAdmissionError } from '../../../runtime/execution/plan-admission-error.js';

type McpToolErrorCode =
  | 'PLAN_ADMISSION_REJECTED' | 'EXECUTION_DENIED'
  | 'EXECUTION_CANCELLED' | 'EXECUTION_DEADLINE_EXCEEDED'
  | 'CAPABILITY_FAILED' | 'EXECUTION_FAILED' | 'INTERNAL_ERROR';

/** Shared projection for both inbound revisions; never copy raw diagnostics. */
export function projectMcpToolError(source: { error?: unknown; job?: Job; step?: JobStep }) {
  if (isPlanAdmissionError(source.error)) {
    return { isError: true as const,
      content: [{ type: 'text' as const, text: 'Execution plan rejected. Check the reported issue codes.' }],
      structuredContent: {
        code: 'PLAN_ADMISSION_REJECTED' as McpToolErrorCode,
        issues: source.error.issues.map(issue => ({ code: issue.code, message: issue.message,
          ...(issue.stepIndex === undefined ? {} : { stepIndex: issue.stepIndex }) })),
      } };
  }

  let code: McpToolErrorCode = 'INTERNAL_ERROR';
  let message = 'Veil could not complete the request. Contact the host operator.';
  try {
    const job = source.job;
    if (job) {
      // A pre-entry stop has no provider text that could spoof the stop reason.
      const beforeEntry = job.steps.every(step => step.status === 'pending' || step.status === 'skipped');
      if (beforeEntry && job.error === 'Execution cancelled') {
        code = 'EXECUTION_CANCELLED';
        message = 'Execution was cancelled. Check the Job before retrying.';
      } else if (beforeEntry && job.error === 'Execution deadline exceeded') {
        code = 'EXECUTION_DEADLINE_EXCEEDED';
        message = 'Execution deadline exceeded. Check the Job before retrying.';
      } else if (job.events.some(event => event.type === 'capability.denied')) {
        code = 'EXECUTION_DENIED';
        message = 'The requested capability was not authorized.';
      } else if (source.step?.status === 'failed') {
        code = 'CAPABILITY_FAILED';
        message = 'Capability execution failed. Check the Job with the host operator.';
      } else {
        code = 'EXECUTION_FAILED';
        message = 'Execution failed. Check the Job with the host operator.';
      }
    }
  } catch {
    code = 'INTERNAL_ERROR';
    message = 'Veil could not complete the request. Contact the host operator.';
  }
  return { isError: true as const, content: [{ type: 'text' as const, text: message }],
    structuredContent: { code } };
}

export class McpAdapter {
  readonly server: McpServer;

  constructor(
    private readonly runtime: OperatorRuntime,
  ) {
    this.server =
      new McpServer({
        name: 'veil',
        version: '0.1.0',
      });

    this.registerCapabilities();
  }

  private registerCapabilities(): void {
    const capabilities =
      this.runtime.listCapabilities();

    for (
      const capability
      of capabilities
    ) {
      this.server.registerTool(
        capability.name,
        {
          description:
            capability.description,

          inputSchema:
            capability.inputJsonSchema ? createCanonicalMcpInputSchema(capability.inputJsonSchema) : createMcpInputSchema(
              capability.inputSchema
            ),
          ...(capability.outputJsonSchema?.type === 'object'
            ? { outputSchema: createCanonicalMcpInputSchema(capability.outputJsonSchema) } : {}),
        },
        async (input: Record<string, unknown>, extra: { signal: AbortSignal }) => {
          try {
            const plan: ExecutionPlan = {
              version: '1.0',

              goal:
                `Execute MCP tool ${capability.name}`,

              metadata: {
                source: 'mcp',
                tool: capability.name,
              },

              steps: [
                {
                  id: randomUUID(),

                  capability:
                    capability.name,

                  input,

                  reason:
                    'Requested through MCP',

                },
              ],
            };

            const job =
              await this.runtime.executePlan(
                plan,
                { caller: { metadata: { transport: 'mcp' } }, signal: extra.signal }
              );

            const step =
              job.steps[0];

            if (!step) return projectMcpToolError({ job });

            if (
              job.status === 'failed' || step.status ===
              'failed'
            ) {
              return projectMcpToolError({ job, step });
            }

            return {
              content: [
                {
                  type: 'text' as const,

                  text:
                    JSON.stringify(
                      step.result ??
                        null,
                      null,
                      2
                    ),
                },
              ],
              ...(capability.outputJsonSchema?.type === 'object'
                ? { structuredContent: step.result as Record<string, unknown> } : {}),
            };
          } catch (error) {
            return projectMcpToolError({ error });
          }
        }
      );
    }
  }
}
