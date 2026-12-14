---
title: Multi-step execution
---
# Multi-step execution

Place dependent work in plan order for legacy sequential plans, or declare exact
`dependsOn` step IDs for an execution graph. Independent ready steps may run
concurrently up to the trusted host's `maxConcurrentSteps` limit; failed or
cancelled nodes prevent new dispatch and skip dependants. Use result references
only with explicit graph dependencies. There is no automatic retry or
conditional branch syntax.
