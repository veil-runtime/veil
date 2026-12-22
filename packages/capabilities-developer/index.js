'use strict';
const { execFileSync } = require('node:child_process');
const dns = require('node:dns').promises;
const fs = require('node:fs');
const net = require('node:net');
const VERSION = '0.1.0';
const short = { type: 'string', minLength: 1, maxLength: 256 };
function schema(properties, required) { return { type: 'object', properties, required, additionalProperties: false }; }
function isLoopbackAddress(address) {
  if (typeof address !== 'string' || !address) return false;
  const normalized = address.toLowerCase();
  if (normalized === '::1') return true;
  const mapped = normalized.startsWith('::ffff:') ? normalized.slice(7) : normalized;
  if (net.isIP(mapped) !== 4) return false;
  return mapped.split('.').map(Number)[0] === 127;
}
function configured(base, allowLoopbackHttp) {
  const url = new URL(base);
  const loopbackHost = ['127.0.0.1', '[::1]', 'localhost'].includes(url.hostname);
  if (url.username || url.password || url.search || url.hash || (url.protocol !== 'https:' &&
      !(allowLoopbackHttp && url.protocol === 'http:' && loopbackHost))) {
    throw new Error('Developer service base URL must be HTTPS or approved loopback HTTP');
  }
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url;
}
async function resolveLoopback(hostname, lookup) {
  if (hostname === '127.0.0.1') return '127.0.0.1';
  if (hostname === '[::1]') return '::1';
  if (hostname !== 'localhost') throw new Error('Loopback host is not approved');
  const records = await lookup('localhost', { all: true });
  if (!Array.isArray(records) || records.length === 0 || records.some(record => !isLoopbackAddress(record.address))) {
    throw new Error('localhost resolution is not confined to loopback addresses');
  }
  return records[0].address;
}
function safeName(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_.-]{1,128}$/.test(value) || value === '.' || value === '..') {
    throw new Error('Invalid service identifier');
  }
  return encodeURIComponent(value);
}
async function cancelBody(response) {
  try { await response?.body?.cancel?.(); } catch { /* Preserve the request failure. */ }
}
function createDeveloperModule(options = {}) {
  const repo = options.repositoryPath;
  if (repo !== undefined && (!fs.statSync(repo).isDirectory())) throw new Error('Repository path must be a directory');
  const services = {};
  for (const name of ['github', 'gitlab', 'jira']) {
    if (options[name]) {
      const service = options[name];
      if (typeof service.token !== 'undefined' && (typeof service.token !== 'string' || /[\r\n]/.test(service.token))) throw new Error('Invalid host token');
      const url = configured(service.baseUrl, options.allowLoopbackHttp);
      services[name] = { url, token: service.token, loopback: url.protocol === 'http:' };
    }
  }
  if (!repo && Object.keys(services).length === 0) throw new Error('A repository or service configuration is required');
  const transport = options.fetch ?? globalThis.fetch;
  if (typeof transport !== 'function') throw new Error('Fetch transport is required');
  const lookup = options.lookup ?? ((hostname, settings) => dns.lookup(hostname, settings));
  if (typeof lookup !== 'function') throw new Error('DNS lookup is required');
  function git(args) {
    if (!repo) throw new Error('Git repository is not configured');
    return execFileSync('git', ['-C', repo, ...args], {
      encoding: 'utf8', timeout: 5000, maxBuffer: 1048576,
      env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_CONFIG_NOSYSTEM: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trimEnd();
  }
  async function serviceRequest(name, relative, method, payload, context) {
    const config = services[name];
    if (!config) throw new Error(`${name} service is not configured`);
    const destination = new URL(relative, config.url);
    if (destination.origin !== config.url.origin || !destination.pathname.startsWith(config.url.pathname)) throw new Error('Service destination escaped base URL');
    const headers = { accept: 'application/json', ...(payload === undefined ? {} : { 'content-type': 'application/json' }),
      ...(config.token ? { authorization: `Bearer ${config.token}` } : {}) };
    if (config.loopback) {
      const address = await resolveLoopback(config.url.hostname, lookup);
      const rebinding = await resolveLoopback(config.url.hostname, lookup);
      if (rebinding !== address) throw new Error('Loopback resolution changed before connect');
      headers.host = config.url.host;
      destination.hostname = address.includes(':') ? `[${address}]` : address;
      if (!isLoopbackAddress(address)) throw new Error('Loopback connection escaped loopback addresses');
    }
    const signal = AbortSignal.any([context?.signal ?? new AbortController().signal, AbortSignal.timeout(10000)]);
    const response = await transport(destination.href, { method, redirect: 'manual', signal, headers,
      body: payload === undefined ? undefined : JSON.stringify(payload) });
    if (signal.aborted) {
      await cancelBody(response);
      throw new Error('Service request cancelled or timed out; remote effect may have occurred');
    }
    if (!response || !Number.isInteger(response.status) || typeof response.ok !== 'boolean') {
      await cancelBody(response);
      throw new Error('Invalid service response');
    }
    if (response.status >= 300 && response.status < 400) {
      await cancelBody(response);
      throw new Error('Service redirect rejected');
    }
    if (!response.ok) {
      await cancelBody(response);
      throw new Error(`${name} returned HTTP ${response.status}`);
    }
    if (response.status === 204) { await cancelBody(response); return {}; }
    if (!response.body || typeof response.body.getReader !== 'function') {
      await cancelBody(response);
      throw new Error('Invalid service response');
    }
    const reader = response.body.getReader();
    const chunks = []; let length = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > 1048576) throw new Error('Service response exceeds size limit');
        chunks.push(value);
      }
    } finally { await reader.cancel().catch(() => {}); }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  }
  function serviceGet(name, relative, context) { return serviceRequest(name, relative, 'GET', undefined, context); }
  const definitions = [
    ['developer.git.branch', 'Read current branch from a host-selected repository.', schema({}, []), schema({ branch: short }, ['branch']),
      () => ({ branch: git(['symbolic-ref', '--quiet', '--short', 'HEAD']) })],
    ['developer.git.commit', 'Read current commit metadata from a host-selected repository.', schema({}, []),
      schema({ hash: short, subject: short, author: short, authoredAt: short }, ['hash', 'subject', 'author', 'authoredAt']),
      () => { const [hash, subject, author, authoredAt] = git(['log', '-1', '--format=%H%n%s%n%an%n%aI']).split('\n'); return { hash, subject, author, authoredAt }; }],
    ['developer.git.status', 'Read bounded worktree status from a host-selected repository.', schema({}, []),
      schema({ entries: { type: 'array', maxItems: 1000, items: short } }, ['entries']),
      () => ({ entries: git(['status', '--porcelain=v1', '--untracked-files=no']).split('\n').filter(Boolean).slice(0, 1000) })],
    ['developer.github.repository', 'Read GitHub repository metadata.', schema({ owner: short, repository: short }, ['owner', 'repository']),
      schema({ name: short, fullName: short, defaultBranch: short }, ['name', 'fullName', 'defaultBranch']),
      async (input, context) => { const data = await serviceGet('github', `repos/${safeName(input.owner)}/${safeName(input.repository)}`, context);
        return { name: data.name, fullName: data.full_name, defaultBranch: data.default_branch }; }],
    ['developer.gitlab.project', 'Read GitLab project metadata.', schema({ project: short }, ['project']),
      schema({ name: short, path: short, defaultBranch: short }, ['name', 'path', 'defaultBranch']),
      async (input, context) => { const data = await serviceGet('gitlab', `api/v4/projects/${encodeURIComponent(input.project)}`, context);
        return { name: data.name, path: data.path_with_namespace, defaultBranch: data.default_branch }; }],
    ['developer.jira.issue', 'Read Jira issue summary and status.', schema({ key: short }, ['key']),
      schema({ key: short, summary: short, status: short }, ['key', 'summary', 'status']),
      async (input, context) => { const data = await serviceGet('jira', `rest/api/3/issue/${safeName(input.key)}?fields=summary,status`, context);
        return { key: data.key, summary: data.fields?.summary, status: data.fields?.status?.name }; }],
    ['developer.github.pullRequest', 'Read one GitHub pull request.',
      schema({ owner: short, repository: short, number: { type: 'integer', minimum: 1 } }, ['owner', 'repository', 'number']),
      schema({ number: { type: 'integer', minimum: 1 }, title: short, state: short, url: { type: 'string', minLength: 1, maxLength: 2048 } },
        ['number', 'title', 'state', 'url']),
      async (input, context) => { const data = await serviceGet('github',
        `repos/${safeName(input.owner)}/${safeName(input.repository)}/pulls/${input.number}`, context);
        return { number: data.number, title: data.title, state: data.state, url: data.html_url }; }],
    ['developer.github.workflow', 'Read one GitHub Actions workflow.',
      schema({ owner: short, repository: short, workflow: short }, ['owner', 'repository', 'workflow']),
      schema({ id: { type: 'integer', minimum: 1 }, name: short, state: short }, ['id', 'name', 'state']),
      async (input, context) => { const data = await serviceGet('github',
        `repos/${safeName(input.owner)}/${safeName(input.repository)}/actions/workflows/${safeName(input.workflow)}`, context);
        return { id: data.id, name: data.name, state: data.state }; }],
    ['developer.github.issueCreate', 'Create a GitHub issue in a host authorized repository.',
      schema({ owner: short, repository: short, title: short, body: { type: 'string', maxLength: 4096 } },
        ['owner', 'repository', 'title', 'body']),
      schema({ number: { type: 'integer', minimum: 1 }, url: { type: 'string', minLength: 1, maxLength: 2048 } }, ['number', 'url']),
      async (input, context) => { const data = await serviceRequest('github',
        `repos/${safeName(input.owner)}/${safeName(input.repository)}/issues`, 'POST',
        { title: input.title, body: input.body }, context);
        return { number: data.number, url: data.html_url }; }, 'write'],
    ['developer.github.workflowDispatch', 'Dispatch one host authorized GitHub Actions workflow.',
      schema({ owner: short, repository: short, workflow: short, ref: short }, ['owner', 'repository', 'workflow', 'ref']),
      schema({ accepted: { type: 'boolean', const: true } }, ['accepted']),
      async (input, context) => { await serviceRequest('github',
        `repos/${safeName(input.owner)}/${safeName(input.repository)}/actions/workflows/${safeName(input.workflow)}/dispatches`,
        'POST', { ref: input.ref }, context);
        return { accepted: true }; }, 'write'],
  ];
  const capabilities = definitions.map(([name, description, inputJsonSchema, outputJsonSchema, action, risk = 'read']) => ({
    name, version: VERSION, description, risk,
    inputJsonSchema: JSON.parse(JSON.stringify(inputJsonSchema)), outputJsonSchema: JSON.parse(JSON.stringify(outputJsonSchema)),
    async execute(input, context) { if (context?.signal?.aborted) throw new Error('Operation cancelled'); return action(input, context); },
  }));
  return { manifest: { name: '@veil-runtime/capabilities-developer', version: VERSION,
    capabilities: capabilities.map(item => item.name), providerRequirements: ['host-selected Git repository or service credentials'],
    operator: { minVersion: '1.1.0' } }, capabilities };
}
module.exports = { createDeveloperModule };
