import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { closingIsProven, proofWithoutHost, proveEpisodeClosing, refusePoisonedWheel, RefusedWheelError, withoutHost } from "../dist/closing.js"
import { episodeDoorStatus, statusForVisitor } from "../dist/mint.js"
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

// ── The proof without the host (jgwill/Miadi#1361) ──────────────────────────

/** Any URL, any network address, any absolute path. A route of the door (`POST /api/…`) is not a path of the host. */
const HOST = /[a-z][a-z0-9+.-]*:\/\/|\blocalhost\b|\.ts\.net|\b\d{1,3}(?:\.\d{1,3}){3}\b|::1|(?<![\w.])\/(?!api\/)[\w.@-]+\//i

test("a visitor reads each stage and its state, and nothing about the host, whatever the stages say", async (t) => {
  const repos = await makeChronicleRepos()
  const proven = "2026-09-04-episode-041-proven"
  const bare = "2026-09-04-episode-042-bare"
  const wheel = await makeWheel({ nodes: [chronicleCard(proven)] })
  t.after(async () => {
    await wheel.close()
    await repos.cleanup()
  })
  for (const name of [proven, bare]) {
    await mkdir(join(repos.chronicleRoot, name), { recursive: true })
    await writeFile(join(repos.chronicleRoot, name, "episode.yaml"), `episode: ${name.slice(19, 22)}\ntitle: ${name}\n`)
  }
  await writeFile(join(repos.chronicleRoot, proven, ".mw-registration.json"), JSON.stringify({ state: "registered", url: wheel.url }))
  git(repos.gitRoot, "add", join(repos.chronicleRoot, proven))
  git(repos.gitRoot, "commit", "-q", "-m", "ep41: moved from /srv/old/place on 10.1.2.3, see https://example.org/x")

  const asked = [
    { name: proven, wheelUrl: wheel.url },
    { name: bare, wheelUrl: wheel.url },
    { name: proven, wheelUrl: "http://127.0.0.1:9" }, // nobody answers there
    { name: "2026-09-04-episode-043-gone", wheelUrl: wheel.url, missing: true },
  ]
  for (const { name, wheelUrl, missing } of asked) {
    const context = { chronicleRoot: repos.chronicleRoot, gitRoot: repos.gitRoot, inquiryRoot: repos.chronicleRoot, wheelUrl }
    const whole = missing
      ? {
          ...(await proveEpisodeClosing(context, name)),
          identity: { name, dir: join(repos.chronicleRoot, name), path: name },
          manifest: { present: false },
          ok: false,
        }
      : await episodeDoorStatus(context, name)
    assert.match(JSON.stringify(whole), HOST, `${name}: the whole proof describes the host, for a reader on it`)
    const visitor = statusForVisitor(whole)
    assert.doesNotMatch(JSON.stringify(visitor), HOST, `${name} at ${wheelUrl}`)
    assert.deepEqual(visitor.closing.map((s) => [s.stage, s.state]), whole.closing.map((s) => [s.stage, s.state]))
    assert.deepEqual(Object.keys(visitor.closing[0]), ["stage", "state", "observed"])
    assert.equal(visitor.ok, whole.ok)
    assert.equal("dir" in visitor.identity, false)
    assert.ok(visitor.owedActions.every((action) => action.startsWith("POST /api/")))
  }
})

test("what was observed stays readable once the host is out of it", () => {
  const folder = "2026-09-04-episode-044-read"
  const said = (stage, observed) => proofWithoutHost([{ stage, state: "proven", probe: "x", observed }])[0].observed
  assert.equal(said("created", `/srv/x/chronicle/${folder}/episode.yaml`), `${folder}/episode.yaml`)
  assert.equal(said("committed", "250b95f1 ep44: the /api/chronicle/episodes door, at 02:52:01, and/or 1.2.3"), "250b95f1 ep44: the /api/chronicle/episodes door, at 02:52:01, and/or 1.2.3")
  assert.equal(said("registered", `HTTP 200 from http://100.64.0.9:8040/api/nodes/chronicle:${folder}`), "HTTP 200 from the chronicle wheel")
  assert.equal(said("registered", "wheel unreachable at http://100.64.0.9:8040/x: connect ECONNREFUSED 100.64.0.9:8040"), "the chronicle wheel did not answer")
  assert.equal(said("receipt-verified", "receipt state=registered url=http://127.0.0.1:8040"), "receipt state=registered url=the chronicle wheel")
  for (const text of ["ENOENT: open '/home/someone/x/y.yaml'", "connect ::1:8040", "[fd7a:115c::1]:80", "wheel.tail0.ts.net:8040", "localhost:3335", "~/work/x", "ssh://a@b/srv/git"]) {
    assert.doesNotMatch(withoutHost(text), HOST, text)
    assert.doesNotMatch(withoutHost(text), /fd7a|tail0|someone|~\//, text)
  }
})
