import { test } from "node:test"
import assert from "node:assert/strict"
import { readdir, readFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { join } from "node:path"
import { runCli } from "../dist/cli.js"
import {
  captureStream,
  EP126_ENV,
  makeArtefact,
  makeEpisode,
  makeFakeIssueLib,
  makeRoots,
} from "./fixtures.mjs"

function run(argv, { roots, env = {} } = {}) {
  const stdout = captureStream()
  const stderr = captureStream()
  const fullEnv = {
    MIADI_INQUIRY_ROOT: roots.inquiryRoot,
    MIADI_CHRONICLE_ROOT: roots.chronicleRoot,
    MIADI_INQUIRY_REPO: "fake/repo",
    ...env,
  }
  return runCli(argv, { env: fullEnv, stdout, stderr }).then((code) => ({
    code,
    stdout: stdout.text,
    stderr: stderr.text,
  }))
}

test("relate seeds the issue from legacy .hch and writes both weave files", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeArtefact(roots.inquiryRoot, "ep126-x", {
    files: { "00-explore.md": "notes" },
    hch: { "issue_245.env": EP126_ENV },
  })
  const episodeDir = await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")

  const result = await run(["relate", "--artefact", "ep126-x", "--episode", "126"], { roots })
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stdout, /miadisabelle\/Etuaptmumk-RSM#245/)
  assert.match(result.stdout, /legacy-hch/)
  assert.ok(existsSync(join(episodeDir, "inquiry", "weave.yaml")))
  assert.ok(existsSync(join(roots.inquiryRoot, "ep126-x", ".weave.yaml")))
  const agents = await readFile(join(roots.inquiryRoot, "ep126-x", "AGENTS.md"), "utf8")
  assert.ok(agents.includes(episodeDir))
  assert.ok(agents.includes("related issue miadisabelle/Etuaptmumk-RSM#245"))

  // Idempotent: second run appends nothing new to AGENTS.md.
  const again = await run(["relate", "--artefact", "ep126-x", "--episode", "126"], { roots })
  assert.equal(again.code, 0)
  assert.equal(await readFile(join(roots.inquiryRoot, "ep126-x", "AGENTS.md"), "utf8"), agents)
})

test("relate with unknown artefact exits 2", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")
  const result = await run(["relate", "--artefact", "ghost", "--episode", "126"], { roots })
  assert.equal(result.code, 2)
  assert.match(result.stderr, /artefact not found/)
})

test("promote --new-episode scaffolds, relates and syncs", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeArtefact(roots.inquiryRoot, "ep130-y", { files: { "00-a.md": "x" } })
  await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-130-existing")

  const result = await run(
    ["promote", "--artefact", "ep130-y", "--new-episode", "fresh-slug", "--title", "Fresh"],
    { roots },
  )
  assert.equal(result.code, 0, result.stderr)
  const dirs = await readdir(roots.chronicleRoot)
  const created = dirs.find((name) => name.includes("episode-131-fresh-slug"))
  assert.ok(created, `expected scaffolded episode in ${dirs.join(", ")}`)
  assert.ok(existsSync(join(roots.chronicleRoot, created, "inquiry", "ep130-y", "00-a.md")))
  assert.ok(existsSync(join(roots.chronicleRoot, created, "episode.yaml")))
})

test("inquire creates an EMPTY vessel + issue + relation (mystery boundary)", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const lib = await makeFakeIssueLib(roots.base, { issueNumber: 77 })
  await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")

  const result = await run(
    ["inquire", "--episode", "126", "--slug", "new-question"],
    { roots, env: { INQUIRY_WEAVE_ISSUE_LIB: lib } },
  )
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stdout, /fake\/repo#77/)

  const vesselName = (await readdir(roots.inquiryRoot)).find((name) =>
    name.startsWith("ep126-new-question-"),
  )
  assert.ok(vesselName)
  assert.match(vesselName, /^ep126-new-question-\d{6}-[0-9a-f-]{36}$/)

  // Mystery boundary as an executable test: relation metadata only, zero content files.
  const entries = (await readdir(join(roots.inquiryRoot, vesselName))).sort()
  assert.deepEqual(entries, [".hch", ".weave.yaml", "AGENTS.md"])
})

