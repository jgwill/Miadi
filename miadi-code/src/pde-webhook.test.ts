/**
 * PDE Webhook Tests
 *
 * The receiver at app/api/pde/webhook ran live with no producer for months
 * because the sender depended on one loose env var nobody set. These pin the
 * rename and the derived default that closes that gap.
 */

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { createServer, type Server } from 'http';
import {
  getPdeWebhookUrl,
  getPdeWebhookToken,
  usesDeprecatedWebhookEnv,
  usesDeprecatedWebhookTokenEnv,
  resolveWebhookToken,
  sendToMiadi,
  PDE_WEBHOOK_PATH,
  PDE_WEBHOOK_TOKEN_ENV,
} from './pde-webhook.js';

const TOUCHED = [
  'MIADI_PDE_WEBHOOK', 'PDE_MIADI_WEBHOOK',
  'PDE_WEBHOOK_TOKEN', 'MIADI_PDE_WEBHOOK_TOKEN', 'MIADI_API_TOKEN_WRITER',
  'MIADI_API_TOKEN_READER', 'NEXT_PUBLIC_MIADI_API_TOKEN_READER',
  'MIADI_API_URL', 'MIADI_BACKEND_URL', 'PDE_ROOT_KEY',
];
let saved: Record<string, string | undefined> = {};

beforeEach(() => {
  saved = {};
  for (const k of TOUCHED) {
    saved[k] = process.env[k];
    delete process.env[k];
  }
});

afterEach(() => {
  for (const k of TOUCHED) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k]!;
  }
});

function startStub(handler: (body: string, auth?: string) => { status: number; body: string }): Promise<{
  url: string; server: Server; bodies: string[]; auths: (string | undefined)[];
}> {
  const bodies: string[] = [];
  const auths: (string | undefined)[] = [];
  const server = createServer((req, res) => {
    let raw = '';
    req.on('data', c => { raw += c; });
    req.on('end', () => {
      bodies.push(raw);
      auths.push(req.headers.authorization);
      const { status, body } = handler(raw, req.headers.authorization);
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(body);
    });
  });
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      const port = (server.address() as { port: number }).port;
      resolve({ url: `http://127.0.0.1:${port}`, server, bodies, auths });
    });
  });
}

describe('getPdeWebhookUrl', () => {
  // The whole defect: unset meant "send nowhere" rather than "send to the
  // backend we already know the address of".
  test('derives from the backend when unset', () => {
    assert.strictEqual(getPdeWebhookUrl(), `http://localhost:3335${PDE_WEBHOOK_PATH}`);
  });

  test('follows the backend URL when that moves', () => {
    process.env.MIADI_API_URL = 'http://elsewhere:9999';
    assert.strictEqual(getPdeWebhookUrl(), `http://elsewhere:9999${PDE_WEBHOOK_PATH}`);
  });

  test('does not double the slash on a backend URL with a trailing one', () => {
    process.env.MIADI_API_URL = 'http://elsewhere:9999/';
    assert.strictEqual(getPdeWebhookUrl(), `http://elsewhere:9999${PDE_WEBHOOK_PATH}`);
  });

  test('MIADI_PDE_WEBHOOK is the name that wins', () => {
    process.env.PDE_MIADI_WEBHOOK = 'http://old:3335/api/pde/webhook';
    process.env.MIADI_PDE_WEBHOOK = 'http://new:3335/api/pde/webhook';
    assert.strictEqual(getPdeWebhookUrl(), 'http://new:3335/api/pde/webhook');
  });

  test('the old spelling still works so existing shells keep sending', () => {
    process.env.PDE_MIADI_WEBHOOK = 'http://old:3335/api/pde/webhook';
    assert.strictEqual(getPdeWebhookUrl(), 'http://old:3335/api/pde/webhook');
    assert.strictEqual(usesDeprecatedWebhookEnv(), true);
  });

  test('the new spelling is not reported as deprecated', () => {
    process.env.MIADI_PDE_WEBHOOK = 'http://new:3335/api/pde/webhook';
    assert.strictEqual(usesDeprecatedWebhookEnv(), false);
  });
});

