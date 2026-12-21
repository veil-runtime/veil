# Website execution example

Run from the repository root on the qualified Linux x64 / Node 24.18.1 environment
with dependencies already installed:

```sh
npm run build
node examples/website/onboarding.mjs /tmp/onboarding.json
```

This executes real Core 1.1.0 through the public package root. Identity and
eligibility operations are in-memory samples; no external identity service,
customer data, account write, or model is involved. The barrier in the checks
requires both operations to enter before either returns. A five-second host
budget bounds the example. The summary depends on both checks. Assertions require
a completed Job and both check entries.

The website recording is `docs/assets/core/onboarding.json`. Its source download
is an exact copy at `docs/assets/core/onboarding.mjs`. When intentionally updating
the example, regenerate the trace and copy the source, review the observed order,
and run the browser checks. UUIDs and timestamps are deliberately omitted;
independent event order is not a general scheduling guarantee. The browser only
projects recorded events into a graph and never imports or executes this source.

```sh
node examples/website/onboarding.mjs /tmp/onboarding.json
cmp /tmp/onboarding.json docs/assets/core/onboarding.json
cmp examples/website/onboarding.mjs docs/assets/core/onboarding.mjs
```

The comparison verifies this fixture on the qualification environment. A differing
valid independent order elsewhere requires review, not a runtime change.
