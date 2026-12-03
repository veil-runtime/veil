import { Console } from 'node:console';

// This standalone host owns the process console. Keep every diagnostic level
// on stderr; StdioServerTransport writes protocol frames directly to stdout.
globalThis.console = new Console({ stdout: process.stderr, stderr: process.stderr });

async function start(): Promise<void> {
  // Load runtime/provider modules only after diagnostic routing is installed.
  const { StdioServerTransport } = await import('@modelcontextprotocol/sdk/server/stdio.js');
  const { registerCapabilities } = await import('../../runtime/registry/register-capabilities.js');
  const { operatorRuntime } = await import('../../runtime/operator-runtime.js');
  const { McpAdapter } = await import('./inbound/mcp-adapter.js');

  registerCapabilities();

  const adapter =
    new McpAdapter(operatorRuntime);

  const transport =
    new StdioServerTransport();

  await adapter.server.connect(
    transport
  );
}

start().catch((error) => {
  console.error(
    'Unable to start Veil MCP adapter',
    error
  );

  process.exit(1);
});