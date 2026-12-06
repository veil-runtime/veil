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

Core v{{ site.data.core.version }} is published on
[npm](https://www.npmjs.com/package/@veil-runtime/core/v/{{ site.data.core.version }}) and has a
[GitHub Release](https://github.com/veil-runtime/veil/releases/tag/v{{ site.data.core.version }}).
UI v0.5.0 is separately published on
[npm](https://www.npmjs.com/package/@veil-runtime/ui/v/0.5.0).
Use the npm latest command for UI onboarding and explicit versions for reproducible examples and permanent release tags
for source references. Preserve earlier candidate evidence as historical records.

For future publication updates, verify the public registry, tag source, GitHub
Release and Pages deployment before changing version claims. Preserve Linux
qualification, unqualified Windows/macOS status, experimental local planning and
the independent Core/UI/Emergence workstreams.

## Release switch and local review

`docs/_data/core.json` is the single release switch: `version` is `0.6.0`
while publication is held, and becomes `1.0.0` only after verified publication.
Current release labels, npm commands and source links use that value. The shared
`core-status.md` include supplies availability wording. The v1 onboarding guide
uses local artifact installation while held and npm installation after switching.
No duplicate learning pages are maintained. Historical release evidence remains
unchanged; the original v1 candidate notes are preserved under `docs/release/`.

The Pages build runs source verification, then `verify-core-release.py publication`.
When the switch is 1.0.0, this fetches the exact npm version and tarball from the
public registry and requires the qualified SHA-256. Missing publication, registry
failure or a hash mismatch fails the build before upload or deployment. It does
not require the mutable npm latest tag. Explicit installation pins the artifact.
Jekyll is followed by local-link and rendered-release validation before upload.
Tool changes trigger the same workflow. Historical Task 18–37 records retain
their original digests; only the active launch gate uses the conditional PR #123
digest `23183f2cf0c077ee15533351910f9789e773f98261d5ca16e701bd787a237cea`.

The repository cannot inspect or change GitHub environment settings. Before a
real launch, configure the `github-pages` environment with deployment branches
restricted to `main`, at least one required maintainer reviewer, and administrator
bypass disabled. Keep Pages source set to GitHub Actions, retain the automatic
main-push trigger only after merge authorization, and limit manual dispatch to
maintainers who can approve the environment. Record the effective settings in
the launch evidence; do not treat repository YAML as proof that these controls
are enabled.

For offline launch review, copy `docs/` to a temporary directory, change only the
copy's `_data/core.json` version, and build that copy with Jekyll. Do not point
Pages at that review output. Run the rendered validator against both builds.
The release-state verifier reads the repository data by default; for an isolated
review, copy the tools and docs together so it reads the copy's switch.

Post-deployment checks fetch five learning-path pages and the documentation
stylesheet using the deployment output URL. They verify titles, release text and
install commands with three bounded attempts and 15-second request timeouts;
the workflow step has a six-minute limit. A smoke failure marks the deployed run
failed but cannot undo deployment. Investigate delivery, then redeploy the last
approved truthful revision if necessary. Do not blindly retry publication.

## Publication-day order

1. Obtain maintainer review of this implementation and final release authorization.
   Keep the switch at 0.6.0 until npm publication is independently verified.
   Record the reviewed commit and approved qualified artifact provenance.
2. Run `npm run check` and `npm run quality -- --base af8b14a` on the reviewed
   tree. Review any required findings. Repack into a temporary directory and
   require SHA-256 `23183f2cf0c077ee15533351910f9789e773f98261d5ca16e701bd787a237cea`
   (conditional on PR #123 being merged and the final package remaining
   byte-identical).
   Do not change the packaged README, root dependencies or runtime files.
3. The authorized maintainer publishes the exact qualified tarball to npm with
   public access, following the Core release procedure. This task does not publish.
4. Independently fetch `@veil-runtime/core@1.0.0` metadata and the registry tarball,
   verify package identity and the conditional SHA-256 above, and install that artifact in a
   clean consumer. Run the documented success/failure example. Check the intended
   dist-tags separately; website installs always use the explicit version.
5. The maintainer creates/verifies the permanent v1.0.0 source tag and GitHub
   Release against the approved provenance, so rendered source/release links resolve.
   Preserve all historical release documentation. This task creates neither.
6. Set `docs/_data/core.json` to `{"version":"1.0.0"}` in the reviewed launch
   change. Run `python3 tools/verify-core-release.py publication`, source checks,
   Jekyll, rendered checks and onboarding verification. Confirm no Core candidate
   wording or 0.6.0 install commands remain in the final learning path.
7. Obtain maintainer authorization to merge/deploy. A docs push to main triggers
   deployment automatically: do not merge the launch switch before steps 3–6.
   Monitor the single Pages run through build gates, deployment and HTTP smoke.
8. Inspect the public homepage, docs, installation, v1 onboarding, production
   guide and UI demos on desktop/mobile. Record the deployed commit and smoke
   evidence. Keep the Express laboratory server local-only.

Task 37 comparison base is the maintenance-integrated main commit `af8b14a`.
No publish, tag, GitHub Release, commit, push, merge or deployment is authorized
by this preparation task. Publication and final maintainer approval remain launch
blockers; broader platform and UI/Core integration qualification remain limitations.
