/**
 * Platform Surface Tests
 */

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import {
  describeSurfaces,
  probeSurface,
  resolveSetting,
  getMiadiBackendUrl,
  getMedicineWheelUrl,
  describeEngines,
  describeCompanions,
  probePlatform,
  langfuseStatus,
  MIADI_BACKEND_DEFAULT,
  MIADI_MW_DEFAULT,
} from './platform.js';

const TOUCHED = [
  'MIADI_API_URL', 'MIADI_BACKEND_URL',
  'MIADI_CHRONICLE_MW_URL', 'MW_API_URL',
  'MIADI_CHRONICLE_ROOT', 'MIADI_SESSION_DIR', 'CONDUCTOR_SESSION_ROOT',
  'PDE_MIADI_WEBHOOK', 'OLLAMA_HOST', 'REDIS_URL', 'LANGFUSE_HOST', 'MIADI_MIACO_BIN',
];

let saved: Record<string, string | undefined> = {};

beforeEach(() => {
  saved = {};
  for (const key of TOUCHED) {
    saved[key] = process.env[key];
    delete process.env[key];
  }
});

afterEach(() => {
  for (const key of TOUCHED) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key]!;
  }
});

describe('resolveSetting', () => {
  test('falls back when no env var is set', () => {
    assert.strictEqual(resolveSetting(['MIADI_API_URL'], 'fallback'), 'fallback');
  });

  test('honours precedence order', () => {
    process.env.MIADI_API_URL = 'http://first:3335';
    process.env.MIADI_BACKEND_URL = 'http://second:3335';
    assert.strictEqual(resolveSetting(['MIADI_API_URL', 'MIADI_BACKEND_URL'], 'x'), 'http://first:3335');
  });

  test('skips an env var set to whitespace', () => {
    process.env.MIADI_API_URL = '   ';
    process.env.MIADI_BACKEND_URL = 'http://second:3335';
    assert.strictEqual(resolveSetting(['MIADI_API_URL', 'MIADI_BACKEND_URL'], 'x'), 'http://second:3335');
  });

  test('trims surrounding whitespace', () => {
    process.env.MIADI_API_URL = '  http://trimmed:3335  ';
    assert.strictEqual(resolveSetting(['MIADI_API_URL'], 'x'), 'http://trimmed:3335');
  });
});

describe('backend URL unification', () => {
  test('defaults to port 3335', () => {
    assert.strictEqual(getMiadiBackendUrl(), MIADI_BACKEND_DEFAULT);
  });

  // The regression this module exists for: MIADI_BACKEND_URL was read only by
  // config.ts, so the STC workspace client kept talking to the default.
  test('MIADI_BACKEND_URL alone moves the backend URL', () => {
    process.env.MIADI_BACKEND_URL = 'http://backend-only:9999';
    assert.strictEqual(getMiadiBackendUrl(), 'http://backend-only:9999');
  });

  test('MIADI_API_URL alone moves the backend URL', () => {
    process.env.MIADI_API_URL = 'http://api-only:9999';
    assert.strictEqual(getMiadiBackendUrl(), 'http://api-only:9999');
  });
});

describe('medicine wheel URL', () => {
  test('defaults to the ilex tunnel on IPv4 loopback', () => {
    assert.strictEqual(getMedicineWheelUrl(), MIADI_MW_DEFAULT);
    assert.ok(MIADI_MW_DEFAULT.includes('127.0.0.1:8040'));
  });

  test('MW_API_URL is honoured', () => {
    process.env.MW_API_URL = 'http://wheel:8040';
    assert.strictEqual(getMedicineWheelUrl(), 'http://wheel:8040');
  });

  test('MIADI_CHRONICLE_MW_URL wins over MW_API_URL', () => {
    process.env.MW_API_URL = 'http://loser:8040';
    process.env.MIADI_CHRONICLE_MW_URL = 'http://winner:8040';
    assert.strictEqual(getMedicineWheelUrl(), 'http://winner:8040');
  });
});

