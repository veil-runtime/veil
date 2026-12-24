---
title: Developer tools package
description: Install, configure and execute @veil-runtime/capabilities-developer.
---
# @veil-runtime/capabilities-developer

Read host-selected Git repository metadata and specific GitHub, GitLab and Jira records. Two write operations create a GitHub issue or dispatch a selected workflow.

Published version: `0.1.0`. Requires Node.js 24 or newer and `@veil-runtime/core` `>=1.1.0 <2`.
The published npm README may lag this source tree until a later package version is published.

## Install

```bash
npm install @veil-runtime/core@1.2.0 @veil-runtime/capabilities-developer@0.1.0
```

Peer dependencies: `@veil-runtime/core` `>=1.1.0 <2`.
This package declares no additional runtime dependencies beyond its peer on Core.

Native or vendor drivers, when present, may need local build tools.

## Register and execute

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createDeveloperModule } = require('@veil-runtime/capabilities-developer');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createDeveloperModule({
  repositoryPath: '/host/approved/repository',
  github: { baseUrl: 'https://api.github.com/', token: process.env.GITHUB_TOKEN },
}));
```

Register the module with `runtime.use(...)` before submitting a plan. Registration grants no authority.
The default Core authorizer allows `read` risk and denies `write` and `destructive` risk.

## Configuration

`createDeveloperModule({ repositoryPath?, github?, gitlab?, jira?, fetch?, lookup?, allowLoopbackHttp? })`. Service configs are `{ baseUrl, token? }`. Tokens stay in the factory closure. Loopback HTTP is available only when `allowLoopbackHttp` is true.

Factory: `createDeveloperModule`.

## Operations

| Operation | Risk | Inputs | Outputs |
| --- | --- | --- | --- |
| `developer.git.branch` | read | (no fields) | `branch`:string |
| `developer.git.commit` | read | (no fields) | `hash`:string, `subject`:string, `author`:string, `authoredAt`:string |
| `developer.git.status` | read | (no fields) | `entries`:string[] |
| `developer.github.repository` | read | `owner`:string, `repository`:string | `name`:string, `fullName`:string, `defaultBranch`:string |
| `developer.gitlab.project` | read | `project`:string | `name`:string, `path`:string, `defaultBranch`:string |
| `developer.jira.issue` | read | `key`:string | `key`:string, `summary`:string, `status`:string |
| `developer.github.pullRequest` | read | `owner`:string, `repository`:string, `number`:integer | `number`:integer, `title`:string, `state`:string, `url`:string |
| `developer.github.workflow` | read | `owner`:string, `repository`:string, `workflow`:string | `id`:integer, `name`:string, `state`:string |
| `developer.github.issueCreate` | write | `owner`:string, `repository`:string, `title`:string, `body`:string | `number`:integer, `url`:string |
| `developer.github.workflowDispatch` | write | `owner`:string, `repository`:string, `workflow`:string, `ref`:string | `accepted`:boolean |

The authoritative schemas are in the package `catalogue.json` and the
[capability operation reference](../reference/capability-operations.html).

## Security boundaries and limitations

Git operations run fixed read-only argument lists through `execFileSync`. Plan input cannot supply commands. Git repository configuration and installed Git are trusted. Service operations read specific GitHub, GitLab and Jira records. Issue creation and workflow dispatch are write risk. Tokens stay in the factory closure. Redirects are rejected. Loopback HTTP is available only when `allowLoopbackHttp` is true; approved hosts are `127.0.0.1`, `[::1]` and `localhost`. Remote mutations are not retried. External service compatibility is unverified beyond recorded narrow public read probes.

Host applications own credentials, allowlists, authorization, provider lifetime and external-service qualification.
A successful job does not prove exactly-once external effects.

