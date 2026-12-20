# @veil-runtime/capabilities-operations

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createOperationsModule } = require('@veil-runtime/capabilities-operations');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createOperationsModule({
  checks: { database: async signal => ({ healthy: await database.ping(signal), detail: 'database' }) },
  metadata: async () => ({ region: 'local' }),
  diagnostics: { cache: async signal => cache.inspect(signal) },
}));
```

The host chooses every probe, diagnostic and metadata source. Plan inputs
only select configured names. No arbitrary shell, environment, file or credential
access is exposed. Metadata reads are `read` risk; active health probes and
diagnostics are `write` risk because host procedures may have effects. Provider behavior is
trusted host code, and catalogue descriptions do not enforce its side effects.
The host must avoid secrets in probe details, metadata and diagnostic results:
these values are returned through normal job results and are not redacted.
Batch health checks run sequentially and stop on the first failure. Cancellation
is cooperative; earlier probes are not undone. Core validates bounded outputs.
External service compatibility is unverified.