describe('describeSurfaces', () => {
  test('every surface has a stable id and at least one env key', () => {
    const surfaces = describeSurfaces();
    assert.ok(surfaces.length > 0);
    const ids = new Set<string>();
    for (const s of surfaces) {
      assert.ok(s.id, 'surface must have an id');
      assert.ok(!ids.has(s.id), `duplicate surface id: ${s.id}`);
      ids.add(s.id);
      assert.ok(s.envKeys.length > 0, `${s.id} must declare env keys`);
      assert.ok(s.label, `${s.id} must have a label`);
    }
  });

  test('the Miadi backend is the only required surface', () => {
    const required = describeSurfaces().filter(s => !s.optional).map(s => s.id);
    assert.deepStrictEqual(required, ['miadi-backend']);
  });

  test('records which env var supplied the value', () => {
    process.env.MW_API_URL = 'http://from-env:8040';
    const mw = describeSurfaces().find(s => s.id === 'medicine-wheel')!;
    assert.strictEqual(mw.source, 'MW_API_URL');
    assert.strictEqual(mw.value, 'http://from-env:8040');
  });

  test('leaves source undefined when the default is used', () => {
    const mw = describeSurfaces().find(s => s.id === 'medicine-wheel')!;
    assert.strictEqual(mw.source, undefined);
  });
});

describe('probeSurface', () => {
  test('reports unset for a surface with no value', async () => {
    // Redis is the surface with genuinely no default — an unset Redis is unset.
    const redis = describeSurfaces().find(s => s.id === 'redis')!;
    assert.strictEqual((await probeSurface(redis)).status, 'unset');
  });

  // The PDE receiver ran live with no producer because the sender's one env var
  // was never set. It now derives from the backend, so unset means "the backend".
  test('the pde webhook derives from the backend instead of reading unset', () => {
    process.env.MIADI_API_URL = 'http://backend:4444';
    const pde = describeSurfaces().find(s => s.id === 'pde-webhook')!;
    assert.strictEqual(pde.value, 'http://backend:4444/api/pde/webhook');
    assert.deepStrictEqual(pde.envKeys, ['MIADI_PDE_WEBHOOK', 'PDE_MIADI_WEBHOOK']);
  });

  test('reports ok for an existing path', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'miadi-platform-'));
    try {
      const report = await probeSurface({
        id: 't', label: 't', kind: 'path', envKeys: ['X'], value: dir, optional: true,
      });
      assert.strictEqual(report.status, 'ok');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('reports missing for an absent path', async () => {
    const report = await probeSurface({
      id: 't', label: 't', kind: 'path', envKeys: ['X'],
      value: '/definitely/not/here/miadi', optional: true,
    });
    assert.strictEqual(report.status, 'missing');
  });

  // An unreachable service must degrade to a status line — the whole point of
  // the report is that it still renders when the platform is half down.
  test('reports unreachable instead of throwing on a dead host', async () => {
    const report = await probeSurface({
      id: 't', label: 't', kind: 'http', envKeys: ['X'],
      value: 'http://127.0.0.1:1', optional: true,
    }, 500);
    assert.strictEqual(report.status, 'unreachable');
    assert.ok(report.detail);
  });

  test('honours the timeout on a non-answering host', async () => {
    const started = Date.now();
    const report = await probeSurface({
      id: 't', label: 't', kind: 'http', envKeys: ['X'],
      value: 'http://10.255.255.1:8040', optional: true,
    }, 300);
    assert.strictEqual(report.status, 'unreachable');
    assert.ok(Date.now() - started < 3000, 'probe must not hang past its timeout');
  });

  test('reports declared for a non-probeable value surface', async () => {
    const langfuse = describeSurfaces().find(s => s.id === 'langfuse')!;
    assert.strictEqual((await probeSurface(langfuse)).status, 'declared');
  });

  // Redis was a 'value' surface carrying a redis://localhost default it had
  // never connected to. It is now the platform's HTTP endpoint, with no default.
  test('the redis surface is an HTTP endpoint with no invented default', () => {
    const redis = describeSurfaces().find(s => s.id === 'redis')!;
    assert.strictEqual(redis.kind, 'http');
    assert.strictEqual(redis.value, undefined);
    assert.deepStrictEqual(redis.envKeys, ['KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL']);
  });
});

