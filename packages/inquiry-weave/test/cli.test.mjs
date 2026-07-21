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

test("relate --dry-run writes nothing and shows projected plan", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeArtefact(roots.inquiryRoot, "ep126-x", {
    files: { "00-explore.md": "notes" },
    hch: { "issue_245.env": EP126_ENV },
  })
  await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")

  const result = await run(
    ["relate", "--artefact", "ep126-x", "--episode", "126", "--dry-run"],
    { roots },
  )
  assert.equal(result.code, 0, result.stderr)
  // Output shows the projected plan
  assert.match(result.stdout, /would relate: ep126-x/)
  assert.match(result.stdout, /miadisabelle\/Etuaptmumk-RSM#245/)
  // Zero filesystem writes: no weave files created
  assert.ok(!existsSync(join(roots.chronicleRoot, "2026-07-13-episode-126-mila", "inquiry", "weave.yaml")))
  assert.ok(!existsSync(join(roots.inquiryRoot, "ep126-x", ".weave.yaml")))
  assert.ok(!existsSync(join(roots.inquiryRoot, "ep126-x", "AGENTS.md")))
})

test("inquire --dry-run writes nothing and shows projected plan", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const lib = await makeFakeIssueLib(roots.base, { issueNumber: 99 })
  await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")

  const result = await run(
    ["inquire", "--episode", "126", "--slug", "dry-probe", "--dry-run"],
    { roots, env: { INQUIRY_WEAVE_ISSUE_LIB: lib } },
  )
  assert.equal(result.code, 0, result.stderr)
  // Output shows the projected plan
  assert.match(result.stdout, /would create vessel/)
  assert.match(result.stdout, /would weave/)
  // Zero filesystem writes: no vessel directory created
  const vestibule = (await readdir(roots.inquiryRoot)).find((name) =>
    name.startsWith("ep126-dry-probe-"),
  )
  assert.ok(!vestibule, `unexpected vessel directory created: ${vestibule}`)
  // Zero GitHub calls: no issue created even though lib was provided without --no-issue
  // (verified by the fact that the fake lib writes .hch — that directory must not exist)
})

test("inquire --dry-run never calls createIssue even without --no-issue", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  // Supply a fake lib that would succeed — it must never be called during dry-run.
  const lib = await makeFakeIssueLib(roots.base, { issueNumber: 42 })
  await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")

  const result = await run(
    ["inquire", "--episode", "126", "--slug", "no-github-call", "--dry-run"],
    { roots, env: { INQUIRY_WEAVE_ISSUE_LIB: lib } },
  )
  assert.equal(result.code, 0, result.stderr)
  // If createIssue was called, the fake lib would write .hch inside the vessel dir.
  // Since the vessel dir is never created in dry-run, there can be no .hch.
  // But to confirm the issue lib was truly never invoked, check for no hch files
  // anywhere under the inquiry root.
  const allFiles = existsSync(roots.inquiryRoot)
    ? (await readdir(roots.inquiryRoot))
    : []
  assert.equal(allFiles.length, 0, `unexpected entries in inquiry root: ${allFiles.join(", ")}`)
})

test("promote --dry-run --new-episode writes nothing and shows projected plan", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeArtefact(roots.inquiryRoot, "ep130-y", { files: { "00-a.md": "x" } })
  await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-130-existing")

  const result = await run(
    ["promote", "--artefact", "ep130-y", "--new-episode", "fresh-slug", "--title", "Fresh", "--dry-run"],
    { roots },
  )
  assert.equal(result.code, 0, result.stderr)
  // Output shows the projected plan
  assert.match(result.stdout, /would scaffold episode/)
  assert.match(result.stdout, /would promote/)
  assert.match(result.stdout, /dry-run: ep130-y/)
  // Zero filesystem writes: no new episode directory created
  const dirs = await readdir(roots.chronicleRoot)
  const created = dirs.find((name) => name.includes("episode-131-fresh-slug"))
  assert.ok(!created, `unexpected episode directory created: ${created}`)
  // No weave files written to artefact
  assert.ok(!existsSync(join(roots.inquiryRoot, "ep130-y", ".weave.yaml")))
})

test("sync --dry-run refuses an unrelated artefact+episode, mirroring live sync", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeArtefact(roots.inquiryRoot, "lonely", { files: { "00-a.md": "x" } })
  const episodeDir = await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-007-solo")

  // Never related. Live sync refuses; dry-run must refuse identically, not preview.
  const dry = await run(["sync", "--artefact", "lonely", "--episode", "7", "--dry-run"], { roots })
  assert.equal(dry.code, 1, dry.stdout)
  assert.match(dry.stderr, /not related/)
  assert.ok(!existsSync(join(episodeDir, "inquiry", "lonely")))

  // Same command without --dry-run also refuses — parity proven.
  const live = await run(["sync", "--artefact", "lonely", "--episode", "7"], { roots })
  assert.equal(live.code, 1)
  assert.match(live.stderr, /not related/)
})

test("promote --dry-run --episode <existing> previews without persisting the relation", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeArtefact(roots.inquiryRoot, "ep140-z", { files: { "00-a.md": "x" } })
  const episodeDir = await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-140-target")

  // promote must still preview even though the relation is not yet persisted (allowUnrelated).
  const result = await run(
    ["promote", "--artefact", "ep140-z", "--episode", "140", "--dry-run"],
    { roots },
  )
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stdout, /would promote/)
  assert.match(result.stdout, /dry-run: ep140-z/)
  assert.ok(!existsSync(join(roots.inquiryRoot, "ep140-z", ".weave.yaml")))
  assert.ok(!existsSync(join(episodeDir, "inquiry", "ep140-z")))
})
