/**
 * File Chart Client Tests
 *
 * Two defects this file pins down, both caused by re-deriving store shape here
 * instead of asking coaia-narrative, the package that owns the writes:
 *   - a fully telescoped chart reported 0% while holding completed work
 *   - one malformed JSONL line threw out of the reader, taking every chart
 *     command with it
 */

import { test, describe } from 'node:test';
import assert from 'node:assert';
import { mkdtempSync, writeFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { FileChartClient } from './file-chart-client.js';

function entity(name: string, entityType: string, observations: string[], metadata: Record<string, unknown>) {
  return JSON.stringify({ type: 'entity', name, entityType, observations, metadata });
}

/** A master chart holding two flat steps, one of them complete. */
function flatStore(): string {
  return [
    entity('c1_chart', 'structural_tension_chart', ['master'], { chartId: 'c1', level: 0 }),
    entity('c1_desired_outcome', 'desired_outcome', ['ship it'], { chartId: 'c1' }),
    entity('c1_current_reality', 'current_reality', ['not shipped'], { chartId: 'c1' }),
    entity('c1_action_1', 'action_step', ['step one', ''], { chartId: 'c1', completionStatus: true }),
    entity('c1_action_2', 'action_step', ['step two', ''], { chartId: 'c1', completionStatus: false }),
  ].join('\n');
}

/**
 * A master whose only work is a telescoped child chart, and that child is
 * complete. Progress must read 100%, not 0%.
 */
function telescopedStore(): string {
  return [
    entity('c2_chart', 'structural_tension_chart', ['master'], { chartId: 'c2', level: 0 }),
    entity('c2_desired_outcome', 'desired_outcome', ['ship it'], { chartId: 'c2' }),
    entity('c2_current_reality', 'current_reality', ['not shipped'], { chartId: 'c2' }),
    entity('c2child_chart', 'structural_tension_chart', ['child'], {
      chartId: 'c2child', level: 1, parentChart: 'c2', completionStatus: true,
    }),
    entity('c2child_desired_outcome', 'desired_outcome', ['sub goal'], { chartId: 'c2child' }),
    entity('c2child_current_reality', 'current_reality', ['sub reality'], { chartId: 'c2child' }),
  ].join('\n');
}

function withStore(contents: string, fn: (client: FileChartClient, path: string) => Promise<void>): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'miadi-charts-'));
  const path = join(dir, 'charts.jsonl');
  writeFileSync(path, contents);
  return fn(new FileChartClient({ memoryPath: path }), path)
    .finally(() => rmSync(dir, { recursive: true, force: true }));
}

describe('getChartProgress', () => {
  test('counts flat action steps', async () => {
    await withStore(flatStore(), async client => {
      assert.strictEqual(await client.getChartProgress('c1'), 0.5);
    });
  });

  // The regression: counting only `action_step` entities returned 0 here.
  test('counts a telescoped child chart as work', async () => {
    await withStore(telescopedStore(), async client => {
      const progress = await client.getChartProgress('c2');
      assert.notStrictEqual(progress, 0, 'a chart holding completed telescoped work must not report 0');
      assert.strictEqual(progress, 1);
    });
  });

  test('returns 0 for a chart with no work at all', async () => {
    const empty = [
      entity('c3_chart', 'structural_tension_chart', ['bare'], { chartId: 'c3', level: 0 }),
      entity('c3_desired_outcome', 'desired_outcome', ['goal'], { chartId: 'c3' }),
    ].join('\n');
    await withStore(empty, async client => {
      assert.strictEqual(await client.getChartProgress('c3'), 0);
    });
  });

  test('returns 0 for an unknown chart id rather than throwing', async () => {
    await withStore(flatStore(), async client => {
      assert.strictEqual(await client.getChartProgress('no-such-chart'), 0);
    });
  });

  test('survives a torn line in the store', async () => {
    // Several MCP instances append to this file with no lock.
    const torn = `${flatStore()}\n{"type":"entity","name":"c1_action_3","entityTy`;
    await withStore(torn, async client => {
      assert.strictEqual(await client.getChartProgress('c1'), 0.5);
    });
  });
});

describe('readJsonl tolerance', () => {
  test('listActiveCharts survives a malformed line instead of throwing', async () => {
    const torn = `${flatStore()}\nthis is not json at all`;
    await withStore(torn, async client => {
      const charts = await client.listActiveCharts();
      assert.strictEqual(charts.length, 1);
      assert.strictEqual(charts[0].chartId, 'c1');
    });
  });

  test('a store that is entirely garbage yields no charts rather than an exception', async () => {
    await withStore('nonsense\nmore nonsense', async client => {
      assert.deepStrictEqual(await client.listActiveCharts(), []);
    });
  });

  test('an absent store file yields no charts', async () => {
    const client = new FileChartClient({ memoryPath: '/definitely/not/here/charts.jsonl' });
    assert.deepStrictEqual(await client.listActiveCharts(), []);
    assert.strictEqual(await client.getChartProgress('c1'), 0);
  });
});
