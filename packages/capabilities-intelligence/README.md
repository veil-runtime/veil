# @veil-runtime/capabilities-intelligence

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createIntelligenceModule } = require('@veil-runtime/capabilities-intelligence');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createIntelligenceModule({
  classify: async ({ text, labels }, signal) => model.classify(text, labels, signal),
}));
```

The host supplies provider functions, credentials, budgets and authorization.
No provider credentials appear in plans or descriptors. All five operations
are write risk because provider calls may have external billing or logging
effects, and are not replay safe by default.
Provider responses are untrusted: Core enforces canonical output schemas,
while this package additionally checks declared labels, extraction fields and
requested result limits. Host adapters must normalize external responses into
passive plain JSON data before returning them. Models do not gain execution
authority from output.
Cancellation is cooperative and cannot undo an already sent provider request.
External model and retrieval services remain unverified.
