---
title: Build, review and deploy the Veil website
description: Build the canonical Jekyll documentation, validate rendered routes under /veil, and use the existing GitHub Pages workflow after approval.
---
# Build, review and deploy the Veil website

The canonical website source is `docs/` in the Veil repository. The homepage is
`docs/index.html` at `/`; the developer portal is `docs/developer.md` at
`/developer.html`. Both use the existing dark visual identity. Keep documentation
in this tree rather than maintaining another website.

## Build and review without deploying

Use Ruby/Jekyll (qualified locally with Ruby 3.3.8 and Jekyll 4.4.1), Python 3,
and the repository's Node development dependencies. On an Ubuntu review host,
Jekyll is available as the distribution package `jekyll`. The GitHub workflow
provides its own renderer through `actions/jekyll-build-pages`.

From the repository root:

```bash
jekyll build --source docs --destination /tmp/veil-pages-review/veil --baseurl /veil --strict_front_matter
python3 tools/verify-rendered-documentation.py /tmp/veil-pages-review/veil /veil
python3 tools/verify-documentation.py
python3 -m http.server 4174 --bind 127.0.0.1 --directory /tmp/veil-pages-review
```

Open `http://127.0.0.1:4174/veil/` locally. Check the homepage, developer portal,
evaluation guide, five-minute example and release notes at desktop and mobile
widths. Use the keyboard to reach links, skip content and open native disclosure
menus. The rendered validator checks local targets, fragments and basic document
structure; it does not fetch external destinations or certify accessibility.

Run the package gate and a quality comparison against the recorded task base:

```bash
npm run check
npm run quality -- --base 8cfd8002cf9a7b3db1d615e6c322165aee46c83a
```

That is the published `v0.4.0` source and the starting `main` commit for the final
publication update. For later tasks, record their own starting main commit as the
task comparison base. Preserve historical release comparisons and their accepted
review-required findings; do not change a base to hide findings.

## Existing deployment configuration

`.github/workflows/pages.yml` is **Deploy Veil Website**. It checks out the
selected ref, configures Pages, builds Jekyll from `./docs` into `./_site`, uploads
the Pages artifact, and deploys it using the `github-pages` environment. The
workflow requires `contents: read`, `pages: write` and `id-token: write`.

The configured site is `https://veil-runtime.github.io/veil/`, with Pages using
GitHub Actions. The Jekyll base URL is `/veil`.

## Authorized deployment procedure

Prepare documentation updates on a short-lived branch from the latest `main`.
Build, validate and review the site before committing and opening a documentation-only
PR. Keep runtime source, tests, dependencies and package artifacts unchanged.
Merge requires maintainer authorization.

A push to `main` changing `docs/**` or the Pages workflow automatically
runs **both build and deployment**. Monitor that run; a second manual dispatch is
not needed for a successful automatic run.

```bash
gh run list --repo veil-runtime/veil --workflow pages.yml --branch main --limit 5
gh run watch RUN_ID --repo veil-runtime/veil --exit-status
```

Replace `RUN_ID` with the intended run's ID and verify its source commit. If a
manual deployment of the approved `main` revision is explicitly required, use:

```bash
gh workflow run pages.yml --repo veil-runtime/veil --ref main
gh run list --repo veil-runtime/veil --workflow pages.yml --branch main --limit 5
gh run watch RUN_ID --repo veil-runtime/veil --exit-status
```

Manual dispatch is also a deployment, not a build-only preview. Honour any
`github-pages` environment approval. After success, visit the public homepage,
developer portal and release guide; confirm assets and `/veil` routes on mobile
and desktop. Website changes do not require npm publication or tag modification.

## Published release references

