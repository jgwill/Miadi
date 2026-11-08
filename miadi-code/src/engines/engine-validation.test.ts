/**
 * Engine Identity Validation Tests
 *
 * Guards the crash path: an unknown engine name in ~/.config/miadi-code/config.json
 * reached `getEngineCapabilities`, which returned undefined, and `chat` died on
 * `engineFeatures.charts`.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert';
import {
  ENGINES,
  isKnownEngine,
  getEngineCapabilities,
  requiresFeature,
  ENGINE_FEATURES,
} from './features.js';
import { _mergeSavedConfig } from '../config.js';

describe('isKnownEngine', () => {
  test('accepts every engine in the matrix', () => {
    for (const e of ENGINES) assert.strictEqual(isKnownEngine(e), true);
  });

  test('rejects an unknown name', () => {
    assert.strictEqual(isKnownEngine('bananas'), false);
  });

  test('rejects non-strings and inherited Object properties', () => {
    assert.strictEqual(isKnownEngine(undefined), false);
    assert.strictEqual(isKnownEngine(null), false);
    assert.strictEqual(isKnownEngine(42), false);
    // A plain `in`/index check would answer true for these.
    assert.strictEqual(isKnownEngine('toString'), false);
    assert.strictEqual(isKnownEngine('constructor'), false);
  });
});

describe('getEngineCapabilities', () => {
  test('returns the matrix entry for a known engine', () => {
    assert.deepStrictEqual(getEngineCapabilities('claude'), ENGINE_FEATURES.claude);
  });

  test('returns an object — never undefined — for an unknown engine', () => {
    const caps = getEngineCapabilities('bananas' as never);
    assert.ok(caps, 'must not be undefined');
    assert.strictEqual(caps.charts, false);
    assert.strictEqual(caps.webUI, false);
    assert.strictEqual(caps.mcp, false);
    assert.strictEqual(caps.multiChart, false);
    assert.strictEqual(caps.sessionPersistence, false);
  });
});

describe('requiresFeature', () => {
  test('passes for a supported feature', () => {
    assert.doesNotThrow(() => requiresFeature('claude', 'charts'));
  });

  test('names the unknown engine rather than blaming the feature', () => {
    assert.throws(
      () => requiresFeature('bananas' as never, 'charts'),
      /Unknown engine "bananas"/,
    );
  });

  test('still reports a genuine capability shortfall', () => {
    assert.throws(() => requiresFeature('ollama', 'charts'), /Chart operations not available/);
  });
});

describe('_mergeSavedConfig engine validation', () => {
  const defaults = {
    engine: 'claude' as const,
    model: 'sonnet',
    geminiBinary: '/usr/bin/gemini',
    claudeBinary: '/usr/bin/claude',
    copilotBinary: '/usr/bin/copilot',
    ollamaHost: 'http://localhost:11434',
    yoloMode: false,
    headlessOutputFormat: 'stream-json' as const,
  };

  test('keeps a valid saved engine', () => {
    assert.strictEqual(_mergeSavedConfig(defaults, { engine: 'copilot' }).engine, 'copilot');
  });

  test('falls back to the default for a stale engine name', () => {
    const merged = _mergeSavedConfig(defaults, { engine: 'bananas' as never });
    assert.strictEqual(merged.engine, 'claude');
  });

  test('the fallback keeps the rest of the saved config', () => {
    const merged = _mergeSavedConfig(defaults, { engine: 'bananas' as never, model: 'opus' });
    assert.strictEqual(merged.engine, 'claude');
    assert.strictEqual(merged.model, 'opus');
  });
});
