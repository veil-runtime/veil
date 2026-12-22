import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { baselinePath, checkGovernance as checkGovernanceWithFrozen, inspectSource, inspectTree,
  parseBaseline, parseApprovals, approvalsPath } from './quality-governance.mjs';

// Existing synthetic baseline tests exercise matching independently of the frozen production inventory.
function checkGovernance(options) {
  const legacyIds = new Set();
  for (const read of [options.before, options.after]) {
    try {
      const text = read(baselinePath);
      if (text !== undefined) for (const site of parseBaseline(text, 'fixture')) {
        legacyIds.add(`${site.path}:${site.anchor}:${site.kind}`);
      }
    } catch { /* The checker under test reports malformed input. */ }
  }
  return checkGovernanceWithFrozen({ ...options, legacyIds });
}

const digest = (value) => createHash('sha256').update(value).digest('hex');
async function approvalFixture(scope = 'ui-showcase-v1') {
  const core = scope === 'core-v1';
  const findingPath = core ? 'src/fixture.ts' : 'docs/assets/showcase/showcase.js';
  const source = 'obj[key]();';
  const base = new Map([
    [findingPath, source],
    ['docs/assets/showcase/host.mjs', 'const components = {};'],
    ['tools/showcase/package.json', '{"version":"0.4.2"}'],
    ['tools/showcase/package-lock.json', '{}'],
    ['tools/showcase/build.mjs', '// pinned build'],
    [baselinePath, '{"version":1,"sites":[]}'],
  ]);
  if (core) {
    for (const path of [...base.keys()]) if (path !== findingPath && path !== baselinePath) base.delete(path);
    for (const path of ['package.json', 'package-lock.json', 'tsconfig.json',
      'tsconfig.build.json', 'tsconfig.test.json', 'tools/verify-package.mjs',
      'README.md', 'LICENSE', 'NOTICE', 'test/fixture.txt']) base.set(path, '// fixture');
  }
  const site = (await inspectSource(findingPath, source))[0];
  const context = {
    name: 'showcase-review', scope,
    files: [...base].filter(([path]) => path !== baselinePath)
      .map(([path, value]) => ({ path, sha256: digest(value) })),
  };
  const approval = {
    path: site.path, anchor: site.anchor, kind: site.kind,
    fileSha256: digest(source), context: context.name,
    reviewer: { name: 'Fixture Reviewer', identity: 'reviewer@example.invalid' },
    decision: 'approve', rationale: 'Exact fixture and empty component registry',
    approvedAt: '2026-11-12',
  };
  const manifest = { version: 1, contexts: [context], approvals: [approval] };
  base.set(approvalsPath, JSON.stringify(manifest));
  const candidate = new Map(base);
  const check = (before, after, candidateRoot) => checkGovernanceWithFrozen({
    paths: [...new Set([...before.keys(), ...after.keys()])],
    before: path => before.get(path), after: path => after.get(path),
    beforeRaw: path => before.has(path) ? Buffer.from(before.get(path)) : undefined,
    afterRaw: path => after.has(path) ? Buffer.from(after.get(path)) : undefined,
    candidateRoot,
  });
  const run = async (before = base, after = candidate, candidateRoot) => {
    if (candidateRoot !== undefined) return check(before, after, candidateRoot);
    const root = mkdtempSync(join(tmpdir(), 'veil-governance-approved-'));
    try {
      for (const [path, value] of after) {
        if (path === baselinePath || path === approvalsPath) continue;
        mkdirSync(dirname(join(root, path)), { recursive: true });
        writeFileSync(join(root, path), value);
      }
      return await check(before, after, root);
    } finally { rmSync(root, { recursive: true, force: true }); }
  };
  return { base, candidate, check, run, findingPath, approval, context, manifest };
}

