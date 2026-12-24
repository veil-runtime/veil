# Veil

Veil is a governed, capability-driven execution runtime for software systems. Core runs without an AI model or UI.

**Developer documentation:** [GitHub Pages portal](https://veil-runtime.github.io/veil/developer.html) | [repository docs](docs/developer.md) | [v1.2 onboarding](docs/getting-started/v1.2-onboarding.md)

## The idea

Veil separates reasoning from execution. A human, application, deterministic planner, or AI system produces an ExecutionPlan; OperatorRuntime validates and executes it through registered capabilities.

    Reasoning / application -> ExecutionPlan -> OperatorRuntime
      -> validation -> reference resolution -> authorization
      -> capability -> provider -> external system
      -> job history and events

Planners reason. Strategies orchestrate. Routers select strategies. Capabilities define work. Providers interact with external systems.

## Install

Requires Node.js 24+.

    npm install @veil-runtime/core@1.2.0

This installs the current published Core package; see [installation](docs/getting-started/installation.md). Veil v1.2.0 is published: Core, all 19 capability packages and all eight runtime packages are available on npm (28 packages total). After installing Core, follow the [v1.2 onboarding journey](docs/getting-started/v1.2-onboarding.md) to install an official capability package, execute a read and authorize a write. Package guides are listed in the [package directory](docs/packages/index.md).

The package version is independent of capability versions such as `1.0.0`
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

Core v1.2.0 release documentation is [here](docs/release/v1.2.0.md), and the [GitHub Release](https://github.com/veil-runtime/veil/releases/tag/v1.2.0) records the published release. Check [npm](https://www.npmjs.com/package/@veil-runtime/core/v/1.2.0) and verify registry bytes before installation. The prior v1.1.0 [release notes](docs/release/v1.1.0.md) remain available. ExecutionPlan V1 remains the default; [V2](docs/reference/execution-plan-v2.md) requires host opt-in. Core contains no UI, Emergence, Caretaker or autonomous repository-task runner.

The combined [v1.2 release-status guide](docs/getting-started/v1.2-candidate.md) covers the expanded capability packages, runtime foundations, qualified profiles and limitations. All 28 v1.2 packages are public; the coordinated release is complete.

The fully qualified execution platform for Core v1.2.0 is Linux x64 with Node 24.18.1. The package declares Node >=24, but other Node 24+ versions are not fully qualified. macOS and Windows passed filesystem-security CI, but full native runtime qualification remains outstanding. See the release notes for limits.

The source-tree development server supports an experimental, opt-in [bounded local planner](docs/guides/local-planning.md). It proposes plans through existing admission and authorization. Its implementation and built-in capabilities are internal source-server infrastructure, not additional npm exports. Models never grant authority. Core supports cooperative cancellation, optional deadlines, dependency-aware execution graphs with trusted host concurrency bounds, isolated SQLite checkpoints, recovery reconciliation, and host-scoped idempotency reservation. It does not guarantee external rollback, hostile-code isolation, automatic retries or exactly-once external effects.

The local [SDK observability example](examples/sdk-observability.mjs) demonstrates
isolated subscriptions, Job correlation and typed Job filtering. Run
`npm run build` then `node examples/sdk-observability.mjs` from this checkout.
WP-01 through WP-11 implementation was adopted on `develop`; see the
[final readiness checkpoint](docs/release/wp01-wp11-final-release-readiness.md)
and [v1.1.0 governance dispositions](docs/release/v1.1.0-final-dispositions.md).

## Contributing

See [development setup](docs/contributing/development-setup.md), [testing](docs/contributing/testing.md), and the [architecture rules](docs/contributing/architecture-rules.md).

## License and branding

Veil Core is licensed under Apache-2.0. See [LICENSE](LICENSE), [NOTICE](NOTICE), and [TRADEMARKS.md](TRADEMARKS.md).
