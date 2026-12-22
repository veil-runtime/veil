import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const temporary = join(root, '.tmp', `capability-consumer-${process.pid}`);
const npmCli = process.env.npm_execpath;

const packages = [
  { directory: 'packages/capabilities-archive', name: '@veil-runtime/capabilities-archive', factory: 'createArchiveModule' },
  { directory: 'packages/capabilities-data', name: '@veil-runtime/capabilities-data', factory: 'createDataModule' },
  { directory: 'packages/capabilities-xml', name: '@veil-runtime/capabilities-xml', factory: 'createXmlModule' },
  { directory: 'packages/capabilities-filesystem', name: '@veil-runtime/capabilities-filesystem', factory: 'createFilesystemModule' },
  { directory: 'packages/capabilities-http', name: '@veil-runtime/capabilities-http', factory: 'createHttpModule' },
  { directory: 'packages/capabilities-security', name: '@veil-runtime/capabilities-security', factory: 'createSecurityModule' },
  { directory: 'packages/capabilities-sqlite', name: '@veil-runtime/capabilities-sqlite', factory: 'createSqliteModule' },
  { directory: 'packages/capabilities-document', name: '@veil-runtime/capabilities-document', factory: 'createDocumentModule' },
  { directory: 'packages/capabilities-developer', name: '@veil-runtime/capabilities-developer', factory: 'createDeveloperModule' },
  { directory: 'packages/capabilities-communication', name: '@veil-runtime/capabilities-communication', factory: 'createCommunicationModule' },
  { directory: 'packages/capabilities-object-storage', name: '@veil-runtime/capabilities-object-storage', factory: 'createObjectStorageModule' },
  { directory: 'packages/capabilities-queue', name: '@veil-runtime/capabilities-queue', factory: 'createQueueModule' },
  { directory: 'packages/capabilities-intelligence', name: '@veil-runtime/capabilities-intelligence', factory: 'createIntelligenceModule' },
  { directory: 'packages/capabilities-operations', name: '@veil-runtime/capabilities-operations', factory: 'createOperationsModule' },
  { directory: 'packages/capabilities-mcp', name: '@veil-runtime/capabilities-mcp', factory: 'createMcpModule' },
  { directory: 'packages/capabilities-postgres', name: '@veil-runtime/capabilities-postgres', factory: 'createPostgresModule' },
  { directory: 'packages/capabilities-mysql', name: '@veil-runtime/capabilities-mysql', factory: 'createMysqlModule' },
  { directory: 'packages/capabilities-oracle', name: '@veil-runtime/capabilities-oracle', factory: 'createOracleModule' },
  { directory: 'packages/capabilities-sqlserver', name: '@veil-runtime/capabilities-sqlserver', factory: 'createSqlServerModule' },
  { directory: 'examples/external-contributor', name: '@example/veil-capability', factory: 'createContributorModule' },
];

function npm(args, cwd) {
  return execFileSync(npmCli ? process.execPath : 'npm', npmCli ? [npmCli, ...args] : args, {
    cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'],
  });
}

