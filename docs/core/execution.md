---
layout: core
title: Explore a recorded Core execution
description: Step through authentic Veil Core lifecycle observations from a reproducible onboarding example.
---
# From a plan to an outcome

This is a **recorded Core 1.1.0 execution**, using simulated business checks. The browser displays recorded events; it does not execute Core. Two independent checks enter before either returns, then a dependent summary runs. The host sets `maxConcurrentSteps: 2`.

{% include core-dag.html %}

<div id="trace-view" class="trace-controls" data-trace="{{ '/assets/core/onboarding.json' | relative_url }}">
<p id="trace-status" class="trace-event" role="status">Loading the recorded trace…</p>
<p id="trace-explanation">The full trace is available as JSON below, including when JavaScript is unavailable.</p>
<button id="trace-previous" type="button" disabled>Previous event</button><button id="trace-next" type="button" disabled>Next event →</button><button id="trace-reset" type="button" disabled>Start again</button>
<label for="trace-position">Position in the recorded execution</label><input id="trace-position" type="range" min="0" max="15" value="0" disabled>
<details><summary>Complete event transcript</summary><ol id="trace-events" class="trace-transcript"></ol></details>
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

[Read the recorded example source](../assets/core/onboarding.mjs) · [Understand the business pattern](onboarding.html) · [Lifecycle reference](../reference/runtime-events.html)
