/**
 * Unit tests for lib/tide-missions.ts: /missions and the /tide cockpit link each other.
 *
 *   node tests/tide-missions.test.mjs
 *
 * Ref: jgwill/Miadi#868
 */

import { execSync } from "node:child_process"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-tide-missions-test-"))
execSync(`npx tsc lib/tide-missions.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`, {
  cwd: repoRoot,
  stdio: "inherit",
})
writeFileSync(join(outDir, "package.json"), '{"type":"module"}')
const { missionsBySession, tideHref, missionHref, readMissionsQuery } = await import(pathToFileURL(join(outDir, "tide-missions.js")).href)

let passed = 0
function test(name, fn) {
  fn()
  passed++
  console.log(`  ok ${name}`)
}

const mission = (id, status, sessions, source = "miadi-run") => ({ id, source, title: `title ${id}`, status, sessions })

test("a session's missions are found by its tmux name, running first", () => {
  const index = missionsBySession([
    mission("a", "completed", [{ id: "s1", how: "launched", tmux: "t8-missions" }]),
    mission("b", "running", [{ id: "s2", how: "given", tmux: "t8-missions" }, { id: "s3", how: "fork-of", tmux: "t2" }]),
    mission("c", "draft", [{ id: "s4", how: "received", tmux: null }]),
  ])
  assert.deepEqual(index["t8-missions"].map((m) => m.id), ["b", "a"])
  assert.deepEqual(index.t2, [{ id: "b", source: "miadi-run", title: "title b", status: "running", how: "fork-of" }])
  assert.equal(Object.keys(index).length, 2)
})

test("two sessions of one mission under one name list it once", () => {
  const index = missionsBySession([mission("a", "running", [{ id: "s1", how: "launched", tmux: "t8" }, { id: "s2", how: "named-after", tmux: "t8" }])])
  assert.equal(index.t8.length, 1)
})

test("one id from two sources is two missions", () => {
  const index = missionsBySession([mission("m1", "running", [{ id: "s", how: "x", tmux: "t" }]), mission("m1", "draft", [{ id: "s", how: "x", tmux: "t" }], "connector")])
  assert.equal(index.t.length, 2)
})

test("the cockpit link is the grammar its arrival reads, full screen, and fresh only after a resume", () => {
  assert.equal(tideHref({ tmux_session: "t8-missions", pane_id: "%133" }), "/tide?mux=tmux&session=t8-missions&pane=%25133&full=1")
  assert.equal(tideHref({ tmux_session: "t8", pane_id: "%201" }, { fresh: true }), "/tide?mux=tmux&session=t8&pane=%25201&full=1&fresh=1")
  assert.equal(tideHref({ tmux_session: "a b" }), "/tide?mux=tmux&session=a+b&full=1")
  const q = new URL(tideHref({ tmux_session: "t8", pane_id: "%7" }), "http://x").searchParams
  assert.equal(q.get("pane"), "%7")
})

test("the way back opens one mission, and /missions reads it with the search words", () => {
  assert.equal(missionHref("miadiRun-2610121041-pde"), "/missions?mission=miadiRun-2610121041-pde")
  assert.deepEqual(readMissionsQuery(new URLSearchParams("mission=m1&q=t8")), { mission: "m1", query: "t8" })
  assert.deepEqual(readMissionsQuery(new URLSearchParams("")), { mission: null, query: "" })
})

console.log(`tide-missions: ${passed} passed`)
