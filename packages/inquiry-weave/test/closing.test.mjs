import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { closingIsProven, proveEpisodeClosing, refusePoisonedWheel, RefusedWheelError } from "../dist/closing.js"
import { chronicleCard, git, makeChronicleRepos, makeWheel } from "./door-fixtures.mjs"

test("refusePoisonedWheel names the retired host", () => {
  assert.throws(() => refusePoisonedWheel("https://mw.tail3b11eb.ts.net"), RefusedWheelError)
  assert.doesNotThrow(() => refusePoisonedWheel("http://127.0.0.1:8040"))
})

test("five stages: created on disk, uncommitted, unregistered, no receipt", async (t) => {
  const repos = await makeChronicleRepos()
  const wheel = await makeWheel()
  t.after(async () => {
    await wheel.close()
    await repos.cleanup()
  })
  const name = "2026-09-04-episode-030-quiet"
  await mkdir(join(repos.chronicleRoot, name), { recursive: true })
  await writeFile(join(repos.chronicleRoot, name, "episode.yaml"), "episode: 30\n")
  const report = await proveEpisodeClosing({ chronicleRoot: repos.chronicleRoot, gitRoot: repos.gitRoot, wheelUrl: wheel.url }, name)
  assert.deepEqual(report.closing.map((s) => [s.stage, s.state]), [
    ["created", "proven"],
    ["committed", "owed"],
    ["pushed", "owed"],
    ["registered", "failed"],
    ["receipt-verified", "failed"],
  ])
  assert.deepEqual(report.drift, ["UNCOMMITTED-VESSEL"])
  assert.match(report.closing[4].observed, /born invisible/)
  assert.equal(closingIsProven(report), false)
  assert.ok(report.owedActions.includes(`POST /api/chronicle/episodes/${name}/land`))
  assert.ok(report.owedActions.includes(`POST /api/chronicle/episodes/${name}/register`))
})

test("GHOST-NODE, LYING-RECEIPT, PENDING-RECEIPT and a proven vessel are told apart", async (t) => {
  const repos = await makeChronicleRepos()
  const ghost = "2026-09-04-episode-031-ghost"
  const lying = "2026-09-04-episode-032-lying"
  const pending = "2026-09-04-episode-033-pending"
  const proven = "2026-09-04-episode-034-proven"
  const wheel = await makeWheel({ nodes: [chronicleCard(ghost), chronicleCard(proven)] })
  t.after(async () => {
    await wheel.close()
    await repos.cleanup()
  })
  const config = { chronicleRoot: repos.chronicleRoot, gitRoot: repos.gitRoot, wheelUrl: wheel.url }

  const ghostReport = await proveEpisodeClosing(config, ghost)
  assert.equal(ghostReport.closing[0].state, "failed")
  assert.ok(ghostReport.drift.includes("GHOST-NODE"))

  for (const [name, receipt] of [
    [lying, { state: "registered", node_id: `chronicle:${lying}`, url: wheel.url }],
    [pending, { state: "pending", node_id: `chronicle:${pending}`, url: wheel.url, error: "wheel down" }],
    [proven, { state: "registered", node_id: `chronicle:${proven}`, url: wheel.url }],
  ]) {
    await mkdir(join(repos.chronicleRoot, name), { recursive: true })
    await writeFile(join(repos.chronicleRoot, name, "episode.yaml"), "episode: 0\n")
    await writeFile(join(repos.chronicleRoot, name, ".mw-registration.json"), JSON.stringify(receipt))
    git(repos.gitRoot, "add", "--", `miadi-chronicle/${name}`)
    git(repos.gitRoot, "commit", "-q", "-m", name)
  }
  git(repos.gitRoot, "push", "-q", "origin", "main")

  const lyingReport = await proveEpisodeClosing(config, lying)
  assert.ok(lyingReport.drift.includes("LYING-RECEIPT"), lyingReport.drift.join(","))
  const pendingReport = await proveEpisodeClosing(config, pending)
  assert.ok(pendingReport.drift.includes("PENDING-RECEIPT"))
  const provenReport = await proveEpisodeClosing(config, proven)
  assert.equal(closingIsProven(provenReport), true, JSON.stringify(provenReport.closing))
  assert.deepEqual(provenReport.drift, [])
  assert.deepEqual(provenReport.owedActions, [])
})
