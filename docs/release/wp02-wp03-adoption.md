# WP-02 and WP-03 combined adoption

The maintainer approved the combined governance dispositions and bounded
canonical value validation on 2026-12-12. PR #126 merged into `develop` as
`6027a1cc419aaadcf143067f0e566f94dd4328c8` on 2026-12-12. The previous
trusted comparison base was `6522c44941a878b9b9428dd6076a2fd2df6e2d8b`.
The [combined qualification record](wp02-wp03-combined-qualification.md)
contains the individual G1–G7 dispositions, eight shifted or new site
dispositions, changed control review, validation limits and expected
pre-adoption quality findings. The candidate approval manifest did not
self-authorize against the previous trusted base.

The exact merged candidate passed local `npm run check` (544/544 tests,
typecheck, package/consumer verification and production audit) and
`npm run test:quality` (245/245). Hosted PR #126 CI passed Node 24 build and
filesystem security jobs on Ubuntu, macOS and Windows. After the merge,
`npm run quality -- --base 6027a1cc419aaadcf143067f0e566f94dd4328c8`
exited 0 on the adopted commit. This post-adoption result does not change or
erase the fixed-base pre-adoption exit 2.

The adopted `develop` starter lockfile resolves `cross-spawn` to 7.1.2, and
its lockfile audit reported zero vulnerabilities. Dependabot alert #62 remains
**open** because GitHub tracks the vulnerable 7.1.0 resolution on the
default `main` branch. This adoption did not merge to `main`, publish or
release a package. The alert can close only after the patched lockfile reaches
the tracked default branch and GitHub processes it.

`develop` at `6027a1c` is the synchronized baseline for coordinated WP-04
and WP-05 development. Runtime instances remain host-owned execution units;
no security-enforced tenant isolation is claimed by this adoption.
