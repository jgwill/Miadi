// Run: node --test tests/security-hardening-657.test.cjs
// Real handlers/helpers; isolated providers, credentials, processes and files.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const silent = { log() {}, warn() {}, error() {} };
const next = { NextResponse: { json: (data, options) => Response.json(data, options) } };
function load(file, stubs = {}, env = {}, globals = {}) {
  const code = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(code, {
    module, exports: module.exports, Request, Response, Headers, URL, Buffer, TextEncoder, ReadableStream,
    console: silent, process: { env, cwd: () => root },
    require(name) {
      if (Object.hasOwn(stubs, name)) return stubs[name];
      if (name === 'next/server') return next;
      if (['node:fs', 'node:fs/promises', 'fs', 'path', 'node:path', 'node:stream', 'node:crypto'].includes(name)) return require(name);
      throw new Error('Unexpected dependency: ' + name);
    },
    fetch() { throw new Error('Network is forbidden'); },
    ...globals,
  }, { filename: file, timeout: 5000 });
  return module.exports;
}
function req(method = 'GET', body) {
  const request = new Request('https://fixture.invalid/resource', { method,
    ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }),
  });
  request.nextUrl = new URL(request.url);
  return request;
}
const refusal = { requireApiAccess: async () => Response.json({error: 'Unauthorized'}, {status: 401}) };
const noEffects = new Proxy({}, {get() { throw new Error('Denied request reached a backend'); }});
class RedisStub { static fromEnv() { return noEffects; } }
const common = {
  zod: require('zod'),
  '@/lib/api-access': refusal, '@/lib/tracer': { trace() {} },
  '@upstash/redis': { Redis: RedisStub }, '@vercel/kv': { kv: noEffects },
  '@/lib/session-manager': { SessionManager: noEffects }, '@/lib/data-cache': { CachedDataLoader: noEffects },
  '@/lib/api-tokens': {readerToken() {}, writerToken() {}}, './prompts': {},
  '@/lib/pde-redis': {}, '@/lib/pde-neon': {}, '../../../../lib/retry-failure-recording': {},
};
for (const [file, method] of [
  ['app/api/workflow/qstash/route.ts', 'POST'], ['app/api/workflow/qstash/route.ts', 'GET'],
  ['app/api/session/content/route.ts', 'POST'], ['app/api/session/content/route.ts', 'GET'],
  ['app/api/session/start/route.ts', 'POST'], ['app/api/session/current/route.ts', 'GET'],
  ['app/api/rag/execute/route.ts', 'POST'], ['app/api/rag/status/[uuid]/route.ts', 'GET'],
  ['app/api/rag/results/[uuid]/route.ts', 'GET'], ['app/api/agent/status/[executionId]/route.ts', 'GET'],
  ['app/api/workflow/engine/route.ts', 'POST'],
  ['app/api/workflow/story-generate/route.ts', 'POST'], ['app/api/workflow/story-generate/route.ts', 'GET'],
  ['app/api/pde/milestone-chain/route.ts', 'POST'], ['app/api/pde/milestone-chain/route.ts', 'GET'],
]) {
  test(`${method} ${file} rejects before body/backend access`, async () => {
    const route = load(file, common);
    const request = req(method);
    request.json = () => { throw new Error('Denied body was parsed'); };
    assert.equal((await route[method](request, {params: {uuid: 'fixture', executionId: 'fixture'}})).status, 401);
  });
}
test('authorized messaging request still reaches its configured provider', async () => {
  let calls = 0;
  const route = load('app/api/workflow/qstash/route.ts', {'@/lib/api-access': {requireApiAccess: async () => null}}, {QSTASH_TOKEN: 'fixture-service'}, {
    fetch: async () => { calls++; return Response.json({messageId: 'fixture'}); },
  });
  assert.equal((await route.POST(req('POST', {action: 'publish', destination: 'https://fixture.invalid/job', body: {ok: true}}))).status, 200);
  assert.equal(calls, 1);
});
test('provider completion requires writer authority before reading input or configuration', async () => {
  const route = load('app/api/openai/route.ts', {...common,
    '@/lib/api-access': {validateApiToken: async (_request, write) => {assert.equal(write, true);return false;}},
    '@/lib/openai-config': {getModelConfig() {throw new Error('Denied provider configuration read');}},
  });
  const request = req('POST'); request.json = () => {throw new Error('Denied body was parsed');};
  assert.equal((await route.POST(request)).status, 401);
});
test('workspace identifiers and fallback symlinks cannot select roots outside configuration', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'miadi-workspace-security-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const cloneRoot = path.join(dir, 'clones');
  fs.mkdirSync(path.join(cloneRoot, 'fixture', '.github'), {recursive: true});
  fs.mkdirSync(path.join(dir, 'config'));
  fs.mkdirSync(path.join(dir, 'outside'));
  fs.symlinkSync(path.join(dir, 'outside'), path.join(cloneRoot, 'fixture', 'escape'));
  fs.writeFileSync(path.join(dir, 'config', 'stc-workspaces.json'), JSON.stringify({
    workspaces: [], defaults: {autoClonePath: cloneRoot, stcFiles: [], bots: {}},
  }));
  const {resolveWorkspace} = load('lib/stc/workspace-resolver.ts', {}, {}, {process: {env: {}, cwd: () => dir}});
  for (const repository of ['../..', '../outside', 'fixture/..', 'fixture/.', 'fixture/../../outside', 'fixture\\outside/repo', 'fixture/escape']) {
    assert.equal(resolveWorkspace(repository), null);
  }
  assert.equal(resolveWorkspace('fixture/.github').exists, true);
  assert.equal(resolveWorkspace('fixture/missing').exists, false);
});
for (const mode of ['development', 'production', 'test']) {
  for (const file of ['app/api/agent/execute/route.ts', 'app/api/agent/stream/[executionId]/route.ts']) {
    test(`agent denied in ${mode}: ${file}`, async () => {
      const route = load(file, {...common, '@/lib/api-access': {isWriterRequest: async () => false},
        '@/lib/claude-code-executor': {claudeCodeExecutor: noEffects}}, {NODE_ENV: mode});
      const method = file.includes('/stream/') ? 'GET' : 'POST';
      assert.equal((await route[method](req(method), {params: Promise.resolve({executionId: 'fixture'})})).status, 401);
    });
  }
}
test('GitHub signatures fail closed in every environment and authenticate exact bytes', async () => {
  const { createHmac } = require('node:crypto');
  const secret = 'fixture-webhook-secret';
  const body = '{"fixture":"☃"}';
  for (const mode of ['development', 'production', 'test']) {
    const { validateGitHubWebhook } = load('lib/github-signature.ts', {}, {NODE_ENV: mode, GITHUB_WEBHOOK_SECRET: secret});
    assert.equal(await validateGitHubWebhook(req('POST', {})), false);
    const signed = payload => new Request('https://fixture.invalid/hook', {method: 'POST', body: payload,
      headers: {'x-hub-signature-256': 'sha256=' + createHmac('sha256', secret).update(body).digest('hex')},
    });
    assert.equal(await validateGitHubWebhook(signed(body)), true);
    assert.equal(await validateGitHubWebhook(signed(body + ' ')), false);
    const absent = load('lib/github-signature.ts', {}, {});
    assert.equal(await absent.validateGitHubWebhook(signed(body)), false);
  }
});
test('network trust permits declared reads, never writes without a credential', () => {
  const env = {MIADI_GATE_TRUST_LOOPBACK_HOST: '1', MIADI_TRUST_TAILNET_SERVICE: 'vpn.fixture.invalid', MIADI_TAILNET_LOGINS: 'person@fixture.invalid', MIADI_API_TOKEN_WRITER: 'fixture-writer', MIADI_API_TOKEN_READER: 'fixture-reader'};
  const tokens = load('lib/api-tokens.ts', {}, env);
  const { requireMiadiAuth } = load('lib/api-gate.ts', {'@/lib/api-tokens': tokens}, env);
  for (const headers of [{host: 'localhost'}, {host: 'vpn.fixture.invalid', 'x-forwarded-for': '100.100.1.1', 'tailscale-user-login': 'person@fixture.invalid'}]) {
    const read = new Request('https://fixture.invalid', {headers});
    assert.equal(requireMiadiAuth(read), null);
    assert.equal(requireMiadiAuth(read, {write: true}).status, 401);
    const writer = new Request('https://fixture.invalid', {headers: {...headers, authorization: 'Bearer fixture-writer'}});
    assert.equal(requireMiadiAuth(writer, {write: true}), null);
    const reader = new Request('https://fixture.invalid', {headers: {...headers, authorization: 'Bearer fixture-reader'}});
    assert.equal(requireMiadiAuth(reader, {write: true}).status, 401);
  }
});
test('public browser token does not resolve to a community identity', async () => {
  const env = {NEXT_PUBLIC_MIADI_API_TOKEN_READER: 'fixture-public', MIADI_API_TOKEN_READER: 'fixture-private', MIADI_API_TOKEN_WRITER: 'fixture-writer'};
  const tokens = load('lib/api-tokens.ts', {}, env);
  const identity = load('lib/identity.ts', {
    '@/lib/api-tokens': tokens, '@/lib/api-gate': {}, '@/lib/wheel': noEffects,
    '@medicine-wheel/community-identity': {}, '@medicine-wheel/client': {},
  }, env);
  assert.equal(await identity.identityFromToken('fixture-public'), null);
  assert.equal((await identity.identityFromToken('fixture-private')).system, 'reader');
  assert.equal((await identity.identityFromToken('fixture-writer')).system, 'writer');
});
test('chart reads/writes refuse traversal and symlinks, and allow regular charts', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'miadi-chart-security-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const workspace = path.join(dir, 'workspace'); fs.mkdirSync(path.join(workspace, '.coaia'), {recursive: true});
  const outside = path.join(dir, 'outside.jsonl'); fs.writeFileSync(outside, 'unchanged');
  const charts = load('lib/stc/chart-files.ts');
  fs.symlinkSync(outside, path.join(workspace, '.coaia', 'link.jsonl'));
  for (const filename of ['../../outside.jsonl', '/outside.jsonl', 'link.jsonl', 'secret.txt', '..\\outside.jsonl']) {
    assert.equal(charts.chartFilePath(workspace, filename), null);
  }
  const route = load('app/api/stc/jsonl/route.ts', {
    '@/lib/api-access': {requireApiAccess: async () => null}, '@/lib/tracer': {trace() {}}, '@/lib/stc/chart-files': charts,
    '@/lib/stc/workspace-resolver': {resolveWorkspace: () => ({exists: true, workspace: {localPath: workspace}})},
    '@/lib/stc/chart-manager': {isAutoCommitEnabled: () => false},
  });
  const body = file => ({repository: 'fixture/repo', file, content: '{"type":"fixture"}'});
  assert.equal((await route.PUT(req('PUT', body('../../outside.jsonl')))).status, 400);
  assert.equal((await route.PUT(req('PUT', body('link.jsonl')))).status, 400);
  assert.equal(fs.readFileSync(outside, 'utf8'), 'unchanged');
  assert.equal((await route.PUT(req('PUT', body('chart.jsonl')))).status, 200);
  const read = new Request('https://fixture.invalid/chart?repository=fixture/repo&file=chart.jsonl');
  assert.equal((await route.GET(read)).status, 200);
});
test('ceremony access includes members/facilitators/admins and excludes unrelated people', async () => {
  const access = load('lib/ceremony-access.ts', {
    '@medicine-wheel/community-identity': {circleFromNode: n => n, membersOf: (_id, edges) => edges},
    '@/lib/wheel': {wheel: () => ({nodes: {get: async () => ({facilitator_id: 'facilitator'})}, edges: {list: async () => ({items: [{person_id: 'member'}]})}})},
  });
  const ceremony = {participants: ['participant'], circle_id: 'circle'};
  const identity = id => ({person: {id, role: 'participant'}});
  for (const id of ['participant', 'member', 'facilitator']) assert.equal(await access.canReadCeremony(identity(id), ceremony), true);
  assert.equal(await access.canReadCeremony(identity('outsider'), ceremony), false);
  assert.equal(await access.canReadCeremony({person: {id: 'admin', role: 'admin'}}, ceremony), true);
});
test('ceremony detail denies before fetching diary or turns', async () => {
  const route = load('app/api/ceremony/[id]/route.ts', {
    '@/lib/identity': {requireIdentity: async () => ({identity: {person: {id: 'outsider'}}}), wheelFailure: error => {throw error;}},
    '@/lib/ceremony-access': {canReadCeremony: async () => false},
    '@/lib/wheel': {wheel: () => ({ceremonies: {get: async () => ({id: 'fixture'})}, beats: noEffects, diary: noEffects})},
    '@medicine-wheel/client': {}, '@medicine-wheel/community-identity': {},
  });
  assert.equal((await route.GET(req(), {params: Promise.resolve({id: 'fixture'})})).status, 403);
});
test('MCP rejects missing/wrong tokens and foreign Origin; valid client is admitted', () => {
  const {httpSecurity} = load('mcp_server/src/http-security.ts');
  assert.throws(() => httpSecurity({}), /MCP_AUTH_TOKEN/);
  const token = 'fixture-' + 'a'.repeat(32);
  const security = httpSecurity({MCP_AUTH_TOKEN: token, MCP_ALLOWED_ORIGINS: 'https://trusted.invalid'});
  assert.equal(security.host, '127.0.0.1');
  function attempt(headers, method = 'POST') {
    let status = 200, calls = 0;
    const res = {setHeader() {},status(code) {status = code;return this;},json() {}};
    security.authenticate({headers,method},res,()=>calls++);
    return {status, calls};
  }
  assert.deepEqual(attempt({}), {status: 401, calls: 0});
  assert.deepEqual(attempt({authorization: 'Bearer wrong'}), {status: 401, calls: 0});
  assert.deepEqual(attempt({authorization: 'Bearer ' + token, origin: 'https://foreign.invalid'}), {status: 403, calls: 0});
  assert.deepEqual(attempt({authorization: 'Bearer ' + token}), {status: 200, calls: 1});
  assert.deepEqual(attempt({origin: 'https://trusted.invalid'}, 'OPTIONS'), {status: 200, calls: 1});
});
test('terminal handshakes fail closed, including foreign browser origins', () => {
  const {terminalAuth} = require('../scripts/lib/terminal-auth.cjs');
  assert.throws(() => terminalAuth({}), /token/);
  const token = 'fixture-' + 'b'.repeat(32);
  const authorized = terminalAuth({TERMINAL_AUTH_TOKEN: token, TERMINAL_ALLOWED_ORIGINS: 'https://trusted.invalid'});
  assert.equal(authorized({headers: {}}), false);
  assert.equal(authorized({headers: {authorization: 'Bearer ' + token, origin: 'https://foreign.invalid'}}), false);
  assert.equal(authorized({headers: {authorization: 'Bearer ' + token, origin: 'https://trusted.invalid'}}), true);
});
test('direct artifact responses enforce opaque-origin sandbox policy', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'miadi-artifact-security-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const file = path.join(dir, 'index.html'); fs.writeFileSync(file, '<p>fixture</p>');
  const loader = load('app/v/file-loader.ts', {}, {MIADI_VIEW_ROOTS: dir});
  const types = load('app/v/asset-types.ts');
  const route = load('app/v/asset/[...path]/route.ts', {'../../file-loader': loader, '../../asset-types': types, '../../rewrite-file-links': {rewriteFileLinksInHtml: html => html}});
  const response = await route.GET(req(), {params: Promise.resolve({path: file.split('/').filter(Boolean)})});
  assert.equal(response.status, 200);
  const csp = response.headers.get('content-security-policy');
  assert.match(csp, /sandbox/); assert.doesNotMatch(csp, /allow-same-origin/);
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'app/v/viewer.tsx'), 'utf8'), /allow-same-origin/);
});
