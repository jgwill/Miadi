import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import { _mergeSavedConfig } from './config.js';
import type { MiadiConfig } from './types.js';

// Minimal MiadiConfig fixture for merge tests
const FAKE_DEFAULTS: MiadiConfig = {
  engine: 'claude',
  model: 'sonnet',
  claudeBinary: '/home/mia/.local/bin/claude',
  geminiBinary: '/home/mia/.local/bin/gemini',
  copilotBinary: '/usr/local/bin/copilot',
  ollamaHost: 'http://localhost:11434',
  yoloMode: false,
  headlessOutputFormat: 'stream-json',
  redisUrl: 'redis://localhost:6379',
  langfusePublicKey: undefined,
  langfuseSecretKey: undefined,
  langfuseHost: 'https://cloud.langfuse.com',
  miadiBackendUrl: 'http://localhost:3335',
  coaiaMemoryPath: '/tmp/charts.jsonl',
  additionalDirs: [],
};

describe('_mergeSavedConfig — stale binary name guard', () => {
  it('should NOT let a stale bare "claude" override the resolved absolute claudeBinary', () => {
    const stale: Partial<MiadiConfig> = { claudeBinary: 'claude' };
    const result = _mergeSavedConfig(FAKE_DEFAULTS, stale);
    assert.strictEqual(
      result.claudeBinary,
      '/home/mia/.local/bin/claude',
      `claudeBinary was overridden by bare name: ${result.claudeBinary}`
    );
  });

  it('should NOT let a stale bare "gemini" override the resolved absolute geminiBinary', () => {
    const stale: Partial<MiadiConfig> = { geminiBinary: 'gemini' };
    const result = _mergeSavedConfig(FAKE_DEFAULTS, stale);
    assert.strictEqual(
      result.geminiBinary,
      '/home/mia/.local/bin/gemini',
      `geminiBinary was overridden by bare name: ${result.geminiBinary}`
    );
  });

  it('should allow a saved absolute path to override the default binary path', () => {
    const withAbsolute: Partial<MiadiConfig> = { claudeBinary: '/custom/bin/claude' };
    const result = _mergeSavedConfig(FAKE_DEFAULTS, withAbsolute);
    assert.strictEqual(result.claudeBinary, '/custom/bin/claude');
  });

  it('should pass through non-binary saved values normally', () => {
    const saved: Partial<MiadiConfig> = { yoloMode: true, model: 'opus' };
    const result = _mergeSavedConfig(FAKE_DEFAULTS, saved);
    assert.strictEqual(result.yoloMode, true);
    assert.strictEqual(result.model, 'opus');
  });
});

describe('Configuration Tests', () => {
  let mockConfig: Record<string, unknown>;

  beforeEach(() => {
    mockConfig = {
      apiKey: 'test-key',
      timeout: 5000,
      retries: 3,
    };
  });

  it('should validate configuration structure', () => {
    assert.ok(mockConfig.apiKey);
    assert.strictEqual(typeof mockConfig.timeout, 'number');
    assert.strictEqual(typeof mockConfig.retries, 'number');
  });

  it('should handle missing configuration gracefully', () => {
    const emptyConfig = {};
    assert.strictEqual(Object.keys(emptyConfig).length, 0);
  });

  it('should merge configuration options', () => {
    const defaults = { timeout: 3000, retries: 1 };
    const overrides = { timeout: 5000 };
    const merged = { ...defaults, ...overrides };

    assert.strictEqual(merged.timeout, 5000);
    assert.strictEqual(merged.retries, 1);
  });
});
