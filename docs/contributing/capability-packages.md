# Independent capability packages

Use a separate npm package with a `@veil-runtime/core` peer dependency. The
examples in `packages/capabilities-data`, `capabilities-filesystem` and
`capabilities-http` use package-local `package.json`, a root factory, metadata,
catalogue generator, tests and README. Copy only the parts needed for a new
domain; a package can also be published independently under another namespace.

1. Import Core contracts only from `@veil-runtime/core`. Export a factory such
   as `createExampleModule(config)` from the package root. The host supplies
   configuration, credentials, authorization and `OperatorRuntime`.
2. Return a `CapabilityModule` with an exact manifest list and one implementation
   for each declared name. Give each operation a stable name/version, purpose,
   conservative `read`/`write`/`destructive` risk, and canonical input/output
   schemas using [ADR-0012](https://github.com/veil-runtime/veil/blob/dac4e0e72054722d72e91f35627ebcad02e25105/docs/adr/0012-canonical-capability-schemas.md)'s
   supported subset. Core rejects shared schema objects within one document.
3. Keep secrets in a host-owned provider/factory closure. Do not put them in
   plans, descriptors, results, catalogue records, traces or logs. Document
   configuration, effects, replay safety, cancellation, failure behavior and
   platform limits. A module manifest describes requirements but does not
   enforce them; the host authorizer controls invocation.
4. Test valid and invalid input, output validation, denial with zero provider
   calls, invalid configuration, dependency failures, cancellation, timeout and
   cleanup where applicable. Use real local files, databases or HTTP servers
   where practical. Label external-service tests separately; a mock does not
   establish remote compatibility.
5. Generate package metadata with `npm run catalogue` in the package. From the
   repository root, run `npm run check`, package tests, the cross-package
   example, `node tools/qualify-capabilities.mjs`,
   `node tools/generate-capability-catalogue.mjs` and
   `npm run quality -- --base <fixed-commit>`. Review quality findings without
   changing the comparison base or controls to force a pass.

The packed consumer command installs Core and package tarballs in a fresh
temporary project, checks repeatable packs, exact manifest/catalogue identity
and public registration. Contributors can repeat the same workflow with their
own package tarball and use an isolated runtime to execute a plan. Catalogue
discovery is passive; it does not register or authorize a capability. Independent
packages provide dependency separation, not hostile-code isolation.

Contribution review should check package dependency and license integrity,
public-only Core imports, schemas, actual module contents, authorization
ordering, provider side effects, resource bounds, platform support and the
five qualification levels recorded in catalogue metadata. Publication and
external mutations require their own authorization.