describe('getPdeWebhookToken', () => {
  test('is undefined when no credential is present', () => {
    assert.strictEqual(getPdeWebhookToken(), undefined);
  });

  // THE 401 DEFECT. The receiver validates against exactly three variables and
  // fails closed on anything else, so a bespoke name winning first could only
  // ever fail. Live proof before the fix: PDE_WEBHOOK_TOKEN held 36 characters
  // while both tiered tokens held 43, and every default send returned 401.
  test('a tiered token beats a bespoke one, so a default send authenticates', () => {
    process.env.PDE_WEBHOOK_TOKEN = 'bespoke-value-the-receiver-rejects';
    process.env.MIADI_PDE_WEBHOOK_TOKEN = 'also-bespoke';
    process.env.MIADI_API_TOKEN_WRITER = 'writer';
    assert.strictEqual(getPdeWebhookToken(), 'writer');
    assert.strictEqual(resolveWebhookToken().tier, 'writer');
  });

  test('writer outranks reader', () => {
    process.env.MIADI_API_TOKEN_READER = 'reader';
    assert.strictEqual(resolveWebhookToken().tier, 'reader');
    process.env.MIADI_API_TOKEN_WRITER = 'writer';
    assert.strictEqual(resolveWebhookToken().tier, 'writer');
  });

  test('the bespoke override is a last resort, not a first choice', () => {
    process.env.MIADI_PDE_WEBHOOK_TOKEN = 'only-thing-configured';
    const resolved = resolveWebhookToken();
    assert.strictEqual(resolved.token, 'only-thing-configured');
    assert.strictEqual(resolved.tier, 'custom');
    assert.strictEqual(resolved.deprecated, false);
  });

  test('the pre-rename spelling still works and is reported deprecated', () => {
    process.env.PDE_WEBHOOK_TOKEN = 'old-name-value';
    const resolved = resolveWebhookToken();
    assert.strictEqual(resolved.token, 'old-name-value');
    assert.strictEqual(resolved.source, 'PDE_WEBHOOK_TOKEN');
    assert.strictEqual(usesDeprecatedWebhookTokenEnv(), true);
  });

  test('the renamed spelling wins over the old one and is not deprecated', () => {
    process.env.PDE_WEBHOOK_TOKEN = 'old';
    process.env.MIADI_PDE_WEBHOOK_TOKEN = 'new';
    assert.strictEqual(getPdeWebhookToken(), 'new');
    assert.strictEqual(usesDeprecatedWebhookTokenEnv(), false);
  });

  test('reports tier none and no source when nothing is configured', () => {
    const resolved = resolveWebhookToken();
    assert.strictEqual(resolved.tier, 'none');
    assert.strictEqual(resolved.source, undefined);
  });

  // The doctor prints this order's head as the fix-it hint.
  test('the first name offered to an operator is a tiered one', () => {
    assert.strictEqual(PDE_WEBHOOK_TOKEN_ENV[0], 'MIADI_API_TOKEN_WRITER');
    assert.strictEqual(PDE_WEBHOOK_TOKEN_ENV.at(-1), 'PDE_WEBHOOK_TOKEN');
  });
});

describe('sendToMiadi', () => {
  test('posts the decomposition with the root key and workdir', async () => {
    const stub = await startStub(() => ({ status: 200, body: '{"ok":true}' }));
    try {
      const result = await sendToMiadi({ id: 'abc' }, '/some/workdir', { url: stub.url });
      assert.strictEqual(result.ok, true);
      const payload = JSON.parse(stub.bodies[0]);
      assert.deepStrictEqual(payload.decomposition, { id: 'abc' });
      assert.strictEqual(payload.workdir, '/some/workdir');
      assert.strictEqual(payload.rootKey, 'pde:decompositions');
      assert.ok(payload.sentAt);
    } finally {
      stub.server.close();
    }
  });

  test('honours PDE_ROOT_KEY', async () => {
    const stub = await startStub(() => ({ status: 200, body: '{}' }));
    try {
      process.env.PDE_ROOT_KEY = 'pde:custom';
      await sendToMiadi({ id: 'abc' }, '/w', { url: stub.url });
      assert.strictEqual(JSON.parse(stub.bodies[0]).rootKey, 'pde:custom');
    } finally {
      stub.server.close();
    }
  });

  test('sends a bearer token when one resolves', async () => {
    const stub = await startStub(() => ({ status: 200, body: '{}' }));
    try {
      process.env.MIADI_API_TOKEN_WRITER = 'tok-123';
      await sendToMiadi({ id: 'abc' }, '/w', { url: stub.url });
      assert.strictEqual(stub.auths[0], 'Bearer tok-123');
    } finally {
      stub.server.close();
    }
  });

  test('omits the header entirely when no token resolves', async () => {
    const stub = await startStub(() => ({ status: 200, body: '{}' }));
    try {
      await sendToMiadi({ id: 'abc' }, '/w', { url: stub.url });
      assert.strictEqual(stub.auths[0], undefined);
    } finally {
      stub.server.close();
    }
  });

  // A decomposition that reached disk must not be lost because the platform
  // was down, so failures resolve rather than throw.
  test('a 401 resolves as a failed result, not a rejection', async () => {
    const stub = await startStub(() => ({ status: 401, body: '{"error":"unauthorized"}' }));
    try {
      const result = await sendToMiadi({ id: 'abc' }, '/w', { url: stub.url });
      assert.strictEqual(result.ok, false);
      assert.strictEqual(result.status, 401);
      assert.match(result.error!, /HTTP 401/);
    } finally {
      stub.server.close();
    }
  });

  test('an unreachable receiver resolves as a failed result', async () => {
    const result = await sendToMiadi({ id: 'abc' }, '/w', {
      url: 'http://127.0.0.1:1/api/pde/webhook',
      timeoutMs: 500,
    });
    assert.strictEqual(result.ok, false);
    assert.ok(result.error);
  });
});
