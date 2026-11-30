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
const sessionPolicy = load('lib/identity-session-request.ts');
function sessionRoute(name, identity) {
  return load(`app/api/identity/${name}/route.ts`, {
    '@/lib/identity-session-request': sessionPolicy,
    '@/lib/identity': identity,
    '@medicine-wheel/community-identity': noEffects,
    '@/lib/account-proposals': noEffects,
    '@/lib/invitation-seats': noEffects,
    '@/lib/wheel': noEffects,
  });
}

for (const [name, method] of [['login', 'POST'], ['register', 'POST'], ['login', 'DELETE']]) {
  test(`${method} identity/${name} checks the session request before processing it`, async () => {
    const handler = sessionRoute(name, noEffects)[method];
    const cases = ['same-site', 'cross-site'].map(site => [
      { 'sec-fetch-site': site, 'content-type': 'application/json' }, 403,
    ]);
    if (method === 'POST') {
      cases.push([{}, 415], [{ 'content-type': 'text/plain' }, 415]);
    }
    for (const [headers, status] of cases) {
      const request = new Request('https://fixture.invalid/', { method, headers });
      request.json = () => { throw new Error('Denied body was parsed'); };
      const response = await handler(request);
      assert.equal(response.status, status);
      assert.equal(response.headers.has('set-cookie'), false);
    }
  });
}

test('session routes preserve portal JSON, JSON API clients and bodyless sign-out', async () => {
  const identity = {
    identityOf: async () => ({ person: { id: 'fixture-person' } }),
    audit: async () => {},
    withIdentityCookie: res => res,
    withoutIdentityCookie: res => res,
    communityConfig: () => ({ get: async () => ({ registration: 'closed' }) }),
  };
  const login = sessionRoute('login', identity);
  for (const extra of [{ 'sec-fetch-site': 'same-origin' }, {}]) {
    const request = new Request('https://fixture.invalid/', {
      method: 'POST', headers: { 'content-type': 'Application/JSON; charset=utf-8', ...extra },
      body: JSON.stringify({ token: 'fixture-token' }),
    });
    assert.equal((await login.POST(request)).status, 200);
  }
  const registered = await sessionRoute('register', identity).POST(req('POST', { name: 'Fixture' }));
  assert.equal((await registered.json()).error, 'Registration is closed');
  assert.equal((await login.DELETE(req('DELETE'))).status, 200);
});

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
    // #712: the browser token is no longer special, only unknown: a person lookup that finds no one.
    '@medicine-wheel/community-identity': {JsonlCredentialStore: class { async verify() { return null; } }}, '@medicine-wheel/client': {},
    '@/lib/community/permissions': {personGrantsOf: () => []},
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
  const admitted = {KEY_SEGMENT: '_k', verifyViewAssetKey: () => false, viewerAccessDenied: async () => null};
  const route = load('app/v/asset/[...path]/route.ts', {'../../file-loader': loader, '../../asset-types': types, '../../rewrite-file-links': {rewriteFileLinksInHtml: html => html}, '../../viewer-access': admitted});
  const response = await route.GET(req(), {params: Promise.resolve({path: file.split('/').filter(Boolean)})});
  assert.equal(response.status, 200);
  const csp = response.headers.get('content-security-policy');
  assert.match(csp, /sandbox/); assert.doesNotMatch(csp, /allow-same-origin/);
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'app/v/viewer.tsx'), 'utf8'), /allow-same-origin/);
});

