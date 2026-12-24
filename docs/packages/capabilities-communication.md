---
title: Communication package
description: Install, configure and execute @veil-runtime/capabilities-communication.
---
# @veil-runtime/capabilities-communication

Send host-configured plain-text email, Slack, Teams or SMS messages. Only configured providers are registered.

Published version: `0.1.0`. Requires Node.js 24 or newer and `@veil-runtime/core` `>=1.1.0 <2`.
The published npm README may lag this source tree until a later package version is published.

## Install

```bash
npm install @veil-runtime/core@1.2.0 @veil-runtime/capabilities-communication@0.1.0
```

Peer dependencies: `@veil-runtime/core` `>=1.1.0 <2`.
Package dependencies: `nodemailer` `^10.6.8`.

Native or vendor drivers, when present, may need local build tools.

## Register and execute

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createSmtpProvider, createCommunicationModule } = require('@veil-runtime/capabilities-communication');
const smtp = createSmtpProvider({
  host: 'smtp.example.com', port: 465, secure: true,
  from: 'sender@example.com', allowedRecipients: ['approved@example.com'],
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});
const runtime = new OperatorRuntime({
  state: 'isolated',
  authorizer: { async authorize({ capability }) {
    return { decision: capability.risk === 'read' ? 'allow' : 'deny' };
  } },
});
runtime.use(createCommunicationModule({ smtp }));
```

Register the module with `runtime.use(...)` before submitting a plan. Registration grants no authority.
The default Core authorizer allows `read` risk and denies `write` and `destructive` risk.

## Configuration

`createSmtpProvider({ host, port, secure, from, allowedRecipients, auth?, timeoutMs? })` uses Nodemailer. Slack, Teams and SMS require a host `TextMessageProvider` with `send({ destination, text }, signal)`. Credentials stay in the factory closure.

Factory: `createCommunicationModule`.

## Operations

| Operation | Risk | Inputs | Outputs |
| --- | --- | --- | --- |
| `communication.smtp.sendText` | write | `to`:string, `subject`:string, `text`:string | `accepted`:boolean |
| `communication.slack.postText` | write | `destination`:string, `text`:string | `accepted`:boolean |
| `communication.teams.postText` | write | `destination`:string, `text`:string | `accepted`:boolean |
| `communication.sms.sendText` | write | `destination`:string, `text`:string | `accepted`:boolean |

The authoritative schemas are in the package `catalogue.json` and the
[capability operation reference](../reference/capability-operations.html).

## Security boundaries and limitations

The factory registers only configured providers. All four operations are write risk, so the default Core authorizer denies them. SMTP credentials require implicit TLS and an exact recipient allowlist. Slack, Teams and SMS adapters are host-injected and not externally verified. SMTP tests cover a local protocol fixture only. Sends can have uncertain remote effects after timeout, cancellation or provider error. The package never retries and cannot claim exactly-once delivery. Never put credentials into plans, results or catalogue metadata.

Host applications own credentials, allowlists, authorization, provider lifetime and external-service qualification.
A successful job does not prove exactly-once external effects.

