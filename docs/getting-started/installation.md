---
title: Installation
---
# Installation

`@veil-runtime/core` requires Node.js **24 or newer**. **v{{ site.data.core.version }} is published**
and is the current website release. Install the explicit version:

```bash
npm install @veil-runtime/core@{{ site.data.core.version }}
npm ls @veil-runtime/core --depth=0
```

See the [npm package](https://www.npmjs.com/package/@veil-runtime/core/v/{{ site.data.core.version }}).
The [coordinated v1.2 GitHub Release](https://github.com/veil-runtime/veil/releases/tag/v1.2.0)
is published, and all 28 v1.2 packages are available on npm.

The Core execution platform is **Linux x64**. Core v1 qualification uses Node **24.18.1**; the engine range does not qualify every Node release.
Windows and macOS filesystem-security CI passed, but full native runtime
qualification remains outstanding.

## Build the published source locally

For source-server development or a local build, use the verified **`v{{ site.data.core.version }}` tag**:

```bash
git clone --branch v{{ site.data.core.version }} https://github.com/veil-runtime/veil.git veil-core
cd veil-core
git rev-parse HEAD
npm ci
npm run check
npm pack
```

Source builds require development/native build tools.

In a consumer project, install the generated tarball by its actual path:

```bash
npm install /path/to/veil/veil-runtime-core-{{ site.data.core.version }}.tgz
npm ls @veil-runtime/core --depth=0
```

Package version `{{ site.data.core.version }}`, capability versions such as `1.0.0`, and ExecutionPlan
formats `version: '1.0'` and `version: '2.0'` are independent. V1 remains the
default; V2 requires explicit trusted-host configuration. No npm publication is
implied by a local pack.

The historical v0.4.0 qualification record is preserved in the tagged
[integration release evidence](https://github.com/veil-runtime/veil/blob/v0.4.0/docs/release/v0.4.0-integration-evidence.json).
A local pack is a source build; use npm for the published artifact.

Continue with [v1.2 developer onboarding](v1.2-onboarding.html) to install an official capability package, execute a read and authorize a write. You can also follow [Core v1 onboarding](core-v1.html) for successful execution and failure inspection, or [run Core in five minutes](five-minutes.html) for a short example. See the [package directory](../packages/index.html) and [capability operation reference](../reference/capability-operations.html).

Consumers import only from the root entry point:

```ts
import { OperatorRuntime, createCapability } from '@veil-runtime/core';
```

Do not import from `src/`, `dist/`, internal registries, providers, or storage paths. They are not package entry points. See [public API boundary](../architecture/public-api-boundary.html).