describe('describeEngines', () => {
  test('covers every engine in the feature matrix', () => {
    const engines = describeEngines().map(e => e.engine).sort();
    assert.deepStrictEqual(engines, ['claude', 'copilot', 'gemini', 'ollama']);
  });

  test('reports ollama as its host URL rather than a binary', () => {
    process.env.OLLAMA_HOST = 'http://ollama-host:11434';
    const ollama = describeEngines().find(e => e.engine === 'ollama')!;
    assert.strictEqual(ollama.path, 'http://ollama-host:11434');
    assert.strictEqual(ollama.resolved, true);
  });

  test('marks a bare-name fallback as unresolved', () => {
    for (const e of describeEngines()) {
      if (e.engine === 'ollama') continue;
      // The resolver returns the bare binary name when nothing was found;
      // that must never be reported as a usable path.
      if (!e.path.startsWith('/')) assert.strictEqual(e.resolved, false);
    }
  });
});

describe('probePlatform', () => {
  test('reconciles the ollama engine with its probed surface', async () => {
    // Point ollama at a closed port: the engine line must not claim it is usable.
    process.env.OLLAMA_HOST = 'http://127.0.0.1:1';
    const report = await probePlatform(400);
    const surface = report.surfaces.find(s => s.id === 'ollama')!;
    const engine = report.engines.find(e => e.engine === 'ollama')!;
    assert.strictEqual(surface.status, 'unreachable');
    assert.strictEqual(engine.resolved, false, 'a dead ollama must not report as resolved');
  });

  test('returns a report for every surface even when hosts are down', async () => {
    process.env.OLLAMA_HOST = 'http://127.0.0.1:1';
    const report = await probePlatform(400);
    assert.strictEqual(report.surfaces.length, describeSurfaces().length);
    assert.strictEqual(report.engines.length, 4);
  });
});

describe('langfuseStatus', () => {
  // A host URL alone used to render as "configured", implying tracing was live
  // when the tracer had silently stayed off for want of a secret key.
  test('reports unset when neither key is present', () => {
    assert.strictEqual(langfuseStatus({}).status, 'unset');
  });

  test('reports unset when only the public key is present', () => {
    const r = langfuseStatus({ langfusePublicKey: 'pk-lf-x' });
    assert.strictEqual(r.status, 'unset');
    assert.match(r.detail, /secret key missing/);
  });

  test('reports unset when only the secret key is present', () => {
    const r = langfuseStatus({ langfuseSecretKey: 'sk-lf-x' });
    assert.strictEqual(r.status, 'unset');
    assert.match(r.detail, /public key missing/);
  });

  test('reports declared only when both keys are present', () => {
    const r = langfuseStatus({ langfusePublicKey: 'pk-lf-x', langfuseSecretKey: 'sk-lf-y' });
    assert.strictEqual(r.status, 'declared');
  });

  test('treats a whitespace-only key as absent', () => {
    const r = langfuseStatus({ langfusePublicKey: '  ', langfuseSecretKey: 'sk-lf-y' });
    assert.strictEqual(r.status, 'unset');
  });

  test('probePlatform carries config credentials into the langfuse surface', async () => {
    const report = await probePlatform(400, {
      langfusePublicKey: 'pk-lf-x',
      langfuseSecretKey: 'sk-lf-y',
    });
    const lf = report.surfaces.find(s => s.id === 'langfuse')!;
    assert.strictEqual(lf.status, 'declared');
  });
});

describe('describeCompanions', () => {
  test('reports miaco, the stack-wide PDE owner', () => {
    const miaco = describeCompanions().find(c => c.id === 'miaco');
    assert.ok(miaco, 'miaco must appear in the companion list');
    assert.strictEqual(miaco!.envKey, 'MIADI_MIACO_BIN');
  });

  // The platform's own code resolves miaco through MIADI_MIACO_BIN; honouring a
  // different variable here would point the two halves at different binaries.
  test('MIADI_MIACO_BIN overrides PATH resolution', () => {
    process.env.MIADI_MIACO_BIN = '/opt/custom/miaco';
    const miaco = describeCompanions().find(c => c.id === 'miaco')!;
    assert.strictEqual(miaco.path, '/opt/custom/miaco');
    assert.strictEqual(miaco.resolved, false, 'a nonexistent override must not read as resolved');
  });

  test('probePlatform carries companions into the report', async () => {
    const report = await probePlatform(400);
    assert.ok(report.companions.length > 0);
  });
});
