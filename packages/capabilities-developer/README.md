# @veil-runtime/capabilities-developer

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createDeveloperModule } = require('@veil-runtime/capabilities-developer');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createDeveloperModule({
  repositoryPath: '/host/approved/repository',
  github: { baseUrl: 'https://api.github.com/', token: hostToken },
}));
```

The host selects the trusted local repository, service endpoints, credentials
and authorization. Three Git operations run fixed read only argument lists
through `execFileSync`; plan input cannot supply commands. Git repository
configuration and installed Git are trusted. Service operations read specific
GitHub repository, pull request and Actions workflow, GitLab project and Jira
issue metadata. Two `write` risk operations create GitHub issues or dispatch
a selected workflow. Tokens
remain in the factory closure. Redirects are rejected and responses are bounded.
Loopback HTTP is available only when the host explicitly sets
`allowLoopbackHttp`, for local integration fixtures.

Remote mutations are not retried. A timeout or response failure after POST
may leave an uncertain remote effect. External service compatibility is
unverified; local HTTP fixtures establish request shape and governance only.