test("inquire --no-issue creates only the vessel and relation", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")
  const result = await run(
    ["inquire", "--episode", "126", "--slug", "quiet", "--no-issue"],
    { roots, env: { INQUIRY_WEAVE_ISSUE_LIB: "/nonexistent" } },
  )
  assert.equal(result.code, 0, result.stderr)
  const vesselName = (await readdir(roots.inquiryRoot)).find((name) =>
    name.startsWith("ep126-quiet-"),
  )
  const entries = (await readdir(join(roots.inquiryRoot, vesselName))).sort()
  assert.deepEqual(entries, [".weave.yaml", "AGENTS.md"])
  assert.match(result.stdout, /none woven/)
})

test("inquire with a missing issue lib exits 1 with remediation", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")
  const result = await run(
    ["inquire", "--episode", "126", "--slug", "doomed"],
    { roots, env: { INQUIRY_WEAVE_ISSUE_LIB: "/nonexistent/fn.sh" } },
  )
  assert.equal(result.code, 1)
  assert.match(result.stderr, /fn_github_issue\.sh not found/)
})

test("sync --episode with several inquiries requires --all", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeArtefact(roots.inquiryRoot, "a-one", { files: { "a.md": "1" } })
  await makeArtefact(roots.inquiryRoot, "a-two", { files: { "b.md": "2" } })
  const episodeDir = await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-005-multi")
  for (const name of ["a-one", "a-two"]) {
    const related = await run(["relate", "--artefact", name, "--episode", "5"], { roots })
    assert.equal(related.code, 0, related.stderr)
  }
  const withoutAll = await run(["sync", "--episode", "5"], { roots })
  assert.equal(withoutAll.code, 2)
  assert.match(withoutAll.stderr, /--all/)

  const withAll = await run(["sync", "--episode", "5", "--all"], { roots })
  assert.equal(withAll.code, 0, withAll.stderr)
  assert.ok(existsSync(join(episodeDir, "inquiry", "a-one", "a.md")))
  assert.ok(existsSync(join(episodeDir, "inquiry", "a-two", "b.md")))
})

test("status --episode --json reports identities, freshness and episode.yaml warning", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeArtefact(roots.inquiryRoot, "ep126-x", {
    files: { "00-explore.md": "notes" },
    hch: { "issue_245.env": EP126_ENV },
  })
  await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila", {
    episodeYaml: "episode: 126\ntitle: Mila\nissue_anchors: []\n",
  })
  await run(["relate", "--artefact", "ep126-x", "--episode", "126"], { roots })
  await run(["sync", "--artefact", "ep126-x", "--episode", "126"], { roots })

  const result = await run(["status", "--episode", "126", "--json"], { roots })
  assert.equal(result.code, 0, result.stderr)
  const report = JSON.parse(result.stdout)
  assert.equal(report.kind, "episode")
  assert.equal(report.inquiries[0].issue, "miadisabelle/Etuaptmumk-RSM#245")
  assert.equal(report.inquiries[0].freshness, "in-sync")
  assert.ok(report.warnings.some((warning) => warning.includes("issue_anchors")))
})

test("status --artefact reports related episodes", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeArtefact(roots.inquiryRoot, "ep126-x", { files: { "00.md": "n" } })
  await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")
  await run(["relate", "--artefact", "ep126-x", "--episode", "126"], { roots })
  const result = await run(["status", "--artefact", "ep126-x"], { roots })
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stdout, /2026-07-13-episode-126-mila/)
  assert.match(result.stdout, /never-synced/)
})

test("usage errors exit 2 and --help exits 0", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const unknown = await run(["frobnicate"], { roots })
  assert.equal(unknown.code, 2)
  const missing = await run(["relate"], { roots })
  assert.equal(missing.code, 2)
  const help = await run(["--help"], { roots })
  assert.equal(help.code, 0)
  assert.match(help.stdout, /never generates inquiry content/)
})