// #662: the routes found open on the public front on 2026-09-23. Each denied
// request must stop at the gate: no body parsed, no backend called, and the
// write tier asked for exactly where the handler changes something.
function inertImports(file) {
  const state = {loaded: false};
  const touch = () => { if (state.loaded) throw new Error('Denied request reached a backend'); return inert; };
  const inert = new Proxy(function () {}, {
    get: (_t, key) => (key === 'then' || typeof key === 'symbol' ? undefined : inert),
    apply: touch, construct: touch,
  });
  const builtins = new Set(['next/server', 'fs', 'path', 'node:fs', 'node:fs/promises', 'node:path', 'node:crypto']);
  const stubs = {};
  for (const [, name] of fs.readFileSync(path.join(root, file), 'utf8').matchAll(/from\s+['"]([^'"]+)['"]/g)) {
    if (!builtins.has(name)) stubs[name] = inert;
  }
  return {stubs, state};
}
const W = true, R = false;
for (const [file, method, write] of [
  ['app/api/articles/route.ts', 'GET', R], ['app/api/articles/route.ts', 'POST', W], ['app/api/articles/route.ts', 'PUT', W],
  ['app/api/articles/commit/route.ts', 'GET', R], ['app/api/articles/commit/route.ts', 'POST', W],
  ['app/api/ava/chat/route.ts', 'POST', W],
  ['app/api/ava/consultations/route.ts', 'GET', R], ['app/api/ava/consultations/route.ts', 'POST', W],
  ['app/api/capabilities/resolve/route.ts', 'POST', R], ['app/api/cues/detect/route.ts', 'POST', R],
  ['app/api/database-intelligence/health/route.ts', 'GET', R],
  ['app/api/database-intelligence/three-ways-summary/route.ts', 'GET', R],
  ['app/api/labels/applications/[owner]/[repo]/route.ts', 'GET', R],
  ['app/api/labels/cross-repo/[label]/route.ts', 'GET', R],
  ['app/api/labels/registry/[owner]/[repo]/route.ts', 'GET', R],
  ['app/api/labels/renames/[owner]/[repo]/route.ts', 'GET', R],
  ['app/api/labels/usage/[owner]/[repo]/route.ts', 'GET', R],
  ['app/api/live-story-monitor/archive/route.ts', 'GET', R], ['app/api/live-story-monitor/archive/route.ts', 'POST', W],
  ['app/api/live-story-monitor/scene/route.ts', 'POST', W], ['app/api/live-story-monitor/stream/route.ts', 'GET', R],
  ['app/api/memory/spiral/route.ts', 'GET', R], ['app/api/memory/spiral/route.ts', 'POST', W], ['app/api/memory/spiral/route.ts', 'DELETE', W],
  ['app/api/pde/consume/route.ts', 'GET', R], ['app/api/pde/consume/route.ts', 'POST', W],
  ['app/api/pr/[owner]/[repo]/[number]/cycle-complete/route.ts', 'POST', W],
  ['app/api/pr/[owner]/[repo]/[number]/feedback/route.ts', 'POST', W],
  ['app/api/pr/[owner]/[repo]/[number]/item-complete/route.ts', 'POST', W],
  ['app/api/pr/[owner]/[repo]/[number]/next-item/route.ts', 'GET', R],
  ['app/api/session/end/route.ts', 'DELETE', W], ['app/api/session/restore/route.ts', 'POST', W],
  ['app/api/session/switch-mode/route.ts', 'PUT', W], ['app/api/session/switch-persona/route.ts', 'PUT', W],
  ['app/api/session/voice/route.ts', 'POST', W], ['app/api/session/walking/route.ts', 'POST', W],
  ['app/api/storytelling/route.ts', 'GET', R], ['app/api/storytelling/route.ts', 'POST', W],
]) {
  test(`${method} ${file} is gated at the ${write ? 'write' : 'read'} tier before any effect`, async () => {
    const {stubs, state} = inertImports(file);
    const asked = [];
    stubs['@/lib/api-access'] = {requireApiAccess: async (_request, options = {}) => {
      asked.push(options.write === true);
      return Response.json({error: 'Unauthorized'}, {status: 401});
    }};
    const route = load(file, stubs, {}, {setInterval, clearInterval, setTimeout, clearTimeout});
    state.loaded = true;
    const request = req(method);
    request.json = () => { throw new Error('Denied body was parsed'); };
    const params = {params: Promise.resolve({owner: 'o', repo: 'r', number: '1', label: 'l'})};
    assert.equal((await route[method](request, params)).status, 401);
    assert.deepEqual(asked, [write]);
  });
}

