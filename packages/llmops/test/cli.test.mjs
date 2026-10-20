import test from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"

const CLI = fileURLToPath(new URL("../dist/cli.js", import.meta.url))
const run = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8" })

test("llmops address prints one JSON line per address and exits 1 when one names nothing", () => {
  const ok = run("address", "miadi-score:eng/faithfulness")
  assert.equal(ok.status, 0)
  assert.equal(JSON.parse(ok.stdout).canonical, "miadi-tracing:eng/score-config/faithfulness")
  const mixed = run("address", "miadi-trace:ceremony/abc", "trace:abc")
  assert.equal(mixed.status, 1)
  assert.equal(mixed.stdout.trim().split("\n").length, 2)
})

test("llmops rehydrate resolves a mission with a domain", () => {
  const r = run("rehydrate", "--domain", "ceremony", "--mission", "miadiRun-x.v2")
  assert.equal(r.status, 0)
  assert.equal(JSON.parse(r.stdout).rehydrate_with, "miadi-tracing:ceremony/prompt/miadiRun-x@2")
})

test("llmops without a command prints its usage and exits 2", () => {
  assert.equal(run().status, 2)
})
