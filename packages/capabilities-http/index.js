'use strict';

const VERSION = '0.1.0';
const short = { type: 'string', minLength: 1, maxLength: 2048 };
const body = { type: 'string', maxLength: 1048576 };
const output = { type: 'object', additionalProperties: false, required: ['status', 'body'], properties: {
  status: { type: 'integer', minimum: 100, maximum: 599 }, body,
} };
function input(properties, required) {
  return { type: 'object', additionalProperties: false, properties, required };
}
function origin(raw) {
  const url = new URL(raw);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.hash) {
    throw new Error('HTTP URL must use http(s), without credentials or fragment');
  }
  return url;
}
async function cancelBody(response) {
  try { await response?.body?.cancel?.(); } catch { /* Preserve the request failure. */ }
}

function createHttpModule(options) {
  if (!options || !Array.isArray(options.allowedOrigins) || options.allowedOrigins.length === 0) {
    throw new Error('allowedOrigins must be a nonempty host-controlled array');
  }
  const allowed = new Set(options.allowedOrigins.map(raw => {
    const url = origin(raw);
    if (url.href !== `${url.origin}/`) throw new Error('allowedOrigins entries must be exact origins');
    return url.origin;
  }));
  const headers = { ...(options.headers ?? {}) };
  for (const [name, value] of Object.entries(headers)) {
    if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name) || typeof value !== 'string' || /[\r\n]/.test(value)) {
      throw new Error('Invalid host-owned HTTP header');
    }
  }
  const transport = options.fetch ?? globalThis.fetch;
  if (typeof transport !== 'function') throw new Error('HTTP fetch transport is required');
  const timeoutMs = options.timeoutMs ?? 10000;
  const maxResponseBytes = options.maxResponseBytes ?? 1048576;
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 120000 ||
      !Number.isSafeInteger(maxResponseBytes) || maxResponseBytes < 1 || maxResponseBytes > 1048576) {
    throw new Error('Invalid HTTP timeout or response limit');
  }

  async function request(method, value, context, payload) {
    const url = origin(value.url);
    if (!allowed.has(url.origin)) throw new Error('HTTP destination is not approved');
    if (context?.signal?.aborted) throw new Error('Operation cancelled');
    const signal = AbortSignal.any([context?.signal ?? new AbortController().signal, AbortSignal.timeout(timeoutMs)]);
    const response = await transport(url.href, {
      method, headers: { ...headers, ...(payload === undefined ? {} : { 'content-type': 'application/json' }) },
      body: payload, redirect: 'manual', signal,
    });
    if (signal.aborted) {
      await cancelBody(response);
      throw new Error('HTTP operation cancelled or timed out');
    }
    if (!response || !Number.isInteger(response.status) || response.status < 100 || response.status > 599 ||
        (response.body !== null && typeof response.body?.getReader !== 'function')) {
      await cancelBody(response);
      throw new Error('Invalid HTTP response');
    }
    if (response.status >= 300 && response.status < 400) {
      await cancelBody(response);
      throw new Error('HTTP redirects are disabled');
    }
    if (response.body === null) return { status: response.status, body: '' };
    const reader = response.body.getReader();
    const chunks = [];
    let bytes = 0;
    try {
      while (true) {
        const { done, value: chunk } = await reader.read();
        if (done) break;
        bytes += chunk.byteLength;
        if (bytes > maxResponseBytes) throw new Error('HTTP response exceeds byte limit');
        chunks.push(chunk);
      }
    } finally {
      await reader.cancel().catch(() => {});
    }
    if (signal.aborted) throw new Error('HTTP operation cancelled or timed out');
    return { status: response.status, body: Buffer.concat(chunks).toString('utf8') };
  }
  const definitions = [
    ['http.get', 'Read an approved HTTP URL.', 'read', 'GET', input({ url: short }, ['url']), false],
    ['http.getJson', 'Read and validate a JSON response from an approved URL.', 'read', 'GET', input({ url: short }, ['url']), 'json'],
    ['http.getPages', 'Read bounded array pages using a page query parameter.', 'read', 'GET',
      input({ url: short, startPage: { type: 'integer', minimum: 1, maximum: 1000000 }, maxPages: { type: 'integer', minimum: 1, maximum: 10 } },
        ['url', 'startPage', 'maxPages']), 'pages'],
    ['http.postJson', 'POST JSON to an approved HTTP URL.', 'write', 'POST', input({ url: short, json: body }, ['url', 'json']), true],
    ['http.putJson', 'PUT JSON to an approved HTTP URL.', 'write', 'PUT', input({ url: short, json: body }, ['url', 'json']), true],
    ['http.patchJson', 'PATCH JSON at an approved HTTP URL.', 'write', 'PATCH', input({ url: short, json: body }, ['url', 'json']), true],
    ['http.delete', 'DELETE an approved HTTP URL.', 'destructive', 'DELETE', input({ url: short }, ['url']), false],
    ['http.graphqlQuery', 'Submit a GraphQL document to an approved endpoint; POST may have effects.', 'write', 'POST', input({ url: short, query: short }, ['url', 'query']), 'graphql'],
  ];
  const capabilities = definitions.map(([name, description, risk, method, inputJsonSchema, mode]) => ({
    name, version: VERSION, description, risk,
    inputJsonSchema: JSON.parse(JSON.stringify(inputJsonSchema)),
    outputJsonSchema: JSON.parse(JSON.stringify(mode === 'pages'
      ? input({ pages: { type: 'array', maxItems: 10, items: body } }, ['pages']) : output)),
    async execute(value, context) {
      let payload;
      if (mode === true) {
        JSON.parse(value.json);
        payload = value.json;
      } else if (mode === 'graphql') payload = JSON.stringify({ query: value.query });
      if (mode === 'pages') {
        const pages = [];
        let totalBytes = 0;
        for (let index = 0; index < value.maxPages; index++) {
          const pageUrl = origin(value.url);
          pageUrl.searchParams.set('page', String(value.startPage + index));
          const result = await request('GET', { url: pageUrl.href }, context);
          if (result.status < 200 || result.status >= 300) throw new Error(`Page returned HTTP ${result.status}`);
          const parsed = JSON.parse(result.body);
          if (!Array.isArray(parsed)) throw new Error('Paginated response must be a JSON array');
          if (parsed.length === 0) break;
          totalBytes += Buffer.byteLength(result.body);
          if (totalBytes > 1048576) throw new Error('Paginated output exceeds total byte limit');
          pages.push(result.body);
        }
        return { pages };
      }
      const result = await request(method, value, context, payload);
      if (mode === 'json') {
        if (result.status < 200 || result.status >= 300) throw new Error(`JSON response returned HTTP ${result.status}`);
        JSON.parse(result.body);
      }
      return result;
    },
  }));
  return { manifest: { name: '@veil-runtime/capabilities-http', version: VERSION,
    capabilities: capabilities.map(item => item.name), providerRequirements: ['host-controlled HTTP transport and destination allowlist'],
    operator: { minVersion: '1.1.0' } }, capabilities };
}

module.exports = { createHttpModule };