// #662: the route policy matrix. A route file either calls one of the gates or
// is named here with the reason it is public. A new ungated route fails this
// test until someone decides which it is.
const GATE = /requireApiAccess|requireMiadiAuth|requireIdentity|requireReader|identityOf\(|isWriterToken|isReaderToken|validateApiToken|isWriterRequest|isReaderRequest|apiTierOf|tierOfToken|personAccess|validateGitHubWebhook|isAuthorizedWriter|annotateAccess|mayWrite|validateNotionSignature|smsIntakeDenied|viewerAccessDenied/;
const PUBLIC_ROUTES = {
  'app/api/health/route.ts': 'liveness probe',
  'app/api/identity/register/route.ts': 'registration by invitation code; community config opens or closes it',
  'app/api/chronicle/episodes/[ref]/route.ts': 'public five-stage closing proof (#621)',
  'app/api/chronicle/episodes/[ref]/files/route.ts': 'names and kinds of a vessel, never content',
  'app/api/chronicle/resolve/route.ts': 'public chronicle URI resolution',
  'app/chronicle/[episode]/audio/[file]/route.ts': 'published chronicle audio',
  'app/chronicle/[episode]/book/[story]/route.ts': 'published chronicle book',
  'app/chronicle/books/[story]/route.ts': 'published chronicle book',
  'app/api/voice/agents/route.ts': 'persona names and glyphs, no ledger content (#712)',
  'app/api/ncp/terminology/route.ts': 'static NCP vocabulary',
  'app/api/github-narrative/narrative-templates/route.ts': 'static templates',
  'app/api/spiral-agents/agents/capabilities/route.ts': 'static capability list',
};
test('every route is gated or named as a public exception', () => {
  const routes = [];
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/^route\.(ts|js)$/.test(entry.name)) routes.push(path.relative(root, full));
    }
  };
  walk(path.join(root, 'app'));
  const ungated = routes.filter(file => !GATE.test(fs.readFileSync(path.join(root, file), 'utf8')) && !PUBLIC_ROUTES[file]);
  assert.deepEqual(ungated, []);
  for (const file of Object.keys(PUBLIC_ROUTES)) assert.ok(routes.includes(file), `stale public exception: ${file}`);
});

