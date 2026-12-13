# WP-04 and WP-05 implementation qualification

Candidate base: `6027a1cc419aaadcf143067f0e566f94dd4328c8`.
WP-04 began at `fee0efbe0e361d784f896aed50171185761103c8`.
This record describes the combined implementation boundary. It is not a
governance approval or release decision.

## Implemented boundary

WP-04 applies one host supervision signal and deadline from `run` submission
through routing, planning, admission and execution. Capacity is reserved before
planning and retained until logically stopped work actually settles. Planning
failure before admission rejects without creating a Job. The optional signal is
forwarded through strategies and the source-server planner transport.

WP-05 adds `OperatorRuntime({ state: 'isolated' })`. That mode owns an in-memory
capability registry, Job store, Job history reader and event bus. Registration,
plan and resolved input validation, dispatch, output validation, Job reads and
event delivery use the selected state. `subscribe` selects that runtime's bus.
`dispose` refuses active submissions or tracked work, then clears only owned
state; it is idempotent. Omitted `state` retains shared legacy services. Planner,
router and strategy registrations remain shared internal host configuration;
every resulting plan still enters the owning runtime's admission boundary.

This is host-controlled state separation, not tenant or hostile-code security
isolation. No durable persistence, crash recovery, idempotency enforcement,
parallel execution or graph orchestration is claimed.

## Qualification

- `npm run check`: passed outside the sandbox: 551/551 tests, typecheck,
  package/consumer verification and production audit. The qualified platform
  remains Node 24.18.1 on Linux x64.
- The sandboxed `npm run check` passed 30/36 test files; six subprocess/network
  integration files failed at process level without assertion diagnostics. The
  same six files passed on the authorized unsandboxed run.
- `npm run quality -- --base 6027a1c`: exit 2, review required. Source changed
  7140 to 7231 physical lines (net +91); tests 6950 to 7096 (net +146);
  harness unchanged. Four changed verification-control files require review.
  The scanner reports five unresolved execution/dynamic invocation sites and
  invalidated prior approvals because the candidate Core context changed.
  No approval manifest or comparison base was changed.

Combined governance review and renewal remain deferred. The five unresolved
sites are the validator's fixed schema check, JobManager's governed execution
entrance and two dispatch references, and OperatorRuntime's plan delegation.
They require individual maintainer disposition against this exact candidate.
