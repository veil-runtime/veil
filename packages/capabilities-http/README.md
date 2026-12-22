# @veil-runtime/capabilities-http

Explicitly register a host-configured module:

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createHttpModule } = require('@veil-runtime/capabilities-http');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createHttpModule({
  allowedOrigins: ['https://api.example.com'],
  headers: { authorization: `Bearer ${hostToken}` },
}));
```

The host owns destination approval, credentials, authorization and transport.
Origin matching is exact. Redirects are rejected, including same-origin redirects.
`http.getJson` requires a successful status and parseable JSON response.
`http.getPages` reads at most ten pages using the `page` query parameter,
requires a JSON array per page, and stops at an empty array. It also enforces
a 1 MiB total response limit. A failure after earlier page reads does not
roll back those reads.
Credentials remain in the factory closure and do not enter plan inputs or ordinary
results. `http.get` is read risk; POST, PUT, PATCH and GraphQL submission are write
risk, and DELETE is destructive risk. The GraphQL operation cannot prove that a
document is read only. The package does not retry uncertain remote mutations.

Timeout and cancellation abort in-flight fetches cooperatively. A remote effect
may have occurred before an abort or response validation failure. Responses are
bounded to at most 1 MiB by default. Host allowlisting assumes trusted DNS and
network routing; it does not itself defend against DNS rebinding or compromised
host transport. For stronger SSRF protection, inject a transport with trusted DNS
pinning and network egress rules. Run `npm test` and `npm run catalogue` after
building Core.
