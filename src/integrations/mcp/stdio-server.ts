import { Console } from 'node:console';

// This standalone host owns the process console. Keep every diagnostic level
// on stderr; StdioServerTransport writes protocol frames directly to stdout.
globalThis.console = new Console({ stdout: process.stderr, stderr: process.stderr });

async function start(): Promise<void> {
  // Load runtime/provider modules only after diagnostic routing is installed.
  const { serveStdio }: typeof import('@modelcontextprotocol/server/stdio') =
    require('@modelcontextprotocol/server/stdio');
  const { registerCapabilities } = await import('../../runtime/registry/register-capabilities.js');
  const { operatorRuntime } = await import('../../runtime/operator-runtime.js');
  const { createModernMcpServer } = await import('./inbound/modern-mcp-adapter.js');

  registerCapabilities();

  const resourceCapabilities = JSON.parse(process.env.VEIL_MCP_RESOURCE_CAPABILITIES ?? '[]') as string[];
  serveStdio(() => createModernMcpServer(operatorRuntime, { resourceCapabilities }));
}

start().catch((error) => {
  console.error(
    'Unable to start Veil MCP adapter',
    error
  );

  process.exit(1);
});
