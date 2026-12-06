# Veil

Veil is a governed, capability-driven execution runtime for software systems. Core runs without an AI model or UI.

**Developer documentation:** [GitHub Pages portal](https://veil-runtime.github.io/veil/developer.html) | [repository docs](docs/developer.md)

## The idea

Veil separates reasoning from execution. A human, application, deterministic planner, or AI system produces an ExecutionPlan; OperatorRuntime validates and executes it through registered capabilities.

    Reasoning / application -> ExecutionPlan -> OperatorRuntime
      -> validation -> reference resolution -> authorization
      -> capability -> provider -> external system
      -> job history and events

Planners reason. Strategies orchestrate. Routers select strategies. Capabilities define work. Providers interact with external systems.

## Install

Requires Node.js 24+.

    npm install @veil-runtime/core@1.0.0

This is the installation command for Veil Core v1.0.0 once npm publication is
verified. Publication is not yet verified; before then, install the exact
maintainer-approved v1.0.0 tarball by its local path.

The package version `1.0.0` is independent of capability versions such as `1.0.0`
and ExecutionPlan formats `1.0` and `2.0`.

## Smallest working example

    import { createCapability, OperatorRuntime } from '@veil-runtime/core';

    const echo = createCapability<{ value: string }, string>({
      name: 'example.echo', version: '1.0.0', description: 'Return a value', risk: 'read',
      inputSchema: { value: { type: 'string', required: true, description: 'Text' } },
      async execute({ input }) { return input.value; },
    });
    const module = {
      manifest: { name: 'example', version: '1.0.0', capabilities: [echo.name] },
      capabilities: [echo],
    };
    const runtime = new OperatorRuntime();
    runtime.use(module);
    const job = await runtime.executePlan({ version: '1.0', steps: [{
      id: 'echo', capability: echo.name, capabilityVersion: echo.version,
      input: { value: 'Hello from Veil' },
    }] });

The default authorizer permits reads and denies write/destructive capabilities. Supply a runtime-scoped authorizer to allow selected writes. See [authorization](docs/concepts/authorization.md).

## Status and roadmap

Release version: **v1.0.0**. The intended [GitHub Release](https://github.com/veil-runtime/veil/releases/tag/v1.0.0) will be available after tagging and release approval; this README does not confirm npm publication. See the [release notes](docs/getting-started/v1.0.0.md) and [ecosystem guide](docs/ecosystem.md). ExecutionPlan V1 remains the default; [V2](docs/reference/execution-plan-v2.md) requires host opt-in. Core contains no UI, Emergence, Caretaker or autonomous repository-task runner.

The v1.0.0 source baseline includes the release-readiness maintenance merged in
PR #120. Qualification of the exact packaged artifact is recorded separately
from this README and does not itself authorize publication.

The fully qualified execution platform for Core v1.0.0 is Linux x64 with Node 24.18.1. The package declares Node >=24, but other Node 24+ versions are not fully qualified. macOS and Windows passed filesystem-security CI, but full native runtime qualification remains outstanding. See the release notes for limits.

The source-tree development server supports an experimental, opt-in [optional bounded local planner](docs/guides/local-planning.md). It proposes plans through existing admission and authorization. Its implementation and built-in capabilities are internal source-server infrastructure, not additional npm exports. Models never grant authority. Core supports cooperative cancellation, optional deadlines and per-instance bounded capacity; it does not guarantee external rollback, isolation, retries or idempotency enforcement.

## Contributing

See [development setup](docs/contributing/development-setup.md), [testing](docs/contributing/testing.md), and the [architecture rules](docs/contributing/architecture-rules.md).

## License and branding

Veil Core is licensed under Apache-2.0. See [LICENSE](LICENSE), [NOTICE](NOTICE), and [TRADEMARKS.md](TRADEMARKS.md).
