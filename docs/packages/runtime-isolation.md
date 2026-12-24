---
title: Runtime isolation package
description: Install, configure and use @veil-runtime/runtime-isolation.
---
# @veil-runtime/runtime-isolation

Run selected work in a restricted Linux process profile. The host supplies a
fixed absolute executable and arguments. The provider uses no shell, projects
an explicit environment, bounds one JSON IPC message in each direction,
applies OS `prlimit` ceilings, and kills the isolated process group on
cancellation, timeout, malformed IPC or output overflow.

Published version: `0.1.0`. Requires Node.js 24 or newer and Linux.
The published npm README may lag this source tree until a later package
version is published.

## Install

```bash
npm install @veil-runtime/runtime-isolation@0.1.0
```

This package declares no runtime or peer dependencies. The qualified profile
requires `/usr/bin/prlimit`.

## Public exports

- `createIsolationProvider(options)`
- `IsolationProvider` with `profile` and `run(input, options?)`

## Run a bounded command

```js
const { createIsolationProvider } = require('@veil-runtime/runtime-isolation');

const provider = createIsolationProvider({
  command: '/bin/cat',
  cwd: process.cwd(),
  environment: { VEIL_FIXTURE: '1' },
  maxMessageBytes: 4096,
});
const result = await provider.run({ value: 'ok' });
```

`/bin/cat` echoes one JSON message and is suitable only as a local fixture.
Production hosts must choose a reviewed executable, argument vector, working
directory and environment.

## How this fits with other runtime packages

Isolation is an optional host execution profile. It does not register
capabilities, authorize plans or replace Core. A host may wrap selected
provider work; Core still admits and authorizes the capability that requested
that work.

## Security boundaries and limitations

The supported filesystem profile is the selected working directory. The
default network profile is explicitly `host` and makes no network-confinement
claim. `network: 'none'` requires Linux `unshare` and fails closed if it
cannot start; it never silently falls back to in-process or host-network
execution. Default `prlimit --nproc` is a per-UID task limit on Linux, not a
per-process-tree limit.

This package does not claim tenant isolation, credential isolation, rollback,
exactly-once effects or general hostile-code isolation. Successful network
confinement remains unclaimed. Unsupported boundaries are refused rather than
relaxed.
