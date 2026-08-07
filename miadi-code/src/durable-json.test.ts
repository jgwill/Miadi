/**
 * Durable JSON Tests
 *
 * miadi-code persists its config and session index as JSON that more than one
 * process touches. Both were written non-atomically and read with a bare
 * try/catch, which produced two different wrong answers to the same torn file:
 * `sessions` reported none and then overwrote the record, while
 * `config --set-*` died on an uncaught SyntaxError.
 *
 * @miadi/node-service-kit/json owns this problem for the platform; these tests
 * pin the behaviour miadi-code now gets from it.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, existsSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { writeJsonAtomic, readJsonSafe, preserveCorruptFile } from '@miadi/node-service-kit/json';

function withTempDir(fn: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), 'miadi-durable-'));
  try {
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('writeJsonAtomic', () => {
  test('writes readable JSON', () => {
    withTempDir(dir => {
      const p = join(dir, 'index.json');
      writeJsonAtomic(p, [{ id: 'a' }]);
      assert.deepStrictEqual(JSON.parse(readFileSync(p, 'utf8')), [{ id: 'a' }]);
    });
  });

  test('leaves no temp file behind', () => {
    withTempDir(dir => {
      writeJsonAtomic(join(dir, 'index.json'), { a: 1 });
      const strays = readdirSync(dir).filter(f => f.includes('.tmp-'));
      assert.deepStrictEqual(strays, [], 'the temp file must be renamed away, not left');
    });
  });

  test('replaces prior content wholesale rather than appending', () => {
    withTempDir(dir => {
      const p = join(dir, 'index.json');
      writeJsonAtomic(p, [{ id: 'old' }, { id: 'older' }]);
      writeJsonAtomic(p, [{ id: 'new' }]);
      assert.deepStrictEqual(JSON.parse(readFileSync(p, 'utf8')), [{ id: 'new' }]);
    });
  });
});

describe('readJsonSafe', () => {
  test('distinguishes a missing file from a corrupt one', () => {
    withTempDir(dir => {
      const missing = readJsonSafe(join(dir, 'nope.json'));
      assert.strictEqual(missing.ok, false);
      assert.strictEqual((missing as { missing?: boolean }).missing, true);

      const p = join(dir, 'torn.json');
      writeFileSync(p, '[{"id":"keep-me"},{"id":"kee');
      const corrupt = readJsonSafe(p);
      assert.strictEqual(corrupt.ok, false);
      assert.strictEqual((corrupt as { corrupt?: boolean }).corrupt, true);
    });
  });

  // The distinction that matters: absence means "write freely", unreadable
  // means "the bytes are still there" — conflating them is how an empty
  // document lands on top of intact data.
  test('a directory in place of a file is unreadable, not missing', () => {
    withTempDir(dir => {
      const p = join(dir, 'adir.json');
      mkdirSync(p);
      const result = readJsonSafe(p);
      assert.strictEqual(result.ok, false);
      assert.strictEqual((result as { missing?: boolean }).missing, undefined);
      assert.strictEqual((result as { unreadable?: boolean }).unreadable, true);
    });
  });

  test('a corrupt read hands back the raw bytes so they can be preserved', () => {
    withTempDir(dir => {
      const p = join(dir, 'torn.json');
      const raw = '[{"id":"keep-me"},{"id":"kee';
      writeFileSync(p, raw);
      const result = readJsonSafe(p) as { raw?: string };
      assert.strictEqual(result.raw, raw);
    });
  });

  test('round-trips what writeJsonAtomic wrote', () => {
    withTempDir(dir => {
      const p = join(dir, 'index.json');
      writeJsonAtomic(p, { engine: 'claude', model: 'sonnet' });
      const result = readJsonSafe<{ engine: string }>(p);
      assert.strictEqual(result.ok, true);
      assert.strictEqual((result as { data: { engine: string } }).data.engine, 'claude');
    });
  });
});

describe('preserveCorruptFile', () => {
  test('keeps the unparseable bytes recoverable', () => {
    withTempDir(dir => {
      const p = join(dir, 'index.json');
      const raw = '[{"id":"keep-me"},{"id":"kee';
      writeFileSync(p, raw);
      const backup = preserveCorruptFile(p, raw);
      assert.ok(backup, 'a backup path must be returned');
      assert.ok(existsSync(backup!));
      assert.strictEqual(readFileSync(backup!, 'utf8'), raw);
      assert.ok(backup!.includes('.corrupt-'));
    });
  });
});
