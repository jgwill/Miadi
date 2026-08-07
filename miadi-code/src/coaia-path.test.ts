/**
 * COAIA Chart Store Path Resolution Tests
 *
 * The default used to be a hardcoded absolute path into one checkout, so any
 * other clone read and wrote a foreign repository's charts.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { _resolveCoaiaMemoryPath } from './config.js';

function withTempTree(fn: (root: string) => void): void {
  const root = mkdtempSync(join(tmpdir(), 'miadi-coaia-'));
  try {
    fn(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe('_resolveCoaiaMemoryPath', () => {
  test('finds a store in the starting directory', () => {
    withTempTree(root => {
      mkdirSync(join(root, '.coaia'), { recursive: true });
      writeFileSync(join(root, '.coaia', 'charts.jsonl'), '');
      assert.strictEqual(_resolveCoaiaMemoryPath(root), join(root, '.coaia', 'charts.jsonl'));
    });
  });

  test('walks up to find an ancestor store', () => {
    withTempTree(root => {
      mkdirSync(join(root, '.coaia'), { recursive: true });
      writeFileSync(join(root, '.coaia', 'charts.jsonl'), '');
      const deep = join(root, 'packages', 'thing', 'src');
      mkdirSync(deep, { recursive: true });
      assert.strictEqual(_resolveCoaiaMemoryPath(deep), join(root, '.coaia', 'charts.jsonl'));
    });
  });

  test('names the local store when no ancestor has one', () => {
    withTempTree(root => {
      const deep = join(root, 'nested');
      mkdirSync(deep, { recursive: true });
      const resolved = _resolveCoaiaMemoryPath(deep);
      assert.strictEqual(resolved, join(deep, '.coaia', 'charts.jsonl'));
    });
  });

  test('terminates at the filesystem root without hanging', () => {
    // Regression guard: the upward walk must have a stop condition.
    const resolved = _resolveCoaiaMemoryPath('/');
    assert.ok(resolved.endsWith(join('.coaia', 'charts.jsonl')));
  });

  test('never returns another checkout hardcoded path', () => {
    withTempTree(root => {
      assert.ok(!_resolveCoaiaMemoryPath(root).startsWith('/a/src/Miadi-18'));
    });
  });
});
