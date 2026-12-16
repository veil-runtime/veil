---
title: Explore a recorded Core execution
description: Step through authentic Veil Core lifecycle observations from a reproducible onboarding example.
---
# From a plan to an outcome

This is a **recorded Core 1.1.0 execution**, using simulated business checks. The browser displays recorded events; it does not execute Core. Two independent checks enter before either returns, then a dependent summary runs. The host sets `maxConcurrentSteps: 2`.

<div class="core-graph"><span>identity<br>independent check</span><span>eligibility<br>independent check</span><b aria-hidden="true">↓</b><strong>summary<br>depends on both checks</strong></div>

<div id="trace-view" data-trace="{{ '/assets/core/onboarding.json' | relative_url }}">
<p id="trace-status" role="status">Loading the recorded trace…</p>
<button id="trace-next" type="button" disabled>Next event</button>
<button id="trace-reset" type="button" disabled>Start again</button>
<ol id="trace-events"></ol>
</div>
<script type="module" src="{{ '/assets/core/trace.js' | relative_url }}"></script>

<a href="{{ '/assets/core/onboarding.json' | relative_url }}">Read the complete trace as JSON</a>. The JSON also works without JavaScript. IDs and timestamps are omitted; ordering reflects this recording and is not a scheduling guarantee. Lifecycle observations are best effort, not a durable outbox.

## Reproduce the execution

From the source checkout with installed dependencies:

```bash
npm run build
node examples/website/onboarding.mjs /tmp/onboarding.json
```

The example asserts a completed Job and checks that both independent operations entered before the summary. Its barrier requires both checks to enter before either returns. It uses only the public package root, an isolated runtime and sample providers. No credentials are required.

[Read the example source](https://github.com/veil-runtime/veil/blob/feature/website-visual-experience/examples/website/onboarding.mjs) · [Understand the business pattern](onboarding.html) · [Lifecycle reference](../reference/runtime-events.html)