test('trusted approvals require a usable filesystem root before they can be approved', async (t) => {
  const f = await approvalFixture();
  const root = mkdtempSync(join(tmpdir(), 'veil-governance-invalid-root-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const file = join(root, 'file');
  writeFileSync(file, 'not a directory');
  const link = join(root, 'link');
  symlinkSync(root, link);
  for (const invalid of [undefined, null, '', 0, join(root, 'missing'), file, link]) {
    await assert.rejects(f.check(f.base, f.candidate, invalid), /candidateRoot/);
  }
  const wrongRoot = await f.check(f.base, f.candidate, root);
  assert.equal(wrongRoot.status, 2);
  assert.match(wrongRoot.output, /INVALIDATED VEIL-GOV-001.*context file membership changed/);
  if (process.getuid?.() !== 0) {
    const inaccessible = join(root, 'inaccessible');
    mkdirSync(inaccessible);
    chmodSync(inaccessible, 0);
    try { await assert.rejects(f.check(f.base, f.candidate, inaccessible), /candidateRoot/); }
    finally { chmodSync(inaccessible, 0o700); }
  }
  const withoutTrust = new Map(f.base);
  withoutTrust.set(approvalsPath, '{"version":1,"contexts":[],"approvals":[]}');
  const result = await f.check(withoutTrust, f.candidate, undefined);
  assert.equal(result.status, 2);
  assert.match(result.output, /UNRESOLVED VEIL-GOV-001/);
  assert.doesNotMatch(result.output, /  APPROVED VEIL-GOV-001/);
});

test('hash-bound approval matches one finding and stays visible', async () => {
  const f = await approvalFixture();
  const result = await f.run();
  assert.equal(result.status, 0, result.output);
  assert.match(result.output, /APPROVED VEIL-GOV-001.*Fixture Reviewer/);
  assert.doesNotMatch(result.output, /UNRESOLVED VEIL-GOV-001/);
});

test('same structural anchor with changed file bytes invalidates approval', async () => {
  const f = await approvalFixture();
  f.candidate.set(f.findingPath, 'obj[key]();\r\n');
  const result = await f.run();
  assert.equal(result.status, 2);
  assert.match(result.output, /INVALIDATED VEIL-GOV-001.*hash changed/);
});

for (const change of ['changed', 'added', 'removed']) {
  test(`${change} context file invalidates approval`, async () => {
    const f = await approvalFixture();
    const path = 'docs/assets/showcase/host.mjs';
    if (change === 'changed') f.candidate.set(path, 'const components = { custom() {} };');
    if (change === 'added') f.candidate.set('docs/assets/showcase/new-host.mjs', 'export {};');
    if (change === 'removed') f.candidate.delete(path);
    const result = await f.run();
    assert.equal(result.status, 2);
    assert.match(result.output, /INVALIDATED VEIL-GOV-001.*context file (hash|membership) changed/);
  });
}

test('copied and new findings remain unresolved', async () => {
  const f = await approvalFixture();
  f.candidate.set(f.findingPath, 'obj[key]();\nobj[key]();');
  f.candidate.set('docs/assets/showcase/new.js', 'other[key]();');
  const result = await f.run();
  assert.equal(result.status, 2);
  assert.match(result.output, /UNRESOLVED VEIL-GOV-001 docs\/assets\/showcase\/new.js/);
  assert.match(result.output, /UNRESOLVED VEIL-GOV-001 docs\/assets\/showcase\/showcase.js/);
});

test('candidate-only approval cannot self-authorize', async () => {
  const f = await approvalFixture();
  f.base.set(approvalsPath, '{"version":1,"contexts":[],"approvals":[]}');
  const result = await f.run();
  assert.equal(result.status, 2);
  assert.match(result.output, /UNRESOLVED VEIL-GOV-001/);
  assert.doesNotMatch(result.output, /APPROVED VEIL-GOV-001/);
});

test('malformed, duplicate, wildcard and traversal approvals are rejected', async () => {
  const f = await approvalFixture();
  for (const malformed of ['{', '{}']) {
    assert.throws(() => parseApprovals(malformed, 'candidate'), /invalid approval/);
  }
  const duplicate = structuredClone(f.manifest);
  duplicate.approvals.push(structuredClone(f.approval));
  assert.throws(() => parseApprovals(JSON.stringify(duplicate), 'candidate'), /duplicate approval record/);
  for (const path of ['docs/assets/showcase/*.js', '../showcase.js', '/tmp/showcase.js',
    'docs/assets/showcase/../showcase.js']) {
    const invalid = structuredClone(f.manifest);
    invalid.approvals[0].path = path;
    assert.throws(() => parseApprovals(JSON.stringify(invalid), 'candidate'), /invalid or duplicate approval record/);
  }
  const duplicateFile = structuredClone(f.manifest);
  duplicateFile.contexts[0].files.push(duplicateFile.contexts[0].files[0]);
  assert.throws(() => parseApprovals(JSON.stringify(duplicateFile), 'candidate'), /duplicate context file/);
  const duplicateContext = structuredClone(f.manifest);
  duplicateContext.contexts.push(structuredClone(f.context));
  assert.throws(() => parseApprovals(JSON.stringify(duplicateContext), 'candidate'), /duplicate approval context/);
  for (const change of [
    value => { value.approvals[0].reviewer.identity = ''; },
    value => { value.approvals[0].decision = 'reject'; },
    value => { value.approvals[0].rationale = ' '; },
    value => { value.approvals[0].approvedAt = '2026-02-30'; },
    value => { value.approvals[0].extra = true; },
  ]) {
    const invalid = structuredClone(f.manifest);
    change(invalid);
    assert.throws(() => parseApprovals(JSON.stringify(invalid), 'candidate'), /invalid or duplicate approval record/);
  }
});

test('duplicate JSON keys fail closed at every depth, including escaped equivalents', async () => {
  const f = await approvalFixture();
  const raw = JSON.stringify(f.manifest);
  const cases = [
    raw.replace('"decision":"approve"', '"decision":"reject","decision":"approve"'),
    raw.replace('"decision":"approve"', '"decision":"approve","decision":"approve"'),
    raw.replace('"decision":"approve"', '"dec\\u0069sion":"approve","decision":"approve"'),
    raw.replace('"identity":"reviewer@example.invalid"',
      '"identity":"first@example.invalid","identity":"reviewer@example.invalid"'),
    raw.replace('"scope":"ui-showcase-v1"', '"scope":"other","scope":"ui-showcase-v1"'),
    raw.replace('"sha256":"', '"sha256":"' + '0'.repeat(64) + '","sha256":"'),
    raw.replace('"version":1', '"version":1,"version":1'),
  ];
  for (const text of cases) assert.throws(() => parseApprovals(text, 'candidate'), /duplicate approval JSON key/);
  assert.equal(parseApprovals(` \n${raw}\t`, 'candidate').approvals.length, 1);
  assert.equal(parseApprovals(raw.replace('"decision"', '"dec\\u0069sion"'), 'candidate')
    .approvals[0].decision, 'approve');
});

test('changed candidate approval metadata or context never retains a trusted approval', async () => {
  const changes = [
    value => { value.approvals[0].reviewer.name = 'Impostor'; },
    value => { value.approvals[0].reviewer.identity = 'impostor@example.invalid'; },
    value => { value.approvals[0].rationale = 'Changed rationale'; },
    value => { value.approvals[0].approvedAt = '2026-11-13'; },
    value => { value.approvals[0].context = 'replacement'; value.contexts[0].name = 'replacement'; },
    value => { value.contexts[0].files[1].sha256 = '0'.repeat(64); },
  ];
  for (const change of changes) {
    const f = await approvalFixture();
    const altered = structuredClone(f.manifest);
    change(altered);
    f.candidate.set(approvalsPath, JSON.stringify(altered));
    const result = await f.run();
    assert.equal(result.status, 2, result.output);
    assert.match(result.output, /INVALIDATED VEIL-GOV-001.*trusted approval record or context changed/);
    assert.doesNotMatch(result.output, /  APPROVED VEIL-GOV-001/);
  }
  const f = await approvalFixture();
  const rejected = JSON.stringify(f.manifest).replace('"decision":"approve"', '"decision":"reject"');
  f.candidate.set(approvalsPath, rejected);
  const result = await f.run();
  assert.equal(result.status, 2);
  assert.match(result.output, /INVALIDATED VEIL-GOV-001.*trusted approval record or context changed/);
  assert.doesNotMatch(result.output, /  APPROVED VEIL-GOV-001/);
});

test('filesystem context discovery rejects ignored, nested, symlink and deleted entries', async (t) => {
  for (const change of ['ignored', 'untracked', 'nested', 'symlink',
    'directory-symlink', 'required-symlink', 'deep', 'deleted']) {
    const f = await approvalFixture();
    const root = mkdtempSync(join(tmpdir(), 'veil-governance-context-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    for (const [path, value] of f.candidate) {
      if (path === baselinePath || path === approvalsPath) continue;
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), value);
    }
    const scope = join(root, 'docs/assets/showcase');
    if (change === 'ignored' || change === 'untracked') {
      writeFileSync(join(scope, change === 'ignored' ? 'ignored.tmp' : 'new.mjs'), 'new context');
      if (change === 'ignored') {
        writeFileSync(join(root, '.gitignore'), 'docs/assets/showcase/ignored.tmp\n');
        execFileSync('git', ['init', '-q', root]);
        execFileSync('git', ['check-ignore', '-q', 'docs/assets/showcase/ignored.tmp'], { cwd: root });
      }
    }
    if (change === 'nested') {
      mkdirSync(join(scope, 'nested/deeper'), { recursive: true });
      writeFileSync(join(scope, 'nested/deeper/new.mjs'), 'new context');
    }
    if (change === 'symlink') symlinkSync('host.mjs', join(scope, 'link.mjs'));
    if (change === 'directory-symlink') symlinkSync('.', join(scope, 'linked-dir'));
    if (change === 'required-symlink') {
      const required = join(root, 'tools/showcase/build.mjs');
      unlinkSync(required);
      symlinkSync('package.json', required);
    }
    if (change === 'deep') {
      let nested = scope;
      for (let i = 0; i < 34; i++) nested = join(nested, `level-${i}`);
      mkdirSync(nested, { recursive: true });
      writeFileSync(join(nested, 'new.mjs'), 'deep context');
    }
    if (change === 'deleted') {
      unlinkSync(join(scope, 'host.mjs'));
      f.candidate.delete('docs/assets/showcase/host.mjs');
    }
    const result = await f.run(f.base, f.candidate, root);
    assert.equal(result.status, 2, `${change}: ${result.output}`);
    assert.match(result.output, change.includes('symlink')
      ? /INVALIDATED VEIL-GOV-001.*context discovery failed.*symlink context entry/
      : change === 'deep' ? /INVALIDATED VEIL-GOV-001.*depth limit exceeded/
        : /INVALIDATED VEIL-GOV-001.*context file (membership|hash) changed/);
  }
});

test('stale and missing approval records fail closed', async () => {
  const f = await approvalFixture();
  f.candidate.delete(approvalsPath);
  await assert.rejects(f.run(), /approval manifest is missing/);
  f.candidate.set(approvalsPath, '{"version":1,"contexts":[],"approvals":[]}');
  const missing = await f.run();
  assert.equal(missing.status, 2);
  assert.match(missing.output, /INVALIDATED VEIL-GOV-001.*record is missing/);
  assert.doesNotMatch(missing.output, /APPROVED VEIL-GOV-001/);
  f.candidate.set(approvalsPath, JSON.stringify(f.manifest));
  f.candidate.set(f.findingPath, 'const removed = true;');
  const result = await f.run();
  assert.equal(result.status, 2);
  assert.match(result.output, /INVALIDATED VEIL-GOV-001.*approved finding is absent/);
  assert.match(result.output, /stale candidate approval has no finding/);
});

test('legacy baseline cannot grow through the old format', async () => {
  const source = 'cap.execute(input);';
  const manifest = await baseline(source);
  const before = new Map([[path, source], [baselinePath, manifest]]);
  await assert.rejects(checkGovernanceWithFrozen({ paths: [...before.keys()],
    before: p => before.get(p), after: p => before.get(p) }), /new legacy allowances are forbidden/);
});

test('approval layer preserves scanner failure and unresolved severity', async () => {
  const f = await approvalFixture();
  f.base.set(approvalsPath, '{"version":1,"contexts":[],"approvals":[]}');
  assert.equal((await f.run()).status, 2);
  f.candidate.set(f.findingPath, 'const broken = ;');
  await assert.rejects(f.run(), /parser failure/);
});

const path = 'src/example.ts';
async function baseline(source, file = path) {
  return JSON.stringify({ version: 1, sites: (await inspectSource(file, source)).map(({ path, anchor, kind }) => ({
    path, anchor, kind, classification: 'TEST_OR_FIXTURE', reason: 'Explicit test fixture site',
  })) });
}
async function compare(source, current, { candidateBaseline, candidatePath = path } = {}) {
  const original = new Map([[path, source], [baselinePath, await baseline(source)]]);
  const candidate = new Map([[candidatePath, current], [baselinePath, candidateBaseline ?? original.get(baselinePath)]]);
  return checkGovernance({ paths: [...new Set([...original.keys(), ...candidate.keys()])],
    before: (file) => original.get(file), after: (file) => candidate.get(file) });
}

for (const source of [
  'capability.execute(input);',
  'const { execute: invoke } = capability; invoke(input);',
  'import { jobManager as manager } from "../../runtime/jobs/job-manager.js"; manager.executePlan(plan);',
  'jobManager.execute(id);',
  'capability[key](input);',
  'import { provider } from "../../providers/http/provider.js"; provider.request(input);',
  'const cap = require("../../capabilities/http/request.js");',
  'const provider = await import("../../providers/http/provider.js");',
]) test(`API route bypass remains rejected even with a trusted allowance: ${source}`, async () => {
  const route = 'src/api/routes/fixture.ts';
  const original = new Map([[route, source], [baselinePath, await baseline(source, route)]]);
  const candidate = new Map([[route, source], [baselinePath, '{"version":1,"sites":[]}']]);
  const result = await checkGovernance({ paths: [...original.keys()],
    before: file => original.get(file), after: file => candidate.get(file) });
  assert.notEqual(result.status, 0);
  assert.match(result.output, /API route references cannot be allowed by a baseline/);
});

test('candidate route allowances must be removed, including retired exceptions', async () => {
  const route = 'src/api/routes/linkedin.routes.ts';
  const source = 'capability.execute(input);';
  const original = new Map([[route, source], [baselinePath, await baseline(source, route)]]);
  await assert.rejects(checkGovernance({ paths: [...original.keys()],
    before: file => original.get(file),
    after: file => file === route ? 'runtime.executePlan(plan);' : original.get(file),
  }), /API route execution allowances are forbidden/);
});

test('API routes can use runtime entry points and nonexecuting job APIs', async () => {
  const source = 'runtime.executePlan(plan); runtime.run(goal); jobManager.get(id); jobManager.list();';
  assert.deepEqual(await inspectSource('src/api/routes/fixture.ts', source), []);
});

for (const [label, source] of [
  ['direct execute', 'obj.execute(input);'],
  ['optional receiver', 'obj?.execute(input);'],
  ['optional call', 'obj.execute?.(input);'],
  ['computed literal', 'obj["execute"](input);'],
  ['computed template', 'obj[`execute`](input);'],
  ['extracted execute', 'const fn = obj.execute;'],
  ['destructured execute', 'const { execute: fn } = obj;'],
  ['quoted destructured execute', 'const { "execute": fn } = obj;'],
  ['computed destructured execute', 'const { ["execute"]: fn } = obj;'],
  ['bound execute', 'const fn = obj.execute.bind(obj);'],
  ['receiver renaming', 'const innocent = obj; innocent.execute(input);'],
  ['type assertion', '(obj as any).execute(input);'],
  ['escaped identifier', 'obj.ex\\u0065cute(input);'],
]) {
  test(`governance rejects ${label}`, async () => {
    const result = await compare('', source);
    assert.equal(result.status, 1);
    assert.match(result.output, /VEIL-GOV-001 src\/example.ts:1:\d+: execution-method reference/);
  });
}

test('each destructured execution reference is an individual site', async () => {
  const sites = await inspectSource(path, 'const {execute: a, execute: b} = cap;');
  assert.equal(sites.length, 2);
  assert.notEqual(sites.at(0).anchor, sites.at(1).anchor);
});

const original = 'function oldRoute() { return cap.execute(input); }';
for (const [label, source, candidatePath] of [
  ['move to another file', original, 'examples/hidden.ts'],
  ['move to another function', original.replace('oldRoute', 'newRoute'), path],
  ['copy a bypass', `${original}\nfunction copied() { return cap.execute(input); }`, path],
  ['second reference beside approved site', original.replace('return ', 'cap.execute(input); return '), path],
  ['replace receiver in approved site', original.replace('cap.execute', 'other.execute'), path],
  ['move statement position', `unrelated();\n${original}`, path],
]) {
  test(`governance allowances cannot transfer: ${label}`, async () => {
    const result = await compare(original, source, { candidatePath });
    assert.equal(result.status, 1);
    assert.match(result.output, /no trusted individual allowance/);
  });
}

for (const expression of ['jm.execute(jobId)', 'jm.executePlan(plan)', 'jm["executePlan"](plan)',
  'jm?.executePlan(plan)', 'const fn = jm.executePlan', 'const {executePlan: fn} = jm',
  'const alias = jm; alias.executePlan(plan)']) {
  test(`governance rejects direct JobManager entrance: ${expression}`, async () => {
    const result = await compare('', `import { jobManager as jm } from './runtime/jobs/job-manager.js'; ${expression};`);
    assert.equal(result.status, 1);
    assert.match(result.output, /direct JobManager execution entrance/);
  });
}

test('namespace and destructured namespace aliases still identify JobManager', async () => {
  for (const source of [
    "import * as jobs from './job-manager.js'; jobs.jobManager.executePlan(plan);",
    "import * as jobs from './job-manager.js'; const { jobManager: jm } = jobs; jm.executePlan(plan);",
    "import * as jobs from './job-manager.js'; const other = jobs; const jm = other.jobManager; jm.executePlan(plan);",
    'jobManager.executePlan(plan);',
  ]) assert.equal((await compare('', source)).status, 1);
});

test('ordinary runtime executePlan and capability definitions are not execution references', async () => {
  assert.equal((await compare('', 'runtime.executePlan(plan); const cap = { async execute(input) { return input; } };')).status, 0);
});

for (const source of ['obj[key](input);', 'obj?.[key]?.(input);', 'const fn = obj[key];',
  'const value = data[key];',
  'const fn = obj[key].bind(obj);', 'obj[key].call(obj);', 'obj[key].apply(obj, args);',
  'const value = data[key]; value(input);', 'const fn = obj[key]; fn?.();',
  'const fn = obj[key]; const alias = fn; alias();',
  'let fn; fn = obj[key]; fn();', '(obj[key]! as Fn)();',
  'const fn = obj[key]; typeof fn; (fn! as Fn)();',
  'const fn = obj[key]; function nested(fn) { return fn; }',
  'const fn = obj[key]; { class fn {} }', 'new (obj[key])();', 'obj[key]`template`;',
  'const fn = obj[key]; const alias = fn;', 'const fn = obj[key]; fn.bind(obj);',
  'const { [key]: fn } = obj;',
  'obj["exe" + "cute"](input);', 'Reflect.get(obj, "execute")(input);',
  'Object.getOwnPropertyDescriptor(obj, "execute");', 'import(moduleName);',
  'const jm = require("./job-manager.js"); jm.executePlan(plan);',
  'export { jobManager } from "./job-manager.js";']) {
  test(`governance fails closed on unsupported access: ${source}`, async () => {
    const result = await compare('', source);
    assert.equal(result.status, 2);
    assert.match(result.output, /VEIL-GOV-001.*unsupported/);
  });
}

for (const [label, source] of [
  ['bare dynamic data read', 'input[field]; object[key]; array[index]; totals[kind];'],
  ['dynamic data comparison', 'if (input[field] === expected) report();'],
  ['dynamic array access', 'function read(index) { return array[index]; }'],
  ['data declaration and return', 'function read() { const value = input[field]; return value; }'],
  ['data binding with executable-looking names', 'const fn = cap[key]; if (fn === expected) report();'],
  ['formatted data', 'const value = input[field]; JSON.stringify(value);'],
  ['validated data', 'const value = input[field]; if (!validate(value)) report();'],
  ['numeric accumulator', 'const total = totals[kind]; total.before += count;'],
  ['data member traversal', 'function read() { let value = result; value = value[key]; return value; }'],
  ['scoped data declarations', '{ const value = input[field]; report(value); } { const value = other[key]; report(value); }'],
  ['data alias', 'const value = input[field]; const alias = value; if (alias === expected) report();'],
  ['nullish data use', 'const value = input[field] ?? ""; JSON.stringify(value);'],
  ['data as argument', 'canonical(object[key]);'],
]) {
  test(`governance permits ${label} without an allowance`, async () => {
    const result = await compare('', source);
    assert.equal(result.status, 0, result.output);
  });
}

test('adding executable use to an existing data binding fails closed', async () => {
  const source = 'const value = input[field]; if (value === expected) report();';
  const result = await compare(source, `${source}\nvalue(input);`);
  assert.equal(result.status, 2);
  assert.match(result.output, /VEIL-GOV-001.*dynamic invocation or executable extraction/);
});

test('a specifically reviewed validator call cannot authorize another dynamic call', async () => {
  const source = 'const check = validators[type]; check(value);';
  assert.equal((await compare(source, source)).status, 0);
  assert.equal((await compare(source, `${source}\nother[key](value);`)).status, 2);
});

test('candidate baseline expansion cannot self-authorize', async () => {
  const source = 'cap.execute(input);';
  const result = await compare('', source, { candidateBaseline: await baseline(source) });
  assert.equal(result.status, 1);
  assert.match(result.output, /no trusted individual allowance/);
});

test('candidate dynamic allowance cannot self-authorize', async () => {
  const source = 'const fn = obj[key]; fn();';
  const result = await compare('', source, { candidateBaseline: await baseline(source) });
  assert.equal(result.status, 2);
  assert.match(result.output, /no trusted individual allowance/);
});

test('initial adoption never trusts the candidate baseline', async () => {
  const source = 'cap.execute(input);';
  const candidate = new Map([[path, source], [baselinePath, await baseline(source)]]);
  const result = await checkGovernance({ paths: [...candidate.keys()], before: () => undefined, after: (p) => candidate.get(p) });
  assert.equal(result.status, 1);
  assert.match(result.output, /base has no baseline/);
  assert.match(result.output, /no trusted individual allowance/);
});

test('deleting a site retires its allowance without creating a spare allowance', async () => {
  assert.equal((await compare(original, '')).status, 0);
  assert.equal((await compare(original, 'elsewhere.execute(input);')).status, 1);
});

test('formatting, comments, quote style and CRLF do not change site identity', async () => {
  const source = 'function run() { return cap["execute"](input); }';
  const formatted = "// comment\r\nfunction run( ) {\r\n  return cap [ 'execute' ] ( input )\r\n}\r\n";
  assert.equal((await compare(source, formatted)).status, 0);
});

test('malformed syntax fails with a located VEIL-GOV-001 diagnostic', async () => {
  await assert.rejects(compare('', 'const broken = ;'), /VEIL-GOV-001 src\/example.ts:1:\d+: parser failure/);
});

test('invalid, duplicate and stale baselines fail closed', async () => {
  for (const text of ['{', '{}', '{"version":1,"sites":[{}]}']) {
    await assert.rejects(compare('', '', { candidateBaseline: text }), /VEIL-GOV-001 candidate: invalid/);
  }
  const valid = JSON.parse(await baseline(original));
  valid.sites.push(valid.sites.at(0));
  assert.throws(() => parseBaseline(JSON.stringify(valid), 'base'), /duplicate/);
  const obsolete = JSON.parse(await baseline('obj[key]();'));
  obsolete.sites.at(0).classification = 'data';
  assert.throws(() => parseBaseline(JSON.stringify(obsolete), 'candidate'), /invalid/);
  const text = await baseline(original);
  await assert.rejects(checkGovernance({ paths: [path, baselinePath],
    before: (p) => p === baselinePath ? '{}' : '', after: () => undefined }), /VEIL-GOV-001 base: invalid baseline/);
  await assert.rejects(checkGovernance({ paths: [path, baselinePath],
    before: (p) => p === baselinePath ? text : '', after: () => undefined }), /VEIL-GOV-001 base: stale allowance/);
});

test('JSX, TSX, module variants and TypeScript execution wrappers parse without stripping', async () => {
  for (const [file, source] of [
    ['view.tsx', 'const view = <button onClick={() => (cap as Capability).execute!({})} />;'],
    ['view.jsx', 'const view = <button onClick={() => cap.execute({})} />;'],
    ['module.mts', 'export const run = (cap satisfies Capability).execute;'],
    ['module.cts', 'const run = cap.execute;'],
    ['module.cjs', 'module.exports = cap.execute;'],
  ]) assert.equal((await inspectSource(file, source)).at(0).kind, 'execute');
});

test('unreadable analysis input fails closed', async () => {
  await assert.rejects(inspectTree(['outside.ts'], () => { throw new Error('Not a regular file'); }),
    /VEIL-GOV-001 outside.ts: unreadable analysis input/);
});

test('complete relevant repository parses and current individual sites classify correctly', async () => {
  const root = join(import.meta.dirname, '..');
  const paths = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'],
    { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
  const read = (file) => readFileSync(join(root, file), 'utf8');
  const report = await inspectTree(new Set(paths), read);
  const sites = parseBaseline(read(baselinePath), 'inventory');
  const key = ({ path, anchor, kind }) => `${path}:${anchor}:${kind}`;
  const manifest = parseApprovals(read(approvalsPath), 'inventory');
  const approved = manifest.approvals;
  const expectedCore = [
  {
    "path": "src/runtime/execution/governed-value.ts",
    "kind": "dynamic",
    "proposedClassification": "GOVERNED_MACHINERY",
    "anchor": "053fcaf3857b1a0a91f350c516df8df4e479c8ead33aaba515ff47b193326767"
  },
  {
    "path": "src/runtime/execution/governed-value.ts",
    "kind": "dynamic",
    "proposedClassification": "GOVERNED_MACHINERY",
    "anchor": "588445d6a5ca1f2f5a2837fc76ce70be08739b1864a0e1ac256580b86536c389"
  },
  {
    "path": "src/runtime/jobs/job-manager.ts",
    "kind": "job-manager",
    "proposedClassification": "GOVERNED_MACHINERY",
    "anchor": "826991d189388a0b044efef98ca2fb2cb4c33dc0aabee5edd692d9100ec9c237"
  },
  {
    "path": "src/runtime/jobs/job-manager.ts",
    "kind": "dynamic",
    "proposedClassification": "GOVERNED_MACHINERY",
    "anchor": "ca7cdeb9ef4f4a402bb5407f9d5f9822eedf87063d9aff6f9d07eaf8e93da1b6"
  },
  {
    "path": "src/runtime/jobs/job-manager.ts",
    "kind": "execute",
    "proposedClassification": "GOVERNED_MACHINERY",
    "anchor": "78492cd68ea4e67fc18c10f0e131a55d0ffa610a15c0d62210191fa20db9c695"
  },
  {
    "path": "src/runtime/execution/plan-validator.ts",
    "kind": "dynamic",
    "proposedClassification": "GOVERNED_MACHINERY",
    "anchor": "c5247c4b57c15c73ad45e3e147f1008523e3ec003eb247e6490ecfacbd873918"
  },
  {
    "path": "src/sdk/capability/create-capability.ts",
    "kind": "execute",
    "proposedClassification": "GOVERNED_MACHINERY",
    "anchor": "f22866f62b7987a6d3d6a61183db2509415c56a124402fc85e06675c92339309"
  },
  {
    "path": "src/sdk/capability/create-capability.ts",
    "kind": "execute",
    "proposedClassification": "GOVERNED_MACHINERY",
    "anchor": "1076662fbb4d5c42b878c6fad5ee3db77d2650c39292c2e889df72688f1fb1ea"
  },
  {
    "path": "src/runtime/registry/canonical-schema.ts",
    "kind": "dynamic",
    "proposedClassification": "GOVERNED_MACHINERY",
    "anchor": "75a66b37c0d834e7800c2027c172c029bf68b6c9db552ad1335efd211e36537d"
  },
  {
    "path": "src/runtime/registry/canonical-schema.ts",
    "kind": "dynamic",
    "proposedClassification": "GOVERNED_MACHINERY",
    "anchor": "cb3d32302ba498d66bad8f6964e82fcd3e330b1b0e391b841f845c2b51699724"
  },
  {
    "path": "src/runtime/registry/canonical-schema.ts",
    "kind": "dynamic",
    "proposedClassification": "GOVERNED_MACHINERY",
    "anchor": "e897e633dca9f631b78f4fb0a8e15791f774d7b5110b576adc826ca59aca11e6"
  },
  {
    "path": "src/runtime/registry/canonical-schema.ts",
    "kind": "dynamic",
    "proposedClassification": "GOVERNED_MACHINERY",
    "anchor": "26d435b728034d31ba7a8f6cb861e846e98209ae263e5d37312474ede24fe655"
  },
  {
    "path": "src/runtime/registry/canonical-schema.ts",
    "kind": "dynamic",
    "proposedClassification": "GOVERNED_MACHINERY",
    "anchor": "f73ea41d77b217a9c0923f48cd1ec2f42573d7d0c76e1b3948d2a193840985e3"
  },
  {
    "path": "src/runtime/operator-runtime.ts",
    "kind": "execute",
    "proposedClassification": "LEGITIMATE_NON_CAPABILITY_EXECUTE",
    "anchor": "393ddbcbacde3670215ee326199b7a6a258c3e0dd11412aa80af39fca6931b88"
  }
];
  const expectedEcosystem = [
    {
      path: 'packages/capabilities-mysql/index.js',
      kind: 'execute',
      anchor: '4e4045170628c49ae2c72b1ba5c1ab7c4071928a9ab292ecea2e7dc6c9a31e19',
      context: 'ecosystem-mysql-v1',
    },
    {
      path: 'packages/capabilities-oracle/index.js',
      kind: 'execute',
      anchor: '5880a1aefeace5b0476555dddc238388729e66de3651cefd7573273b26080b4c',
      context: 'ecosystem-oracle-provider-v1',
    },
    {
      path: 'packages/capabilities-oracle/test/oracle.test.js',
      kind: 'execute',
      anchor: '05e023bc8c8929d3c233d58978fc1c1efbca3f334771cb9aef58ac1115611e2d',
      context: 'ecosystem-oracle-fixture-v1',
    },
    ...[
      '94b14743d1a3fcb073c99dc8ca1a408c9aa7254a46476f6c52a6f2426fcfb5e6',
      'cfc258ac0f5a20c184ac0cb6f18229d42815d89dd4e62ce944cc9beb7a3eb863',
      '0cc2e1f348dc1310c246da1f23bb32fd4c24d21802af1a646ee40155b34a96d5',
      '00212d1e4897b56b402756596fcb8a112a7d1a2815133586cea32a6b587d1363',
      '33d319962c6956d8dc979c114031798830fb4a6132d77ca68cddd4b9ce7f66cd',
      '10fb9008d1a1107995bb3230a0a525f627a21e7ceef8ab45373109d029b95a3e',
      'bbe8810c194b603f84b4ae867a1b8c18a899ee49a93529ff857bc1c9af453424',
      'd8ff1b38219475eb2504c150c267ece931078040c32977574d0a650b9ade7be8',
    ].map((anchor) => ({ path: 'packages/capabilities-oracle/test/oracle.test.js', kind: 'execute', anchor, context: 'ecosystem-oracle-fixture-v1' })),
  ];
  const core = approved.filter((site) => site.context === 'core-v1-hardening');
  assert.deepEqual(core.map(key).sort(), expectedCore.map(key).sort());
  const contextScope = new Map([...manifest.contexts].map(([name, context]) => [name, context.scope]));
  assert.deepEqual(approved.filter((site) => contextScope.get(site.context)?.startsWith('ecosystem-'))
    .map(({ path, anchor, kind, context }) => `${path}:${anchor}:${kind}:${contextScope.get(context)}`).sort(),
  expectedEcosystem.map(({ path, anchor, kind, context }) => `${path}:${anchor}:${kind}:${context}`).sort());
  assert.deepEqual(report.findings.map(key).sort(), [...sites, ...approved].map(key).sort());
  assert.equal(sites.length, 21);
  assert.equal(approved.length, 37);
  assert.equal(approved.filter((site) => site.context === 'ui-showcase-2026-11-13').length, 12);
  assert.ok(![...sites, ...approved].some((site) => site.path.startsWith('src/api/routes/')));
  assert.equal(sites.filter((site) => site.classification === 'LEGACY_BYPASS').length, 0);
  assert.equal(sites.filter((site) => site.kind === 'dynamic').length, 15);
  const planningSite = expectedCore.find((site) => site.path === 'src/runtime/operator-runtime.ts'
    && site.kind === 'execute');
  assert.equal(planningSite?.proposedClassification, 'LEGITIMATE_NON_CAPABILITY_EXECUTE');
  const planningApproval = core.find((site) => key(site) === key(planningSite));
  assert.equal(planningApproval?.decision, 'approve');
  assert.match(planningApproval.rationale, /Planning and lifecycle routing return governed plans\/observations/);
  assert.match(planningApproval.rationale, /without dispatching capabilities or granting authority/);
  for (const site of core) assert.equal(digest(readFileSync(join(root, site.path))), site.fileSha256);
  const current = await checkGovernanceWithFrozen({ paths, before: read, after: read,
    beforeRaw: file => readFileSync(join(root, file)),
    afterRaw: file => readFileSync(join(root, file)), candidateRoot: root });
  assert.equal(current.status, 0, current.output);
  assert.equal((current.output.match(/APPROVED VEIL-GOV-001/g) ?? []).length, 37);
  console.log(`Parser compatibility: ${report.files} files; 21 legacy, fourteen Core, eleven ecosystem and twelve UI sites; Node ${process.versions.node}.`);
});

for (const source of [
  'const jm = jobs[key]; jm.executePlan(plan);',
  'const neutral = values[key]; neutral?.["executePlan"]?.(plan);',
  'const neutral = values[key]; const run = neutral.executePlan; run(plan);',
  'function run(fn = obj[key]) { fn(); }',
  'const { fn = obj[key] } = input; fn();',
  'const [fn = obj[key]] = input; fn();',
  'const run = (fn = obj[key]) => fn?.();',
  'let fn; ({ fn = obj[key] } = input); fn();',
  'Reflect.apply(cap[key], cap, [input]);',
  'Reflect?.["apply"]?.((obj[key] as Function), obj, []);',
  'const fn = obj[key]; Reflect.apply(fn, obj, []);',
  'Reflect.construct(obj[key], []);',
  'Reflect.construct(Fn, [], obj[key]);',
  'function run({ fn = obj[key] } = {}) { fn(); }',
  'function run([fn = obj[key]] = []) { fn(); }',
]) {
  test(`external review execution regression: ${source}`, async () => {
    const result = await compare('', source);
    assert.equal(result.status, 2, result.output);
    assert.match(result.output, /VEIL-GOV-001.*unsupported/);
  });
}
for (const extension of ['cjsx', 'mjsx', 'ctsx', 'mtsx']) {
  test(`external review JSX extension regression: ${extension}`, async () => {
    const sites = await inspectSource(`view.${extension}`, 'const view = <button onClick={() => obj.execute(input)} />;');
    assert.equal(sites.length, 1);
    assert.equal(sites[0].kind, 'execute');
  });
}

for (const source of [
  'function read(value = obj[key]) { return value === expected; }',
  'const { value = obj[key] } = input; report(value);',
  'const [value = obj[key]] = input; report(value);',
  'Reflect.apply(fn, obj[key], []);',
  'Reflect.apply(fn, obj, [input[key]]);',
  'Reflect.construct(fn, [input[key]]);',
]) {
  test(`external review data remains allowed: ${source}`, async () => {
    const result = await compare('', source);
    assert.equal(result.status, 0, result.output);
  });
}

for (const operator of ['=', '||=', '&&=', '??=']) {
  for (const use of ['(obj[key] OP fallback)();', 'const fn = (obj[key] OP fallback); fn();', '(obj[key] OP fallback)?.();']) {
    const source = use.replace('OP', operator);
    test(`second review assignment execution: ${source}`, async () => {
      const result = await compare('', source);
      assert.equal(result.status, 2, result.output);
      assert.match(result.output, /VEIL-GOV-001.*unsupported/);
    });
  }
  test(`second review assignment data: ${operator}`, async () => {
    const result = await compare('', `obj[key] ${operator} fallback; const value = (obj[key] ${operator} fallback); report(value);`);
    assert.equal(result.status, 0, result.output);
  });
}
for (const source of [
  'function invoke(manager = jobManager) { return manager.executePlan(plan); }',
  'const invoke = (manager = jobManager) => manager?.executePlan(plan);',
  'function invoke({ manager = jobManager } = {}) { manager.executePlan(plan); }',
  'function invoke([manager = jobManager] = []) { manager.executePlan(plan); }',
  'function invoke(first = jobManager, second = first) { second.executePlan(plan); }',
  'function invoke(manager = (jobManager as Manager)) { manager["executePlan"](plan); }',
  'const { manager = jobManager } = input; manager.executePlan(plan);',
  'let manager; ({ manager = jobManager } = input); manager.executePlan(plan);',
  'import { jobManager as original } from "./job-manager.js"; function invoke(manager = original) { manager.executePlan(plan); }',
  'import * as jobs from "./job-manager.js"; function invoke(namespace = jobs) { const { jobManager: manager } = namespace; manager.executePlan(plan); }',
]) {
  test(`second review manager default: ${source}`, async () => {
    const result = await compare('', source);
    assert.equal(result.status, 1, result.output);
    assert.match(result.output, /VEIL-GOV-001.*direct JobManager execution entrance/);
  });
}

test('second review assignment RHS invocation follows the expression result', async () => {
  const result = await compare('', 'let fn; (fn = obj[key])(); report(fn);');
  assert.equal(result.status, 2, result.output);
  assert.match(result.output, /VEIL-GOV-001.*unsupported/);
});
test('second review unrelated parameter defaults remain allowed', async () => {
  const result = await compare('', 'function invoke(manager = runtime) { return manager.executePlan(plan); }');
  assert.equal(result.status, 0, result.output);
});

for (const source of [
  'const { jobManager: jm = fallback } = jobs; jm.executePlan(plan);',
  'const { "jobManager": neutral = fallback } = jobs; neutral?.["executePlan"]?.(plan);',
  'const { ["jobManager"]: neutral = fallback } = jobs; neutral.executePlan(plan);',
  'let neutral; ({ jobManager: neutral = fallback } = jobs); neutral.executePlan(plan);',
  'function invoke({ jobManager: neutral = fallback } = jobs) { neutral.executePlan(plan); }',
  'const alias = jobs; const { jobManager: neutral = fallback } = alias; neutral.executePlan(plan);',
]) {
  test(`third review namespace default: ${source}`, async () => {
    const result = await compare('', `import * as jobs from './job-manager.js'; ${source}`);
    assert.equal(result.status, 1, result.output);
    assert.match(result.output, /VEIL-GOV-001.*direct JobManager execution entrance/);
  });
}
for (const source of [
  'obj[0](input);',
  'const fn = obj[0]; fn();',
  'const fn = obj[0];',
  'obj?.[0]?.(input);',
  'const fn = obj[0].bind(obj);',
  'Reflect.apply(obj[0], obj, []);',
  'obj[0x0](input);',
  'obj[-1](input);',
  'obj[0n](input);',
]) {
  test(`third review numeric execution: ${source}`, async () => {
    const result = await compare('', source);
    assert.equal(result.status, 2, result.output);
    assert.match(result.output, /VEIL-GOV-001.*unsupported/);
  });
}
for (const source of [
  'const value = array[0]; report(value);',
  'if (array[0] === expected) report();',
  'function read() { return array[0]; }',
  'const value = array[0]; returnValue(value === expected);',
  'array[0] = value; array[0] += 1;',
  'function read() { return array[0n]; }',
  'import * as jobs from "./job-manager.js"; const { other: neutral = fallback } = jobs; neutral.executePlan(plan);',
  'const { jobManager: neutral = fallback } = data; neutral.executePlan(plan);',
]) {
  test(`third review ordinary data or unrelated binding: ${source}`, async () => {
    const result = await compare('', source);
    assert.equal(result.status, 0, result.output);
  });
}

test('third review BigInt site identities ignore literal formatting', async () => {
  const result = await compare('obj[0n](input);', 'obj[0x0n](input);');
  assert.equal(result.status, 0, result.output);
});

for (const source of [
  "import jm = require('../../runtime/jobs/job-manager.js'); jm.executePlan(plan);",
  "export import jm = require('./job-manager.js'); jm.executePlan(plan);",
]) test(`final review import equals: ${source}`, async () => {
  const result = await compare('', source);
  assert.equal(result.status, 2, result.output);
  assert.match(result.output, /VEIL-GOV-001.*unsupported/);
});
for (const expression of ['jobManager || fallback', 'jobManager && fallback', 'fallback ?? jobManager',
  'condition ? jobManager : fallback', 'condition ? fallback : jobManager',
  '(condition ? jobManager : fallback) || other']) {
  test(`final review manager expression: ${expression}`, async () => {
    const result = await compare('', `const jm = ${expression}; jm.executePlan(plan);`);
    assert.notEqual(result.status, 0, result.output);
    assert.match(result.output, /VEIL-GOV-001/);
  });
}

for (const source of [
  'import * as jobs from "./job-manager.js"; import jm = jobs.jobManager; jm.executePlan(plan);',
  'import jm = Other.Manager; jm.executePlan(plan);',
]) test(`final review related import equals fails closed: ${source}`, async () => {
  assert.equal((await compare('', source)).status, 2);
});
for (const source of [
  'import type jm = require("./job-manager.js");',
  'const runtime = condition ? firstRuntime : secondRuntime; runtime.executePlan(plan);',
  'const runtime = firstRuntime || secondRuntime; runtime.executePlan(plan);',
  'const runtime = jobManager ? firstRuntime : secondRuntime; runtime.executePlan(plan);',
]) test(`final review unrelated expression or type import allowed: ${source}`, async () => {
  assert.equal((await compare('', source)).status, 0);
});
for (const source of [
  'const first = jobManager; const neutral = condition ? first : fallback; neutral.executePlan(plan);',
  '(jobManager || fallback).executePlan(plan);',
  'function invoke(neutral = condition ? jobManager : fallback) { neutral.executePlan(plan); }',
]) test(`final review adjacent local manager expression: ${source}`, async () => {
  assert.equal((await compare('', source)).status, 1);
});


test('Core scope retains trusted approval and rejects candidate self-authorization', async () => {
  const f = await approvalFixture('core-v1');
  assert.equal((await f.run()).status, 0);
  f.base.set(approvalsPath, '{"version":1,"contexts":[],"approvals":[]}');
  const result = await f.run();
  assert.equal(result.status, 2, result.output);
  assert.match(result.output, /UNRESOLVED VEIL-GOV-001/);
});

for (const change of ['source-bytes', 'test-bytes', 'required-bytes', 'removed',
  'ignored', 'untracked', 'nested', 'symlink', 'directory-symlink', 'required-symlink']) {
  test(`Core scope fails closed for ${change}`, async (t) => {
    const f = await approvalFixture('core-v1');
    const root = mkdtempSync(join(tmpdir(), 'veil-core-context-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    for (const [path, value] of f.candidate) {
      if (path === baselinePath || path === approvalsPath) continue;
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), value);
    }
    const set = (path, value) => {
      f.candidate.set(path, value);
      writeFileSync(join(root, path), value);
    };
    if (change === 'source-bytes') set(f.findingPath, 'obj[key]();\n');
    if (change === 'test-bytes') set('test/fixture.txt', 'changed');
    if (change === 'required-bytes') set('LICENSE', 'changed');
    if (change === 'removed') {
      f.candidate.delete('test/fixture.txt');
      unlinkSync(join(root, 'test/fixture.txt'));
    }
    if (change === 'ignored' || change === 'untracked') {
      writeFileSync(join(root, 'src/extra.tmp'), 'new');
      if (change === 'ignored') {
        writeFileSync(join(root, '.gitignore'), 'src/extra.tmp\n');
        execFileSync('git', ['init', '-q', root]);
        execFileSync('git', ['check-ignore', '-q', 'src/extra.tmp'], { cwd: root });
      }
    }
    if (change === 'nested') {
      mkdirSync(join(root, 'test/nested/deeper'), { recursive: true });
      writeFileSync(join(root, 'test/nested/deeper/new.txt'), 'new');
    }
    if (change === 'symlink') symlinkSync('fixture.ts', join(root, 'src/link.ts'));
    if (change === 'directory-symlink') symlinkSync('.', join(root, 'test/link'));
    if (change === 'required-symlink') {
      unlinkSync(join(root, 'LICENSE'));
      symlinkSync('NOTICE', join(root, 'LICENSE'));
    }
    const result = await f.run(f.base, f.candidate, root);
    assert.equal(result.status, 2, result.output);
    assert.match(result.output, change.includes('symlink')
      ? /INVALIDATED VEIL-GOV-001.*context discovery failed.*symlink context entry/
      : /INVALIDATED VEIL-GOV-001.*context file (membership|hash) changed/);
  });
}

test('Core approval metadata, stale records and malformed records fail closed', async () => {
  for (const change of ['metadata', 'stale', 'malformed']) {
    const f = await approvalFixture('core-v1');
    const manifest = structuredClone(f.manifest);
    if (change === 'metadata') manifest.approvals[0].rationale += ' changed';
    if (change === 'stale') manifest.approvals[0].anchor = '0'.repeat(64);
    if (change === 'malformed') manifest.approvals[0].reviewer.identity = '';
    f.candidate.set(approvalsPath, JSON.stringify(manifest));
    if (change === 'malformed') await assert.rejects(f.run(), /invalid or duplicate approval record/);
    else {
      const result = await f.run();
      assert.equal(result.status, 2, result.output);
      assert.match(result.output, /INVALIDATED VEIL-GOV-001/);
    }
  }
});