mkdirSync(temporary, { recursive: true });
try {
  const tarballs = [];
  for (const directory of ['.', ...packages.map(item => item.directory)]) {
    const cwd = join(root, directory);
    assert.ok(existsSync(join(cwd, 'package.json')));
    const first = join(temporary, `pack-${tarballs.length}`);
    const repeat = join(temporary, `repeat-${tarballs.length}`);
    mkdirSync(first);
    mkdirSync(repeat);
    const [packed] = JSON.parse(npm(['pack', '--json', '--pack-destination', first], cwd));
    const [again] = JSON.parse(npm(['pack', '--json', '--pack-destination', repeat], cwd));
    assert.deepEqual(readFileSync(join(first, packed.filename)), readFileSync(join(repeat, again.filename)),
      `${packed.name}: repeat pack differs`);
    assert.ok(packed.files.some(file => file.path === 'LICENSE'), `${packed.name}: LICENSE missing`);
    assert.ok(packed.files.some(file => file.path === 'NOTICE'), `${packed.name}: NOTICE missing`);
    assert.ok(packed.files.every(file => !file.path.startsWith('test/') && !file.path.startsWith('src/')),
      `${packed.name}: test or source files leaked into artifact`);
    tarballs.push(join(first, packed.filename));
  }
  const consumer = join(temporary, 'consumer');
  mkdirSync(consumer);
  writeFileSync(join(consumer, 'package.json'), JSON.stringify({ private: true, type: 'commonjs' }));
  npm(['install', ...tarballs], consumer);
  npm(['audit', '--omit=dev'], consumer);
  const script = [
    "const assert = require('node:assert/strict');",
    "const { OperatorRuntime } = require('@veil-runtime/core');",
    'const packages = ' + JSON.stringify(packages) + ';',
    'function sample(schema) {',
    '  if (schema.const !== undefined) return schema.const;',
    '  if (schema.enum) return schema.enum[0];',
    '  if (schema.type === "string") return "x".repeat(Math.max(0, schema.minLength ?? 0));',
    '  if (schema.type === "integer" || schema.type === "number") return schema.minimum ?? 0;',
    '  if (schema.type === "boolean") return false;',
    '  if (schema.type === "null") return null;',
    '  if (schema.type === "array") return Array.from({ length: schema.minItems ?? 0 }, () => sample(schema.items));',
    '  return Object.fromEntries((schema.required ?? []).map(name => [name, sample(schema.properties[name])]));',
    '}',
    'async function verify() {',
    'for (const entry of packages) {',
    '  const name = entry.name;',
    '  const installed = require(name);',
    '  const catalogue = require(name + "/catalogue.json");',
    '  const noop = { async send() {} };',
    '  const storage = { async get() { return null; }, async put() {}, async delete() {}, async list() { return []; } };',
    '  const queue = { async send() { return { messageId: "one" }; }, async receive() { return []; },',
    '    async acknowledge() {}, async inspect() { return { available: 0 }; } };',
    '  const intelligence = { async classify() { return { label: "one", confidence: 1 }; },',
    '    async extract() { return { values: {} }; }, async summarize() { return { summary: "" }; },',
    '    async embed() { return { vector: [0] }; }, async retrieve() { return { matches: [] }; } };',
    '  const config = entry.factory === "createFilesystemModule" ? { root: process.cwd() } :',
    '    entry.factory === "createHttpModule" ? { allowedOrigins: ["http://127.0.0.1:1"] } :',
    '    entry.factory === "createDeveloperModule" ? { repositoryPath: process.cwd(), github: { baseUrl: "https://example.com" },',
    '      gitlab: { baseUrl: "https://example.com" }, jira: { baseUrl: "https://example.com" } } :',
    '    entry.factory === "createCommunicationModule" ? { smtp: { ...noop, close() {} }, slack: noop, teams: noop, sms: noop } :',
    '    entry.factory === "createObjectStorageModule" ? { bucket: "sample", provider: storage } :',
    '    entry.factory === "createQueueModule" ? { allowedQueues: ["sample"], provider: queue } :',
    '    entry.factory === "createIntelligenceModule" ? intelligence :',
    '    entry.factory === "createOperationsModule" ? {} :',
    '    entry.factory === "createMcpModule" ? { capabilityName: "example.fixture.tool",',
    '      capabilityVersion: "1.0.0", description: "Fixed fixture MCP tool", risk: "write",',
    '      toolName: "fixture_tool", inputJsonSchema: { type: "object" },',
    '      outputJsonSchema: { type: "object" }, client: { async callTool() { return { structuredContent: {} }; } } } :',
    '    entry.factory === "createPostgresModule" ? { async listTables() { return []; },',
    '      async select() { return []; }, async insert() { return { changes: 1 }; }, async close() {} } :',
    '    entry.factory === "createMysqlModule" ? { async validate() { return { connected: true }; },',
    '      async listTables() { return []; }, async listColumns() { return []; }, async select() { return []; },',
    '      async insert() { return { changes: 1 }; }, async batchInsert() { return { changes: 1 }; },',
    '      async update() { return { changes: 1 }; }, async delete() { return { changes: 1 }; } } :',
    '    entry.factory === "createOracleModule" ? { async validate() { return { connected: true }; },',
    '      async listTables() { return []; }, async listColumns() { return []; }, async select() { return []; },',
    '      async insert() { return { changes: 1 }; }, async batchInsert() { return { changes: 1 }; },',
    '      async callProcedure() { return { outputs: {} }; } } :',
    '    entry.factory === "createSqlServerModule" ? { async validate() { return { connected: true }; },',
    '      async listTables() { return []; }, async listColumns() { return []; }, async select() { return []; },',
    '      async insert() { return { changes: 1 }; }, async batchInsert() { return { changes: 1 }; },',
    '      async update() { return { changes: 1 }; }, async delete() { return { changes: 1 }; } } : undefined;',
    '  const provider = entry.factory === "createSqliteModule" ?',
    '    installed.createSqliteProvider({ path: "sample.db", allowedTables: ["sample"] }) : undefined;',
    '  const moduleDefinition = installed[entry.factory](provider ?? config);',
    '  assert.deepEqual(moduleDefinition.manifest.capabilities, moduleDefinition.capabilities.map(item => item.name));',
    '  if (catalogue.dynamicAdapter) {',
    '    assert.deepEqual(catalogue.capabilities, []);',
    '    assert.equal(moduleDefinition.capabilities.length, 1);',
    '  } else assert.deepEqual(catalogue.capabilities.map(item => item.name), moduleDefinition.manifest.capabilities);',
    '  let authorizations = 0;',
    "  const runtime = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() {",
    '    authorizations++; return { decision: "deny" }; } } });',
    '  runtime.use(moduleDefinition);',
    '  const unavailablePolicy = new OperatorRuntime({ state: "isolated", authorizer: {',
    '    async authorize() { throw new Error("Policy unavailable"); } } });',
    '  unavailablePolicy.use(moduleDefinition);',
    '  for (const name of moduleDefinition.manifest.capabilities) assert.ok(runtime.describeCapability(name));',
    '  for (const capability of moduleDefinition.capabilities) {',
    '    const plan = input => ({ version: "1.0", steps: [{ id: "one", capability: capability.name, input }] });',
    '    const invalidBefore = authorizations;',
    '    await assert.rejects(() => runtime.executePlan(plan(42)));',
    '    assert.equal(authorizations, invalidBefore);',
    '    const [job, policyFailure] = await Promise.all([',
    '      runtime.executePlan(plan(sample(capability.inputJsonSchema))),',
    '      unavailablePolicy.executePlan(plan(sample(capability.inputJsonSchema))),',
    '    ]);',
    '    assert.notEqual(job.status, "completed");',
    '    assert.equal(policyFailure.status, "failed");',
    '    assert.match(policyFailure.error, /Policy unavailable/);',
    '    assert.equal(policyFailure.events.some(event => event.type === "capability.started"), false);',
    '    assert.equal(authorizations, invalidBefore + 1);',
    '    assert.equal(job.events.some(event => event.type === "capability.started"), false);',
    '    const controller = new AbortController(); controller.abort();',
    '    const cancelled = await runtime.executePlan(plan(sample(capability.inputJsonSchema)),',
    '      { signal: controller.signal });',
    '    assert.equal(cancelled.error, "Execution cancelled");',
    '    assert.equal(authorizations, invalidBefore + 1);',
    '    assert.equal(cancelled.events.some(event => event.type === "capability.started"), false);',
    '    const timedOut = await runtime.executePlan(plan(sample(capability.inputJsonSchema)),',
    '      { timeoutMs: 0 });',
    '    assert.equal(timedOut.error, "Execution deadline exceeded");',
    '    assert.equal(authorizations, invalidBefore + 1);',
    '    assert.equal(timedOut.events.some(event => event.type === "capability.started"), false);',
    '  }',
    '  await runtime.dispose();',
    '  for (const name of moduleDefinition.manifest.capabilities) assert.ok(unavailablePolicy.describeCapability(name));',
    '  await unavailablePolicy.dispose();',
    '  const outputRuntime = new OperatorRuntime({ state: "isolated", authorizer: {',
    '    async authorize() { return { decision: "allow" }; } } });',
    '  outputRuntime.use({ manifest: moduleDefinition.manifest, capabilities:',
    '    moduleDefinition.capabilities.map(capability => ({ ...capability, async execute() { return 42; } })) });',
    '  for (const capability of moduleDefinition.capabilities) {',
    '    const invalidOutputJob = await outputRuntime.executePlan({ version: "1.0",',
    '      steps: [{ id: "one", capability: capability.name, input: sample(capability.inputJsonSchema) }] });',
    '    assert.equal(invalidOutputJob.status, "failed");',
    '    assert.equal(invalidOutputJob.steps[0].result, undefined);',
    '  }',
    '  await outputRuntime.dispose();',
    '  await provider?.close();',
    '}',
    '}',
    'verify().catch(error => { console.error(error); process.exitCode = 1; });',
  ].join('\n');
  writeFileSync(join(consumer, 'verify.cjs'), script);
  execFileSync(process.execPath, ['verify.cjs'], { cwd: consumer, stdio: 'inherit' });
  writeFileSync(join(consumer, 'verify.mjs'), [
    'import assert from "node:assert/strict";',
    'const packages = ' + JSON.stringify(packages) + ';',
    'for (const entry of packages) {',
    '  const imported = await import(entry.name);',
    '  assert.ok(imported.default && Object.keys(imported.default).includes(entry.factory));',
    '}',
  ].join('\n'));
  execFileSync(process.execPath, ['verify.mjs'], { cwd: consumer, stdio: 'inherit' });
  writeFileSync(join(consumer, 'index.ts'), [
    "import { OperatorRuntime } from '@veil-runtime/core';",
    "import { createDataModule } from '@veil-runtime/capabilities-data';",
    "import { createArchiveModule } from '@veil-runtime/capabilities-archive';",
    "import { createXmlModule } from '@veil-runtime/capabilities-xml';",
    "import { createFilesystemModule } from '@veil-runtime/capabilities-filesystem';",
    "import { createHttpModule } from '@veil-runtime/capabilities-http';",
    "import { createSecurityModule } from '@veil-runtime/capabilities-security';",
    "import { createSqliteModule, createSqliteProvider } from '@veil-runtime/capabilities-sqlite';",
    "import { createContributorModule } from '@example/veil-capability';",
    "import { createDocumentModule } from '@veil-runtime/capabilities-document';",
    "import { createDeveloperModule } from '@veil-runtime/capabilities-developer';",
    "import { createCommunicationModule } from '@veil-runtime/capabilities-communication';",
    "import { createObjectStorageModule } from '@veil-runtime/capabilities-object-storage';",
    "import { createQueueModule } from '@veil-runtime/capabilities-queue';",
    "import { createIntelligenceModule } from '@veil-runtime/capabilities-intelligence';",
    "import { createOperationsModule } from '@veil-runtime/capabilities-operations';",
    "import { createMcpModule } from '@veil-runtime/capabilities-mcp';",
    "import { createPostgresModule } from '@veil-runtime/capabilities-postgres';",
    "import { createMysqlModule } from '@veil-runtime/capabilities-mysql';",
    "import { createSqlServerModule } from '@veil-runtime/capabilities-sqlserver';",
    "const runtime = new OperatorRuntime({ state: 'isolated' });",
    'runtime.use(createDataModule());',
    'runtime.use(createArchiveModule());',
    'runtime.use(createXmlModule());',
    "runtime.use(createFilesystemModule({ root: '/tmp' }));",
    "runtime.use(createHttpModule({ allowedOrigins: ['http://127.0.0.1:1'] }));",
    'runtime.use(createSecurityModule());',
    "runtime.use(createSqliteModule(createSqliteProvider({ path: '/tmp/veil-example.db', allowedTables: ['example'] })));",
    'runtime.use(createContributorModule());',
    'void createDocumentModule; void createDeveloperModule; void createCommunicationModule;',
    'void createObjectStorageModule; void createQueueModule; void createIntelligenceModule;',
    'void createOperationsModule; void createMcpModule; void createPostgresModule; void createMysqlModule; void createSqlServerModule;',
  ].join('\n'));
  writeFileSync(join(consumer, 'tsconfig.json'), JSON.stringify({ compilerOptions: {
    target: 'ES2022', module: 'NodeNext', moduleResolution: 'NodeNext', strict: true,
    noEmit: true, skipLibCheck: true, types: [],
  }, files: ['index.ts'] }));
  execFileSync(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '--project', 'tsconfig.json'],
    { cwd: consumer, stdio: 'inherit' });
  console.log(`Packed consumer verified: ${packages.length} capability package(s)`);
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