Check [npm](https://www.npmjs.com/package/@veil-runtime/core/v/{{ site.data.core.version }})
for Core v{{ site.data.core.version }} availability and verify the registry artifact
before claiming publication. A source tag and GitHub Release require separate
maintainer authorization after registry verification.
UI v0.5.0 is separately published on
[npm](https://www.npmjs.com/package/@veil-runtime/ui/v/0.5.0).
Use the npm latest command for UI onboarding and explicit versions for reproducible examples and permanent release tags
for source references. Preserve earlier candidate evidence as historical records.

For future publication updates, verify the public registry, tag source, GitHub
Release and Pages deployment before changing version claims. Preserve Linux
qualification, unqualified Windows/macOS status, experimental local planning and
the independent Core/UI/Emergence workstreams.

## Release switch and local review

`docs/_data/core.json` identifies the documented Core version, now `1.1.0`.
The shared `core-status.md` include tells readers to check npm availability;
the v1 onboarding guide includes both a version-pinned npm command and local
artifact evaluation. Publication status must be verified independently.
No duplicate learning pages are maintained. Historical release evidence remains
unchanged; the original v1 candidate notes are preserved under `docs/release/`.

The Pages build runs source verification, then `verify-core-release.py publication`.
When the version is 1.1.0, this fetches the exact npm version and tarball from the
public registry and requires the qualified SHA-256. Missing publication, registry
failure or a hash mismatch fails the build before upload or deployment. It does
not require the mutable npm latest tag. Explicit installation pins the artifact.
Jekyll is followed by local-link and rendered-release validation before upload.
Tool changes trigger the same workflow. Historical Task 18–37 records retain
their original digests. The active v1.1.0 gate uses SHA-256
`fd491bedc103e16a8cdbe35eadee5acf568090907a36cb174482c56bc058abd9`.

The repository cannot inspect or change GitHub environment settings. Before a
real launch, configure the `github-pages` environment with deployment branches
restricted to `main`, at least one required maintainer reviewer, and administrator
bypass disabled. Keep Pages source set to GitHub Actions, retain the automatic
main-push trigger only after merge authorization, and limit manual dispatch to
maintainers who can approve the environment. Record the effective settings in
the launch evidence; do not treat repository YAML as proof that these controls
are enabled.

For offline launch review, build the committed `docs/` tree with Jekyll and run
the rendered validator and `verify-core-release.py rendered` on that output.
Do not point Pages at the review output.

Post-deployment checks fetch five learning-path pages and the documentation
stylesheet using the deployment output URL. They verify titles, release text and
install commands with three bounded attempts and 15-second request timeouts;
the workflow step has a six-minute limit. A smoke failure marks the deployed run
failed but cannot undo deployment. Investigate delivery, then redeploy the last
approved truthful revision if necessary. Do not blindly retry publication.

## Publication-day order

1. Record the approved v1.1.0 source commit and artifact SHA-256. Run
   `npm run check`, `npm run quality -- --base 28e779ecf80a259c05a8c7e946d739db2f632e82`,
   source checks, Jekyll and rendered release-state checks on that commit.
2. Merge the reviewed release PR. The main-push Pages workflow will reject
   deployment until npm v1.1.0 exists with the exact qualified bytes; a failed
   prepublication Pages run is expected and must be rerun after publication.
3. The authorized maintainer publishes the exact qualified tarball to npm with
   public access. Do not repack after source changes.
4. Fetch `@veil-runtime/core@1.1.0` metadata and registry bytes independently;
   require SHA-256 `fd491bedc103e16a8cdbe35eadee5acf568090907a36cb174482c56bc058abd9`.
   Install that artifact in a clean consumer and repeat ESM/CommonJS, SQLite
   reopen and production-audit checks. Check the intended dist-tags separately.
5. Run `python3 tools/verify-core-release.py publication`, then rerun the Pages
   workflow on the approved main commit and confirm deployment and HTTP smoke.
   Any release tag and GitHub Release require separate maintainer authorization.
6. Inspect the public homepage, docs, installation, v1 onboarding, production
   guide and UI demos on desktop/mobile. Record the deployed commit and smoke
   evidence. Keep the Express laboratory server local-only.
