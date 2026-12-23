// node --test tests/issue-chart-write.test.mjs
//
// A GitHub event rewrites its repository's issue charts file inside the site's own process
// (lib/stc/issue-charts.ts), so whatever the write costs, every visitor waits (jgwill/Miadi#1021).
// coaia-narrative 0.29.0 searched all the records again for each record it checked: 6 seconds of
// processor for one save of 8,000 records. patches/coaia-narrative@0.29.0.patch indexes them once.
// When the package moves to another version, this test says whether that version still needs it.

import assert from "node:assert/strict"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { KnowledgeGraphManager } from "coaia-narrative/writer"

const CHARTS = 1000

/** A store shaped as the issue charts are: a chart, its outcome, its reality and four steps, and what joins them. */
function store() {
  const records = []
  for (let i = 0; i < CHARTS; i++) {
    const id = `chart_${i}`
    const meta = { chartId: id, createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z" }
    const add = (name, entityType, observations, metadata = meta) => records.push({ type: "entity", name, entityType, observations, metadata })
    add(`${id}_chart`, "structural_tension_chart", ["Chart"], { ...meta, github: { owner: "jgwill", repo: "Miadi", issue: i + 1 }, kept: { by: "the test", i } })
    add(`${id}_desired_outcome`, "desired_outcome", [`Outcome ${i}`])
    add(`${id}_current_reality`, "current_reality", [`Reality ${i}`])
    records.push({ type: "relation", from: `${id}_chart`, to: `${id}_desired_outcome`, relationType: "contains", metadata: { createdAt: meta.createdAt } })
    records.push({ type: "relation", from: `${id}_chart`, to: `${id}_current_reality`, relationType: "contains", metadata: { createdAt: meta.createdAt } })
    add(`${id}_action_1`, "action_step", ["Step"], { ...meta, completionStatus: false })
    records.push({ type: "relation", from: `${id}_chart`, to: `${id}_action_1`, relationType: "contains", metadata: { createdAt: meta.createdAt } })
    records.push({ type: "relation", from: `${id}_action_1`, to: `${id}_desired_outcome`, relationType: "advances_toward", metadata: { createdAt: meta.createdAt } })
  }
  return records
}

test("one line on a chart of a large store takes little of the processor, and every other record stays as it was", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "issue-chart-write-"))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, "charts.jsonl")
  const before = store()
  writeFileSync(file, `${before.map((record) => JSON.stringify(record)).join("\n")}\n`)

  const start = process.cpuUsage()
  await new KnowledgeGraphManager(file).updateCurrentReality("chart_500", ["A line of the test."])
  const spent = process.cpuUsage(start)
  const seconds = (spent.user + spent.system) / 1e6

  const after = readFileSync(file, "utf8").trim().split("\n").map((line) => JSON.parse(line))
  assert.equal(after.length, before.length)
  const changed = after.filter((record, i) => JSON.stringify(record) !== JSON.stringify(before[i])).map((record) => record.name)
  assert.ok(changed.includes("chart_500_current_reality"))
  assert.deepEqual(changed.filter((name) => !name?.startsWith("chart_500_")), [])
  assert.ok(seconds < 2, `the write of ${before.length} records took ${seconds.toFixed(1)} s of processor`)
})
