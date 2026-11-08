/**
 * Self-Knowledge Tests
 *
 * Forged from a real failure: asked what version it was, an agent searched the
 * filesystem for four turns and answered with a VS Code extension version, then
 * a CLI binary version — never its own package.json, because nothing had put it
 * in front of it.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert';
import {
  readPackageIdentity,
  describeVersionDrift,
  formatVersionDrift,
  describeMcp,
  describeSelf,
  selfKnowledgeBlock,
} from './self.js';

describe('readPackageIdentity', () => {
  test('reads this package, not a neighbouring tool', () => {
    const pkg = readPackageIdentity();
    assert.match(pkg.name, /code/, 'must resolve miadi-code itself');
    assert.notStrictEqual(pkg.name, 'unknown');
    assert.match(pkg.version, /^\d+\.\d+\.\d+/);
  });

  test('knows the binaries it ships', () => {
    const pkg = readPackageIdentity();
    assert.ok(pkg.bins.length > 0, 'the package declares bins and must report them');
  });
});

describe('describeVersionDrift', () => {
  test('reports the branch and HEAD it is actually running from', () => {
    const drift = describeVersionDrift();
    // In a git checkout these resolve; in a tarball install they are undefined,
    // and undefined is the honest answer rather than a fabricated one.
    if (drift.branch !== undefined) {
      assert.ok(drift.head, 'a known branch implies a known HEAD');
      assert.match(drift.head!, /^[0-9a-f]{7,}$/);
    }
  });

  test('never throws, whatever the repo state', () => {
    assert.doesNotThrow(() => describeVersionDrift());
  });

  test('carries the declared version through unchanged', () => {
    assert.strictEqual(describeVersionDrift().version, readPackageIdentity().version);
  });
});

describe('formatVersionDrift', () => {
  // The defect this exists for: the manifest said 0.1.4 while the package had
  // been renamed and grown a dependency, and nothing said so out loud.
  test('names the drift when the tree has moved past the version', () => {
    const text = formatVersionDrift({ version: '0.1.4', versionCommit: '4fc5e37e', versionDate: '2026-03-05', commitsSince: 20 });
    assert.strictEqual(text, '0.1.4 +20 since 4fc5e37e (2026-03-05)');
  });

  test('says clean rather than +0', () => {
    const text = formatVersionDrift({ version: '0.1.4', versionCommit: '4fc5e37e', commitsSince: 0 });
    assert.match(text, /clean at 4fc5e37e/);
    assert.ok(!text.includes('+0'));
  });

  test('falls back to the bare version when git told us nothing', () => {
    assert.strictEqual(formatVersionDrift({ version: '0.1.4' }), '0.1.4');
  });
});

describe('describeMcp', () => {
  // A config on disk is not a tool in the toolset. Conflating them is why
  // "if mcp__qmd__* is in your toolset, USE IT" reads as available when it is not.
  test('never claims a server is connected just because a config exists', () => {
    const inventory = describeMcp();
    assert.deepStrictEqual(inventory.connected, [], 'miadi-code launches no MCP servers');
  });

  test('returns an empty inventory rather than throwing on a missing etc/', () => {
    const inventory = describeMcp('/definitely/not/a/repo');
    assert.ok(Array.isArray(inventory.configsPresent));
  });
});

describe('selfKnowledgeBlock', () => {
  test('names the package and version on the first lines', () => {
    const block = selfKnowledgeBlock();
    assert.match(block, /What you are, concretely:/);
    assert.match(block, new RegExp(readPackageIdentity().name.replace('/', '\\/')));
  });

  test('tells the agent not to read a version off a neighbouring tool', () => {
    const block = selfKnowledgeBlock({
      pkg: { name: '@miadi/code', version: '0.1.4', bins: ['miadi-code'] },
      drift: { version: '0.1.4', versionCommit: '4fc5e37e', commitsSince: 20 },
      mcp: { configsPresent: [], connected: [] },
    });
    assert.match(block, /BEHIND the tree/);
    assert.match(block, /do not read a version off a neighbouring tool/);
  });

  test('states the configs-versus-connected difference out loud', () => {
    const block = selfKnowledgeBlock({
      pkg: { name: '@miadi/code', version: '0.1.4', bins: [] },
      drift: { version: '0.1.4' },
      mcp: { configsPresent: ['miadi', 'mw-ilex', 'qmd-remote-eury'], connected: [] },
    });
    assert.match(block, /3 MCP configs exist/);
    assert.match(block, /NONE are connected in this process/);
    assert.match(block, /A config on disk is not a tool in your hand/);
  });

  test('omits the MCP line entirely when no configs were found', () => {
    const block = selfKnowledgeBlock({
      pkg: { name: '@miadi/code', version: '0.1.4', bins: [] },
      drift: { version: '0.1.4' },
      mcp: { configsPresent: [], connected: [] },
    });
    assert.ok(!block.includes('MCP configs'));
  });

  test('composes from the live repo without throwing', () => {
    assert.doesNotThrow(() => selfKnowledgeBlock(describeSelf()));
  });
});
