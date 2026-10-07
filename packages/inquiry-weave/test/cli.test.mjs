import { test } from "node:test"
import assert from "node:assert/strict"
import { readdir, readFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { join } from "node:path"
import { runCli } from "../dist/cli.js"
import {
  captureStream,
  makeArtefact,
  makeEpisode,
  makeFakeGh,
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

test("relate records an explicit issue and writes both weave files", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeArtefact(roots.inquiryRoot, "ep126-x", { files: { "00-explore.md": "notes" } })
  const episodeDir = await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")

  const result = await run([
    "relate", "--artefact", "ep126-x", "--episode", "126",
    "--issue", "miadisabelle/Etuaptmumk-RSM#245",
  ], { roots })
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stdout, /miadisabelle\/Etuaptmumk-RSM#245/)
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
  const gh = await makeFakeGh(roots.base, { issueNumber: 77 })
  await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")

  const result = await run(
    ["inquire", "--episode", "126", "--slug", "new-question"],
    { roots, env: { INQUIRY_WEAVE_GH_BIN: gh } },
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
  assert.deepEqual(entries, [".weave.yaml", "AGENTS.md"])
})

test("inquire creates an issue from an existing artefact and weaves it", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const artefactDir = await makeArtefact(roots.inquiryRoot, "existing-inquiry", {
    files: { "inquiry.md": "# Existing inquiry\n\nSubstance." },
  })
  const gh = await makeFakeGh(roots.base, { issueNumber: 78 })
  await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")

  const result = await run(
    ["inquire", "--episode", "126", "--artefact", artefactDir],
    { roots, env: { INQUIRY_WEAVE_GH_BIN: gh } },
  )
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stdout, /fake\/repo#78/)
  const prefixedDir = join(roots.inquiryRoot, "ep126-existing-inquiry")
  assert.match(result.stdout, /renamed artefact/)
  assert.ok(!existsSync(artefactDir))
  assert.ok(existsSync(join(prefixedDir, "inquiry.md")))
  assert.ok(existsSync(join(prefixedDir, ".weave.yaml")))
  assert.ok(existsSync(join(roots.chronicleRoot, "2026-07-13-episode-126-mila", "inquiry", "weave.yaml")))
})

test("inquire can create issue, artefact, and episode together", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const gh = await makeFakeGh(roots.base, { issueNumber: 79 })

  const result = await run(
    ["inquire", "--new-episode", "fresh-episode", "--slug", "fresh-inquiry"],
    { roots, env: { INQUIRY_WEAVE_GH_BIN: gh } },
  )
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stdout, /scaffolded episode/)
  assert.match(result.stdout, /fake\/repo#79/)
  const episodes = await readdir(roots.chronicleRoot)
  assert.ok(episodes.some((name) => name.includes("episode-001-fresh-episode")))
  const episodeName = episodes.find((name) => name.includes("episode-001-fresh-episode"))
  const manifest = await readFile(join(roots.chronicleRoot, episodeName, "episode.yaml"), "utf8")
  assert.match(manifest, /issue_anchors:\n  - fake\/repo#79/)
  const artefacts = await readdir(roots.inquiryRoot)
  assert.ok(artefacts.some((name) => name.startsWith("ep1-fresh-inquiry-")))
})

test("issue creates an artefact's issue and records it in .weave.yaml, with no episode (jgwill/Miadi#722)", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const artefactDir = await makeArtefact(roots.inquiryRoot, "a-question", {
    files: { "AGENTS.md": "agent notes", "notes.md": "# A question\n\nSubstance." },
  })
  const gh = await makeFakeGh(roots.base, { issueNumber: 270 })

  const result = await run(["issue", "--artefact", "a-question"], { roots, env: { INQUIRY_WEAVE_GH_BIN: gh } })
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stdout, /created: fake\/repo#270/)
  const weave = await readFile(join(artefactDir, ".weave.yaml"), "utf8")
  assert.match(weave, /issue: fake\/repo#270/)
  assert.match(weave, /issue_url: https:\/\/github.com\/fake\/repo\/issues\/270/)
  assert.match(weave, /episodes: \[\]/)
  assert.ok(!existsSync(join(artefactDir, ".hch")))
  assert.deepEqual(await readdir(roots.chronicleRoot), [])

  // A recorded issue is never duplicated: gh is not called again.
  const again = await run(["issue", "--artefact", "a-question"], { roots, env: { INQUIRY_WEAVE_GH_BIN: "/bin/false" } })
  assert.equal(again.code, 0, again.stderr)
  assert.match(again.stdout, /already recorded: fake\/repo#270/)
})

test("issue --dry-run creates nothing, and a later relate carries the recorded issue into the episode", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const artefactDir = await makeArtefact(roots.inquiryRoot, "later", { files: { "q.md": "question" } })
  const dry = await run(["issue", "--artefact", "later", "--dry-run", "--json"], { roots, env: { INQUIRY_WEAVE_GH_BIN: "/bin/false" } })
  assert.equal(dry.code, 0, dry.stderr)
  assert.equal(JSON.parse(dry.stdout).status, "dry-run")
  assert.ok(!existsSync(join(artefactDir, ".weave.yaml")))

  const gh = await makeFakeGh(roots.base, { issueNumber: 271 })
  assert.equal((await run(["issue", "--artefact", "later"], { roots, env: { INQUIRY_WEAVE_GH_BIN: gh } })).code, 0)
  const episodeDir = await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")
  const related = await run(["relate", "--artefact", "later", "--episode", "126"], { roots })
  assert.equal(related.code, 0, related.stderr)
  assert.match(related.stdout, /fake\/repo#271 \[artefact-weave\]/)
  assert.match(await readFile(join(episodeDir, "inquiry", "weave.yaml"), "utf8"), /issue: fake\/repo#271/)
})

/** A fake gh answering `issue view` with JSON and `issue comment` with a URL; it logs its argv. */
async function makeThreadGh(base) {
  const { writeFile, chmod } = await import("node:fs/promises")
  const bin = join(base, "fake-thread-gh")
  const log = join(base, "gh.log")
  await writeFile(
    bin,
    [
      "#!/bin/sh",
      `printf '%s\\n' "$*" >> "${log}"`,
      'if [ "$2" = "view" ]; then',
      `  echo '{"number":270,"title":"a question","state":"OPEN","url":"https://github.com/fake/repo/issues/270","body":"the body","author":{"login":"mia"},"comments":[{"author":{"login":"ava"},"body":"first answer","createdAt":"2026-10-06T00:00:00Z"}]}'`,
      'elif [ "$2" = "comment" ]; then',
      '  echo "https://github.com/fake/repo/issues/270#issuecomment-1"',
      "else exit 3; fi",
      "",
    ].join("\n"),
  )
  await chmod(bin, 0o755)
  return { bin, log }
}

test("issue view and issue comment act on the issue the artefact records, by the artefact alone (jgwill/Miadi#722)", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const artefactDir = await makeArtefact(roots.inquiryRoot, "threaded", { files: { "q.md": "question" } })
  const none = await run(["issue", "view", "--artefact", "threaded"], { roots, env: { INQUIRY_WEAVE_GH_BIN: "/bin/false" } })
  assert.notEqual(none.code, 0)
  assert.match(none.stderr, /no issue recorded.*inquiry-weave issue/)

  const create = await makeFakeGh(roots.base, { issueNumber: 270 })
  assert.equal((await run(["issue", "--artefact", "threaded"], { roots, env: { INQUIRY_WEAVE_GH_BIN: create } })).code, 0)
  const gh = await makeThreadGh(roots.base)

  const view = await run(["issue", "view", "--artefact", "threaded"], { roots, env: { INQUIRY_WEAVE_GH_BIN: gh.bin } })
  assert.equal(view.code, 0, view.stderr)
  assert.match(view.stdout, /# a question \(OPEN\)/)
  assert.match(view.stdout, /issue: +fake\/repo#270/)
  assert.match(view.stdout, /## ava @ 2026-10-06T00:00:00Z\n\nfirst answer/)

  const dry = await run(["issue", "comment", "--artefact", "threaded", "--body", "a note", "--dry-run"], { roots, env: { INQUIRY_WEAVE_GH_BIN: gh.bin } })
  assert.equal(dry.code, 0, dry.stderr)
  assert.match(dry.stdout, /would comment on fake\/repo#270/)

  const posted = await run(["issue", "comment", "--artefact", artefactDir, "--body", "a note"], { roots, env: { INQUIRY_WEAVE_GH_BIN: gh.bin } })
  assert.equal(posted.code, 0, posted.stderr)
  assert.match(posted.stdout, /commented on fake\/repo#270/)
  assert.match(posted.stdout, /issuecomment-1/)
  const calls = (await readFile(gh.log, "utf8")).trim().split("\n")
  assert.deepEqual(calls.map((c) => c.split(" ").slice(0, 5).join(" ")), [
    "issue view 270 --repo fake/repo",
    "issue comment 270 --repo fake/repo",
  ])

  const unknown = await run(["issue", "close", "--artefact", "threaded"], { roots })
  assert.notEqual(unknown.code, 0)
  assert.match(unknown.stderr, /'create' \(the default\), 'view' and 'comment'/)
})

test("issue refuses a folder issue_add already gave an issue, and --issue records that one (jgwill/Miadi#722)", async (t) => {
  const { mkdir, writeFile } = await import("node:fs/promises")
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const artefactDir = await makeArtefact(roots.inquiryRoot, "hch-folder", { files: { "q.md": "question" } })
  await mkdir(join(artefactDir, ".hch"))
  await writeFile(join(artefactDir, ".hch", "issue_270.env"), 'issue_id=270\nissue_title="x"\nissue_url=https://github.com/o/r/issues/270\n')
  await writeFile(join(artefactDir, ".hch", "issue_.env"), 'issue_id=12\nissue_title="no repo"\n')

  const refused = await run(["issue", "--artefact", "hch-folder"], { roots, env: { INQUIRY_WEAVE_GH_BIN: "/bin/false" } })
  assert.notEqual(refused.code, 0)
  assert.match(refused.stderr, /o\/r#270 \(\.hch\/issue_270\.env\).*--issue o\/r#270.*--force/)
  assert.ok(!existsSync(join(artefactDir, ".weave.yaml")))

  const recorded = await run(["issue", "--artefact", "hch-folder", "--issue", "o/r#270"], { roots, env: { INQUIRY_WEAVE_GH_BIN: "/bin/false" } })
  assert.equal(recorded.code, 0, recorded.stderr)
  assert.match(recorded.stdout, /recorded: o\/r#270/)
  assert.match(await readFile(join(artefactDir, ".weave.yaml"), "utf8"), /issue: o\/r#270/)

  const other = await makeArtefact(roots.inquiryRoot, "hch-forced", { files: { "q.md": "q" } })
  await mkdir(join(other, ".hch"))
  await writeFile(join(other, ".hch", "issue_5.env"), "issue_url=https://github.com/o/r/issues/5\n")
  const gh = await makeFakeGh(roots.base, { issueNumber: 6 })
  const forced = await run(["issue", "--artefact", "hch-forced", "--force"], { roots, env: { INQUIRY_WEAVE_GH_BIN: gh } })
  assert.equal(forced.code, 0, forced.stderr)
  assert.match(forced.stdout, /created: fake\/repo#6/)
})

test("weave is the verb: it relates and copies, as promote did (jgwill/Miadi#722)", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeArtefact(roots.inquiryRoot, "ep126-woven", { files: { "q.md": "question" } })
  const episodeDir = await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")
  const result = await run(["weave", "--artefact", "ep126-woven", "--episode", "126", "--issue", "o/r#9"], { roots })
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stdout, /^woven: ep126-woven/m)
  assert.ok(existsSync(join(episodeDir, "inquiry", "ep126-woven", "q.md")))
  assert.match(await readFile(join(episodeDir, "inquiry", "weave.yaml"), "utf8"), /issue: o\/r#9/)
})

test("inquire --no-issue creates only the vessel and relation", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")
  const result = await run(
    ["inquire", "--episode", "126", "--slug", "quiet", "--no-issue"],
    { roots, env: { INQUIRY_WEAVE_GH_BIN: "/nonexistent" } },
  )
  assert.equal(result.code, 0, result.stderr)
  const vesselName = (await readdir(roots.inquiryRoot)).find((name) =>
    name.startsWith("ep126-quiet-"),
  )
  const entries = (await readdir(join(roots.inquiryRoot, vesselName))).sort()
  assert.deepEqual(entries, [".weave.yaml", "AGENTS.md"])
  assert.match(result.stdout, /none woven/)
})

test("inquire with a missing gh executable exits 1 with remediation", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")
  const result = await run(
    ["inquire", "--episode", "126", "--slug", "doomed"],
    { roots, env: { INQUIRY_WEAVE_GH_BIN: "/nonexistent/gh" } },
  )
  assert.equal(result.code, 1)
  assert.match(result.stderr, /gh issue create failed/)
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
  await makeArtefact(roots.inquiryRoot, "ep126-x", { files: { "00-explore.md": "notes" } })
  await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila", {
    episodeYaml: "episode: 126\ntitle: Mila\nissue_anchors: []\n",
  })
  await run([
    "relate", "--artefact", "ep126-x", "--episode", "126",
    "--issue", "miadisabelle/Etuaptmumk-RSM#245",
  ], { roots })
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
  await makeArtefact(roots.inquiryRoot, "ep126-x", { files: { "00-explore.md": "notes" } })
  await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")

  const result = await run(
    ["relate", "--artefact", "ep126-x", "--episode", "126", "--issue", "miadisabelle/Etuaptmumk-RSM#245", "--dry-run"],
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
  await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")

  const result = await run(
    ["inquire", "--episode", "126", "--slug", "dry-probe", "--dry-run"],
    { roots, env: { INQUIRY_WEAVE_GH_BIN: "/must-not-run" } },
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
  // Zero GitHub calls: the deliberately invalid executable was never invoked.
})

test("inquire --dry-run never calls createIssue even without --no-issue", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")

  const result = await run(
    ["inquire", "--episode", "126", "--slug", "no-github-call", "--dry-run"],
    { roots, env: { INQUIRY_WEAVE_GH_BIN: "/must-not-run" } },
  )
  assert.equal(result.code, 0, result.stderr)
  // The invalid executable proves createIssue was not called during dry-run.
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
  assert.match(result.stdout, /would weave/)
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
  assert.match(result.stdout, /would weave/)
  assert.match(result.stdout, /dry-run: ep140-z/)
  assert.ok(!existsSync(join(roots.inquiryRoot, "ep140-z", ".weave.yaml")))
  assert.ok(!existsSync(join(episodeDir, "inquiry", "ep140-z")))
})

test("terminal says where the click went; install fails on stderr, an unknown action is usage", async () => {
  const roots = await makeRoots()
  try {
    const show = await run(["terminal", "show"], { roots })
    assert.equal(show.code, 0)
    assert.match(show.stdout, /miadi-terminal apt package/)
    const install = await run(["terminal", "install", "--enable"], { roots })
    assert.equal(install.code, 1)
    assert.equal(install.stdout, "")
    assert.match(install.stderr, /terminal install moved to the miadi-terminal apt package/)
    const unknown = await run(["terminal", "banana"], { roots })
    assert.equal(unknown.code, 2)
  } finally {
    await roots.cleanup()
  }
})
