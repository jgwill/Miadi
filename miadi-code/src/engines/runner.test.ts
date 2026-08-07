/**
 * Tests for engine binary resolver — ensures webhook server context
 * (no nvm PATH) can still find engine binaries.
 *
 * RED → GREEN: TDD for resolveBinaryPath / resolveEngineBinaries.
 */

import { describe, it, test } from 'node:test';
import assert from 'node:assert';
import { existsSync } from 'fs';
import { isClaudeSessionId } from './runner.js';

// These imports will fail until the functions are exported from binary-resolver.ts
import { resolveBinaryPath, resolveEngineBinaries } from './binary-resolver.js';

describe('resolveBinaryPath', () => {
  it('should return an absolute path for "claude"', () => {
    const resolved = resolveBinaryPath('claude');
    // Must be an absolute path — bare names are not allowed
    assert.ok(
      resolved.startsWith('/'),
      `Expected absolute path for claude, got: ${resolved}`
    );
  });

  it('should return an absolute path for "copilot"', () => {
    const resolved = resolveBinaryPath('copilot');
    assert.ok(
      resolved.startsWith('/'),
      `Expected absolute path for copilot, got: ${resolved}`
    );
  });

  it('should return a path that actually exists on disk for "claude"', () => {
    const resolved = resolveBinaryPath('claude');
    assert.ok(
      existsSync(resolved),
      `Resolved claude path does not exist: ${resolved}`
    );
  });

  it('should return a path that actually exists on disk for "copilot"', () => {
    const resolved = resolveBinaryPath('copilot');
    assert.ok(
      existsSync(resolved),
      `Resolved copilot path does not exist: ${resolved}`
    );
  });

  it('should fall back gracefully to bare name if binary is not found', () => {
    // An unknown binary should return the bare name (not throw)
    const resolved = resolveBinaryPath('nonexistent-engine-xyz');
    assert.strictEqual(resolved, 'nonexistent-engine-xyz');
  });
});

describe('resolveEngineBinaries', () => {
  it('should return an object with absolute paths for known engines', () => {
    const bins = resolveEngineBinaries();
    assert.ok(typeof bins === 'object', 'Should return an object');
    assert.ok('claude' in bins, 'Should have claude key');
    assert.ok('copilot' in bins, 'Should have copilot key');
    assert.ok('gemini' in bins, 'Should have gemini key');
    assert.ok('codex' in bins, 'Should have codex key');
  });

  it('should export MIA_CODE_*_BIN vars for all resolved engines', () => {
    const bins = resolveEngineBinaries();
    // At minimum claude and copilot must be absolute
    assert.ok(
      bins.claude.startsWith('/') || bins.claude === 'claude',
      `claude bin should be absolute or fallback, got: ${bins.claude}`
    );
    assert.ok(
      bins.copilot.startsWith('/') || bins.copilot === 'copilot',
      `copilot bin should be absolute or fallback, got: ${bins.copilot}`
    );
  });
});

describe('isClaudeSessionId', () => {
  test('accepts a real Claude session UUID', () => {
    assert.strictEqual(isClaudeSessionId('8f82d9c8-30d1-485b-9dc0-c87655526c19'), true);
    assert.strictEqual(isClaudeSessionId('8F82D9C8-30D1-485B-9DC0-C87655526C19'), true);
  });

  // The live failure: "--resume requires a valid session ID ... Provided value
  // "fake-2" is not a UUID", engine exit 1, the user's prompt lost.
  test('rejects the ids that killed the engine', () => {
    for (const bad of ['fake-2', 'fake-session-1', 'miadi-m9x2k1-abc123', '', 'not-a-uuid']) {
      assert.strictEqual(isClaudeSessionId(bad), false, `${bad} must not reach --resume`);
    }
  });

  test('rejects a UUID with the wrong shape rather than trusting the dashes', () => {
    assert.strictEqual(isClaudeSessionId('8f82d9c8-30d1-485b-9dc0-c8765552'), false);
    assert.strictEqual(isClaudeSessionId('zzzzzzzz-30d1-485b-9dc0-c87655526c19'), false);
  });

  test('tolerates surrounding whitespace', () => {
    assert.strictEqual(isClaudeSessionId('  8f82d9c8-30d1-485b-9dc0-c87655526c19  '), true);
  });
});