// #712: what a visitor of the public front could reach on 2026-10-01.
test('a browser-shipped token is no reader, even if the variable is set again', () => {
  const tokens = load('lib/api-tokens.ts', {}, {NEXT_PUBLIC_MIADI_API_TOKEN_READER: 'fixture-public', MIADI_API_TOKEN_READER: 'fixture-private', MIADI_API_TOKEN_WRITER: 'fixture-writer'});
  assert.equal(tokens.isReaderToken('fixture-public'), false);
  assert.equal(tokens.isReaderToken('fixture-private'), true);
  assert.equal(tokens.isReaderToken('fixture-writer'), true);
  assert.equal(tokens.isWriterToken('fixture-private'), false);
});
test('the SMS intake admits the provider only, and fails closed', () => {
  const smsReq = (url, headers = {}) => new Request(url, {method: 'POST', headers});
  const closed = load('lib/sms-intake.ts', {}, {});
  assert.equal(closed.smsIntakeDenied(smsReq('https://fixture.invalid/api/workflow/smswebhook')).status, 403);
  const secret = 's'.repeat(43);
  const open = load('lib/sms-intake.ts', {}, {MIADI_SMS_WEBHOOK_SECRET: secret, MIADI_SMS_SOURCE_IPS: '203.0.113.7'});
  assert.equal(open.smsIntakeDenied(smsReq('https://fixture.invalid/x?secret=' + secret)), null);
  assert.equal(open.smsIntakeDenied(smsReq('https://fixture.invalid/x?secret=wrong')).status, 403);
  assert.equal(open.smsIntakeDenied(smsReq('https://fixture.invalid/x', {'x-forwarded-for': '203.0.113.7'})), null);
  // A client cannot claim the provider's address ahead of the proxy's own hop.
  assert.equal(open.smsIntakeDenied(smsReq('https://fixture.invalid/x', {'x-forwarded-for': '203.0.113.7, 198.51.100.9'})).status, 403);
  assert.equal(open.smsIntakeDenied(smsReq('https://fixture.invalid/x', {'cf-connecting-ip': '198.51.100.9', 'x-forwarded-for': '203.0.113.7'})).status, 403);
  assert.equal(open.urlWithoutSecret(smsReq('https://fixture.invalid/x?secret=' + secret + '&from=1')), 'https://fixture.invalid/x?from=1');
});
test('the viewer refuses a visitor and serves a framed page under its key', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'miadi-viewer-key-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const file = path.join(dir, 'style.css'); fs.writeFileSync(file, 'p{}');
  // The fixture root stands in for a public episode room for one file only.
  const publicFile = path.join(dir, 'public.png'); fs.writeFileSync(publicFile, 'png');
  const access = load('app/v/viewer-access.ts', {
    '@/lib/api-access': refusal, '@/lib/identity': {identityOf: async () => null, may: async () => false},
    '@/lib/api-tokens': {writerToken: () => 'fixture-writer'},
    '@/lib/chronicle-audience': {isPublicChronicleFile: file => file === publicFile},
  });
  const key = access.mintViewAssetKey(dir);
  assert.equal(access.verifyViewAssetKey(key, file), true);
  assert.equal(access.verifyViewAssetKey(key, path.join(dir, 'deeper', 'a.css')), true);
  assert.equal(access.verifyViewAssetKey(key, path.join(path.dirname(dir), 'other', 'a.css')), false, 'a key opens its own directory only');
  assert.equal(access.verifyViewAssetKey(key.replace(/.$/, c => (c === 'A' ? 'B' : 'A')), file), false);
  assert.equal(access.verifyViewAssetKey(access.mintViewAssetKey(dir, Date.now() - 7 * 3600 * 1000), file), false);
  const loader = load('app/v/file-loader.ts', {}, {MIADI_VIEW_ROOTS: dir});
  const types = load('app/v/asset-types.ts');
  const route = load('app/v/asset/[...path]/route.ts', {'../../file-loader': loader, '../../asset-types': types, '../../rewrite-file-links': {rewriteFileLinksInHtml: html => html}, '../../viewer-access': access});
  const segments = file.split('/').filter(Boolean);
  assert.equal((await route.GET(req(), {params: Promise.resolve({path: segments})})).status, 401);
  assert.equal((await route.GET(req(), {params: Promise.resolve({path: ['_k', key, ...segments]})})).status, 200);
  assert.equal((await route.GET(req(), {params: Promise.resolve({path: ['_k', '1.forged', ...segments]})})).status, 403);
  // A file a public episode room shows is served to a visitor, with no key (a page post's image).
  assert.equal((await route.GET(req(), {params: Promise.resolve({path: publicFile.split('/').filter(Boolean)})})).status, 200);
});
test('the episode reader keeps ceremony notes and captures out of the room', () => {
  const {isOutsideTheRoom} = load('lib/chronicle-room.ts');
  for (const inside of ['ceremonies/x/notes.md', 'captures/1/a.m4a', './ceremonies/n.md']) assert.equal(isOutsideTheRoom(inside), true, inside);
  for (const room of ['episode.yaml', 'script.md', 'audio/ceremonies.mp3']) assert.equal(isOutsideTheRoom(room), false, room);
  assert.match(fs.readFileSync(path.join(root, 'app/api/chronicle/episodes/[ref]/files/[...path]/route.ts'), 'utf8'), /isOutsideTheRoom\(inside\) && !\(await mayWrite\(request\)\)/);
});
test('a visitor cannot open a community episode under another spelling of its folder', () => {
  const folder = '2026-10-01-episode-999-ava-gesture-ceremony';
  const vessel = {
    // The vessel's own pattern: its slug takes anything, `/.` included.
    parseEpisodeFolder: name => { const m = /^(\d{4}-\d{2}-\d{2})-episode-(\d+)-(.+)$/i.exec(name); return m ? {number: Number(m[2])} : null; },
    readEpisodeAudience: name => (name === folder ? 'community' : 'public'),
    listEpisodes: () => [],
  };
  const audience = load('lib/chronicle-audience.ts', {
    react: {cache: fn => fn}, '@miadi/episode-vessel': vessel, '@/lib/chronicle-room': {isOutsideTheRoom: () => false},
    '@/app/chronicle/lib/getManifest': {chronicleRoot: () => '/fixture', getManifest: async () => ({episodes: []})},
    '@/lib/identity': {identityOf: async () => null}, '@/lib/session': {currentIdentity: async () => null},
  });
  assert.equal(audience.hiddenFrom(false, folder), true);
  for (const spelling of [`${folder}/.`, `./${folder}`, `${folder}/`, '999']) assert.equal(audience.hiddenFrom(false, spelling), true, spelling);
  assert.equal(audience.hiddenFrom(false, '2026-06-08-episode-040-portal-knowledge-branch-map'), false);
  assert.equal(audience.hiddenFrom(true, `${folder}/.`), false, 'a signed-in reader sees community episodes');
});
