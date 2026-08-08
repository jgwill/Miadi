import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { runCli } from "../dist/cli.js"
import { captureStream, makeArtefact, makeEpisode, makeRoots } from "./fixtures.mjs"

// A port nothing listens on — the wheel check must degrade to could-not-look,
// deterministically, without ever consulting a live wheel from the tests.
const NO_WHEEL = "http://127.0.0.1:9"

function run(argv, { roots, env = {} } = {}) {
  const stdout = captureStream()
  const stderr = captureStream()
  const fullEnv = {
    MIADI_INQUIRY_ROOT: roots.inquiryRoot,
    MIADI_CHRONICLE_ROOT: roots.chronicleRoot,
    MIADI_INQUIRY_REPO: "fake/repo",
    MW_API_URL: NO_WHEEL,
    ...env,
  }
  return runCli(argv, { env: fullEnv, stdout, stderr }).then((code) => ({
    code,
    stdout: stdout.text,
    stderr: stderr.text,
  }))
}

const EPISODE_NAME = "2026-07-13-episode-126-mila"

async function weaveEpisode(roots, { artefact = "ep126-x", issue } = {}) {
  const episodeDir = await makeEpisode(roots.chronicleRoot, EPISODE_NAME)
  await mkdir(join(episodeDir, "inquiry"), { recursive: true })
  const lines = [
    "weave: 1",
    "episode:",
    "  number: 126",
    `  path: ${EPISODE_NAME}`,
    "inquiries:",
    `  - artefact: ${artefact}`,
    ...(issue ? [`    issue: "${issue}"`] : []),
    "    related_at: 2026-07-15T00:00:00.000Z",
  ]
  await writeFile(join(episodeDir, "inquiry", "weave.yaml"), `${lines.join("\n")}\n`)
  return episodeDir
}

test("doctor names a vessel that never grew (vessel-only), ignoring .hch", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeArtefact(roots.inquiryRoot, "ep126-x", {
    files: { "AGENTS.md": "back-link", ".weave.yaml": "weave: 1\nartefact: ep126-x\nepisodes: []\n" },
    hch: { "issue_1.env": "issue_id=1" },
  })
  await weaveEpisode(roots)

  const result = await run(["doctor", "--episode", "126"], { roots })
  assert.equal(result.code, 1, result.stderr)
  assert.match(result.stdout, /debt: vessel-only — .*never grew/)
  // Grown vessels carry no vessel-only debt.
  await writeFile(join(roots.inquiryRoot, "ep126-x", "00-findings.md"), "grown")
  const grown = await run(["doctor", "--episode", "126"], { roots })
  assert.doesNotMatch(grown.stdout, /vessel-only/)
})

test("doctor states the consequence of a missing issue anchor", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeArtefact(roots.inquiryRoot, "ep126-x", { files: { "00-a.md": "content" } })
  await weaveEpisode(roots)

  const result = await run(["doctor", "--episode", "126"], { roots })
  assert.equal(result.code, 1)
  assert.match(
    result.stdout,
    /debt: no-issue-anchor — no issue woven — the weave cannot be voiced back and an issue-keyed surface cannot address it/,
  )
})

test("doctor with a woven issue carries no no-issue-anchor debt", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeArtefact(roots.inquiryRoot, "ep126-x", { files: { "00-a.md": "content" } })
  await weaveEpisode(roots, { issue: "fake/repo#245" })

  const result = await run(["doctor", "--episode", "126"], { roots })
  assert.doesNotMatch(result.stdout, /no-issue-anchor/)
})

test("doctor --json emits {weaves:[{id, episode, artefact, debts:[{kind, detail}]}]}", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeArtefact(roots.inquiryRoot, "ep126-x", {
    files: { "AGENTS.md": "back-link" },
  })
  await weaveEpisode(roots)

  const result = await run(["doctor", "--episode", "126", "--json"], { roots })
  assert.equal(result.code, 1)
  const payload = JSON.parse(result.stdout)
  assert.equal(Array.isArray(payload.weaves), true)
  assert.equal(payload.weaves.length, 1)
  const weave = payload.weaves[0]
  assert.equal(weave.id, `inquiry-weave:${EPISODE_NAME}:ep126-x`)
  assert.equal(weave.episode, EPISODE_NAME)
  assert.equal(weave.artefact, "ep126-x")
  assert.equal(Array.isArray(weave.debts), true)
  for (const debt of weave.debts) {
    assert.equal(typeof debt.kind, "string")
    assert.equal(typeof debt.detail, "string")
  }
  const kinds = weave.debts.map((debt) => debt.kind)
  assert.ok(kinds.includes("vessel-only"))
  assert.ok(kinds.includes("never-synced"))
  assert.ok(kinds.includes("no-issue-anchor"))
  // The wheel was unreachable: that check alone degrades, the run still lands.
  assert.ok(kinds.includes("could-not-look"))
})

test("doctor reports artefact-missing when the vessel is absent on this host", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await weaveEpisode(roots, { artefact: "ep126-ghost" })

  const result = await run(["doctor", "--episode", "126"], { roots })
  assert.equal(result.code, 1)
  assert.match(result.stdout, /debt: artefact-missing — .*ep126-ghost does not exist on this host/)
})

test("doctor reports episode-ahead when the episode copy holds files the vessel lacks", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeArtefact(roots.inquiryRoot, "ep126-x", { files: { "00-a.md": "content" } })
  const episodeDir = await weaveEpisode(roots)
  const copyDir = join(episodeDir, "inquiry", "ep126-x")
  await mkdir(join(copyDir, ".hch"), { recursive: true })
  await writeFile(join(copyDir, "00-a.md"), "content")
  await writeFile(join(copyDir, "written-into-the-copy.md"), "sync inversion")
  await writeFile(join(copyDir, ".hch", "issue_9.env"), "ignored")

  const result = await run(["doctor", "--episode", "126"], { roots })
  assert.equal(result.code, 1)
  assert.match(result.stdout, /debt: episode-ahead — episode copy holds 1 file\(s\) the vessel lacks: written-into-the-copy\.md/)
  assert.doesNotMatch(result.stdout, /issue_9\.env/)
})

test("doctor --all sweeps the chronicle root; an unreadable root exits 2", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeArtefact(roots.inquiryRoot, "ep126-x", { files: { "00-a.md": "content" } })
  await weaveEpisode(roots)
  await makeEpisode(roots.chronicleRoot, "2026-07-14-episode-127-unwoven")

  const swept = await run(["doctor", "--all"], { roots })
  assert.equal(swept.code, 1)
  assert.match(swept.stdout, /1 weave\(s\) examined/)

  const badRoot = await run(["doctor", "--all"], {
    roots,
    env: { MIADI_CHRONICLE_ROOT: join(roots.base, "no-such-root") },
  })
  assert.equal(badRoot.code, 2)
  assert.match(badRoot.stderr, /chronicle root unreadable/)
})

test("doctor needs exactly one of --episode or --all (exit 2)", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const neither = await run(["doctor"], { roots })
  assert.equal(neither.code, 2)
  assert.match(neither.stderr, /exactly one of --episode or --all/)
  const both = await run(["doctor", "--episode", "126", "--all"], { roots })
  assert.equal(both.code, 2)
})
