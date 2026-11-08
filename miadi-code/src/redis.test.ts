/**
 * Platform Redis Tests
 *
 * Exercised against a local stub speaking the Upstash REST protocol — never
 * the shared production instance.
 */

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { createServer, type Server } from 'http';
import {
  MiadiRedis,
  resolveRedisRest,
  isRedisConfigured,
  RedisUnavailableError,
  sessionKey,
  SESSION_KEY_PREFIX,
  REDIS_REST_URL_ENV,
  REDIS_REST_TOKEN_ENV,
} from './redis.js';

const TOUCHED = [...REDIS_REST_URL_ENV, ...REDIS_REST_TOKEN_ENV];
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

/** A stub Upstash endpoint: records commands, replies with a scripted result. */
function startStub(handler: (cmd: string[]) => { status?: number; body: unknown }): Promise<{
  url: string; server: Server; commands: string[][]; auth: (string | undefined)[];
}> {
  const commands: string[][] = [];
  const auth: (string | undefined)[] = [];
  const server = createServer((req, res) => {
    let raw = '';
    req.on('data', c => { raw += c; });
    req.on('end', () => {
      auth.push(req.headers.authorization);
      let cmd: string[] = [];
      try { cmd = JSON.parse(raw); } catch { /* malformed body is its own test */ }
      commands.push(cmd);
      const { status = 200, body } = handler(cmd);
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    });
  });
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      const port = (server.address() as { port: number }).port;
      resolve({ url: `http://127.0.0.1:${port}`, server, commands, auth });
    });
  });
}

describe('resolveRedisRest', () => {
  test('returns undefined halves when nothing is set', () => {
    const cfg = resolveRedisRest();
    assert.strictEqual(cfg.url, undefined);
    assert.strictEqual(cfg.token, undefined);
  });

  // The platform's own code reads KV_REST_API_* first; miadi-code must agree
  // or the two would reach different instances on a host defining both.
  test('prefers KV_REST_API_* over UPSTASH_REDIS_REST_*', () => {
    process.env.KV_REST_API_URL = 'https://kv.example';
    process.env.UPSTASH_REDIS_REST_URL = 'https://upstash.example';
    assert.strictEqual(resolveRedisRest().url, 'https://kv.example');
  });

  test('falls back to UPSTASH_REDIS_REST_*', () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://upstash.example';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'tok';
    const cfg = resolveRedisRest();
    assert.strictEqual(cfg.url, 'https://upstash.example');
    assert.strictEqual(cfg.token, 'tok');
  });

  test('explicit overrides win over env', () => {
    process.env.KV_REST_API_URL = 'https://env.example';
    assert.strictEqual(resolveRedisRest({ url: 'https://explicit.example' }).url, 'https://explicit.example');
  });

  test('never invents a localhost default', () => {
    // The old config advertised redis://localhost:6379, a store it had never
    // connected to; an unset Redis must read as unset.
    assert.strictEqual(resolveRedisRest().url, undefined);
  });
});

describe('isRedisConfigured', () => {
  test('needs both halves', () => {
    assert.strictEqual(isRedisConfigured({ url: 'https://x', token: undefined }), false);
    assert.strictEqual(isRedisConfigured({ url: undefined, token: 'tok' }), false);
    assert.strictEqual(isRedisConfigured({ url: 'https://x', token: 'tok' }), true);
  });
});

describe('MiadiRedis', () => {
  test('reports unconfigured without credentials', async () => {
    const redis = new MiadiRedis({});
    assert.strictEqual(redis.configured, false);
    await assert.rejects(() => redis.command(['PING']), RedisUnavailableError);
  });

  test('ping resolves false rather than throwing when unconfigured', async () => {
    assert.strictEqual(await new MiadiRedis({}).ping(), false);
  });

  test('sends a bearer token and a JSON command array', async () => {
    const stub = await startStub(() => ({ body: { result: 'PONG' } }));
    try {
      const redis = new MiadiRedis({ url: stub.url, token: 'secret-token' });
      assert.strictEqual(await redis.ping(), true);
      assert.deepStrictEqual(stub.commands[0], ['PING']);
      assert.strictEqual(stub.auth[0], 'Bearer secret-token');
    } finally {
      stub.server.close();
    }
  });

  test('get returns the result field', async () => {
    const stub = await startStub(() => ({ body: { result: 'stored-value' } }));
    try {
      const redis = new MiadiRedis({ url: stub.url, token: 't' });
      assert.strictEqual(await redis.get('k'), 'stored-value');
      assert.deepStrictEqual(stub.commands[0], ['GET', 'k']);
    } finally {
      stub.server.close();
    }
  });

  test('set appends EX only when a TTL is given', async () => {
    const stub = await startStub(() => ({ body: { result: 'OK' } }));
    try {
      const redis = new MiadiRedis({ url: stub.url, token: 't' });
      await redis.set('k', 'v');
      await redis.set('k', 'v', 60);
      assert.deepStrictEqual(stub.commands[0], ['SET', 'k', 'v']);
      assert.deepStrictEqual(stub.commands[1], ['SET', 'k', 'v', 'EX', '60']);
    } finally {
      stub.server.close();
    }
  });

  test('a zero TTL is not sent as EX 0, which would delete the key', async () => {
    const stub = await startStub(() => ({ body: { result: 'OK' } }));
    try {
      await new MiadiRedis({ url: stub.url, token: 't' }).set('k', 'v', 0);
      assert.deepStrictEqual(stub.commands[0], ['SET', 'k', 'v']);
    } finally {
      stub.server.close();
    }
  });

  test('surfaces an error field from the endpoint', async () => {
    const stub = await startStub(() => ({ body: { error: 'WRONGPASS' } }));
    try {
      const redis = new MiadiRedis({ url: stub.url, token: 't' });
      await assert.rejects(() => redis.get('k'), /WRONGPASS/);
      assert.strictEqual(await redis.ping(), false);
    } finally {
      stub.server.close();
    }
  });

  test('treats a non-2xx response as unavailable', async () => {
    const stub = await startStub(() => ({ status: 401, body: { error: 'unauthorized' } }));
    try {
      const redis = new MiadiRedis({ url: stub.url, token: 'bad' });
      await assert.rejects(() => redis.get('k'), /HTTP 401/);
    } finally {
      stub.server.close();
    }
  });

  test('a dead endpoint resolves ping false instead of hanging', async () => {
    const redis = new MiadiRedis({ url: 'http://127.0.0.1:1', token: 't' }, 500);
    assert.strictEqual(await redis.ping(), false);
  });

  test('tolerates a trailing slash on the URL', async () => {
    const stub = await startStub(() => ({ body: { result: 'PONG' } }));
    try {
      const redis = new MiadiRedis({ url: `${stub.url}/`, token: 't' });
      assert.strictEqual(await redis.ping(), true);
    } finally {
      stub.server.close();
    }
  });
});

describe('session key namespace', () => {
  test('namespaces terminal state away from the platform keys', () => {
    // The platform owns pde:* and session:*; a bare `session:<id>` here would
    // write into a namespace another service already reads.
    assert.strictEqual(sessionKey('abc'), `${SESSION_KEY_PREFIX}:abc`);
    assert.ok(sessionKey('abc').startsWith('miadi-code:'));
  });
});
