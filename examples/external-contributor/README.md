# Independent contributor sample

This is an independently packaged, unpublished example under a third-party
namespace. It imports only the Core package root for its declaration. The host
constructs the module with `createContributorModule()`, registers it with
`OperatorRuntime.use`, and executes it through a plan.

From the repository root, after `npm run build`:

```sh
npm run catalogue --prefix examples/external-contributor
npm test --prefix examples/external-contributor
node tools/qualify-capabilities.mjs
```

The last command packs this example and Core into a fresh temporary consumer,
checks the public import and registration, then removes the temporary project.
To publish independently, remove `private: true` only after package and
governance review. This example has no provider, credentials or external effects.
It checks cooperative cancellation at entry. The canonical schemas bound text
to 100000 characters. Catalogue metadata is passive; the host authorizer
controls every invocation.
