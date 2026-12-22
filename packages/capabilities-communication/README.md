# @veil-runtime/capabilities-communication

Four optional write operations: SMTP plain text email, Slack text, Teams text
and SMS text. The factory includes only configured providers in its module
manifest. Hosts own recipients, credentials, authorization and provider setup.

`createSmtpProvider` uses Nodemailer with an exact recipient allowlist and
host-configured endpoint. Credentials require implicit TLS. No message is sent
by package import or module registration. Slack, Teams and SMS use host-injected
provider interfaces; those service adapters are not included or externally
verified. The local SMTP test server verifies only local protocol integration.

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createSmtpProvider, createCommunicationModule } = require('@veil-runtime/capabilities-communication');
const smtp = createSmtpProvider({ host: 'smtp.example.com', port: 465, secure: true,
  from: 'sender@example.com', allowedRecipients: ['approved@example.com'],
  auth: { user: hostUser, pass: hostPassword } });
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createCommunicationModule({ smtp }));
// Host submits a governed plan, then closes smtp during shutdown.
```

All sends can have uncertain remote effects after timeout, cancellation or a
provider error. This package never retries and cannot claim exactly-once
delivery. SMTP cancellation checks before and after the transport call; an
in-flight transport may still complete. Providers must enforce their own
destination and credential policies. Never put credentials into plans, results
or catalogue metadata.
