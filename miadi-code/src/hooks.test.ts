/**
 * Canonical Hook Emission Tests
 *
 * miadi-code's sessions lived in a private index no other agent could see.
 * These pin the two things adopting @miadi/hooks-core bought: a browsable line
 * in the shared session index, and emission that never takes the CLI down.
 */

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import {
  emitSessionEvent,
  getSessionRoot,
  agentKindForEngine,
  toEpisodeMetadata,
  SESSION_ROOT_ENV,
  CAPTURED_BY,
} from './hooks.js';
import type { SessionMeta } from './types.js';

let saved: Record<string, string | undefined> = {};

beforeEach(() => {
  saved = {};
  for (const k of SESSION_ROOT_ENV) {
    saved[k] = process.env[k];
    delete process.env[k];
  }
});

afterEach(() => {
  for (const k of SESSION_ROOT_ENV) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k]!;
  }
});

describe('agentKindForEngine', () => {
  test('maps engines that have a provider hook suite to themselves', () => {
    assert.strictEqual(agentKindForEngine('claude'), 'claude');
    assert.strictEqual(agentKindForEngine('gemini'), 'gemini');
    assert.strictEqual(agentKindForEngine('copilot'), 'copilot');
  });

  // hooks-core's AgentKind has no 'ollama'; a blind cast would emit an agent
  // name no consumer of the taxonomy recognises.
  test('maps ollama onto a kind the taxonomy actually carries', () => {
    const kind = agentKindForEngine('ollama');
    assert.ok(['claude', 'codex', 'gemini', 'hermes', 'copilot'].includes(kind));
  });
});

describe('getSessionRoot', () => {
  test('is undefined when no root is configured', () => {
    assert.strictEqual(getSessionRoot(), undefined);
  });

  test('prefers MIADI_SESSION_DIR over CONDUCTOR_SESSION_ROOT', () => {
    process.env.CONDUCTOR_SESSION_ROOT = '/legacy';
    process.env.MIADI_SESSION_DIR = '/current';
    assert.strictEqual(getSessionRoot(), '/current');
  });
});

describe('emitSessionEvent', () => {
  const base = {
    canonicalEvent: 'session.start' as const,
    sessionId: 'miadi-test-session',
    engine: 'claude' as const,
    model: 'sonnet',
    projectRoot: '/some/project',
  };

  // A host with no sessiondata root must still get a working chat.
  test('reports no-session-root instead of throwing when unconfigured', () => {
    const result = emitSessionEvent(base);
    assert.strictEqual(result.emitted, false);
    assert.strictEqual(result.reason, 'no-session-root');
  });

  test('writes an event file and the shared session index', () => {
    const root = mkdtempSync(join(tmpdir(), 'miadi-sessiondata-'));
    try {
      process.env.MIADI_SESSION_DIR = root;
      const result = emitSessionEvent(base);
      assert.strictEqual(result.emitted, true);
      assert.ok(existsSync(result.eventFile!), 'per-session event file must exist');

      // The whole reason for adopting hooks-core: one browsable line per
      // session, readable without opening this agent's private files.
      const indexPath = join(root, 'data', 'session_index.jsonl');
      assert.ok(existsSync(indexPath), 'shared session index must be written');
      const line = JSON.parse(readFileSync(indexPath, 'utf8').trim().split('\n')[0]);
      assert.strictEqual(line.session_id, base.sessionId);
      assert.strictEqual(line.platform, CAPTURED_BY);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('records the engine and model as routing, not as opaque payload', () => {
    const root = mkdtempSync(join(tmpdir(), 'miadi-sessiondata-'));
    try {
      process.env.MIADI_SESSION_DIR = root;
      emitSessionEvent({ ...base, engine: 'gemini', model: 'gemini-2.5-pro' });
      const line = JSON.parse(
        readFileSync(join(root, 'data', 'session_index.jsonl'), 'utf8').trim(),
      );
      assert.strictEqual(line.source, 'gemini');
      assert.strictEqual(line.model, 'gemini-2.5-pro');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('session.end is recorded under its own native event', () => {
    const root = mkdtempSync(join(tmpdir(), 'miadi-sessiondata-'));
    try {
      process.env.MIADI_SESSION_DIR = root;
      const result = emitSessionEvent({ ...base, canonicalEvent: 'session.end' });
      assert.strictEqual(result.emitted, true);
      assert.ok(result.eventFile!.includes('SessionEnd'));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  // Emission is a courtesy to the herd, never a precondition for working.
  test('an unusable session root degrades to write-failed rather than throwing', () => {
    const dir = mkdtempSync(join(tmpdir(), 'miadi-sessiondata-'));
    const blocked = join(dir, 'blocked');
    try {
      writeFileSync(blocked, 'not a directory');
      process.env.MIADI_SESSION_DIR = blocked;
      const result = emitSessionEvent(base);
      assert.strictEqual(result.emitted, false);
      assert.strictEqual(result.reason, 'write-failed');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('toEpisodeMetadata', () => {
  const meta: SessionMeta = {
    id: 'miadi-abc',
    startedAt: '2026-08-06T00:00:00.000Z',
    engine: 'claude',
    model: 'sonnet',
    projectRoot: '/a/src/Miadi-18',
  };

  test('carries the session identity into the platform shape', () => {
    const episode = toEpisodeMetadata(meta);
    assert.strictEqual(episode.sessionId, 'miadi-abc');
    assert.strictEqual(episode.openedAt, meta.startedAt);
  });

  test('a session with no last message has no closedAt', () => {
    assert.strictEqual(toEpisodeMetadata(meta).closedAt, undefined);
  });

  test('lastMessageAt becomes closedAt', () => {
    const episode = toEpisodeMetadata({ ...meta, lastMessageAt: '2026-08-06T01:00:00.000Z' });
    assert.strictEqual(episode.closedAt, '2026-08-06T01:00:00.000Z');
  });

  // A live terminal session is being written, not settled.
  test('defaults authority to draft', () => {
    assert.strictEqual(toEpisodeMetadata(meta).charter.authority, 'draft');
  });

  test('records the engine as a protocol so the charter survives the trip', () => {
    assert.ok(toEpisodeMetadata(meta).charter.protocols?.includes('engine:claude'));
  });

  test('an explicit charter overrides the defaults', () => {
    const episode = toEpisodeMetadata(meta, { purpose: 'ship the harness', authority: 'final' });
    assert.strictEqual(episode.charter.purpose, 'ship the harness');
    assert.strictEqual(episode.charter.authority, 'final');
  });
});
