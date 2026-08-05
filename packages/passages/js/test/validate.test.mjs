import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import validate from "../lib/validate.js"
import sketch from "../lib/sketch.js"

const { runValidate } = validate
const { runSketch } = sketch

const EPISODE_DIR = "2026-08-05-episode-311-fixture-vessel"
const ARTEFACT = "ep311-poll-stewardship-observability-260805-7e0778d4-7681-4224-a900-aabf8443f5be"
const ARTEFACT_HASH = "18d06cc25d695ae1d2b3600523423b39f7bf065c1be8e7954c4fdd24ebabde60"
const DRIFTED_HASH = "0000000000000000000000000000000000000000000000000000000000000000"
const AUDIO_HASH = "683f5881b8c5d00fac40db8457b95b0f5c5a7860bc848020b9d502935ebc6d7a"

const EPISODE_YAML = `episode: 311
title: "the relational software factory"
slug: relational-software-factory
date: '2026-08-05'
series: miadi-chronicle
status: vessel
type: chronicle-episode
goal: a vessel that can be read twice
references:
  - "jgwill/Miadi#591"
lineage:
  relates_to:
    - episode: 35
      path: 2026-06-03-episode-035-agent-session-witness-ceremony-bridge
      relation: the witness bridge is where that stewardship already stands
`

function weaveYaml(hash) {
  return `weave: 1
episode:
  number: 311
inquiries:
  - artefact: ${ARTEFACT}
    issue: miadisabelle/Etuaptmumk-RSM#255
    issue_url: https://github.com/miadisabelle/Etuaptmumk-RSM/issues/255
    related_at: 2026-08-05T19:03:09.345Z
    last_sync:
      at: 2026-08-05T19:04:06.731Z
      tree_sha256: ${hash}
      file_count: 6
      bytes_total: 3157
`
}

async function makeChronicle() {
  const base = await mkdtemp(join(tmpdir(), "passages-validate-test-"))
  const chronicleRoot = join(base, "chronicle")
  const episodeDir = join(chronicleRoot, EPISODE_DIR)
  await mkdir(join(episodeDir, "inquiry", ARTEFACT), { recursive: true })
  await writeFile(join(episodeDir, "episode.yaml"), EPISODE_YAML)
  await writeFile(join(episodeDir, "inquiry", "weave.yaml"), weaveYaml(ARTEFACT_HASH))
  await writeFile(
    join(episodeDir, "inquiry", ARTEFACT, "aspect.md"),
    "# The Stewardship of Knowledge\n\n## The inquiry\n\nWhich repo?\n",
  )
  await writeFile(join(episodeDir, "listening.md"), "# The listening\n\npreamble\n\n## The preparation\n\ntwo steps\n")
  await writeFile(
    join(episodeDir, "audio-manifest.json"),
    `${JSON.stringify({
      episode: 311,
      stem: "observation",
      canonical_audio: "observation.mp3",
      audio: { duration_seconds: 24.12, sha256: AUDIO_HASH },
      verified: true,
    })}\n`,
  )
  await writeFile(join(episodeDir, ".mw-registration.json"), `${JSON.stringify({ state: "registered" })}\n`)
  return { base, chronicleRoot, episodeDir, cleanup: () => rm(base, { recursive: true, force: true }) }
}

function capture() {
  let text = ""
  return {
    write(chunk) {
      text += chunk
      return true
    },
    get text() {
      return text
    },
  }
}

async function sketchTo(roots, file) {
  const stdout = capture()
  const stderr = capture()
  const code = await runSketch(
    ["--episode", "311", "--chronicle-root", roots.chronicleRoot, "--out", file],
    { stdout, stderr, env: {} },
  )
  assert.equal(code, 0, stderr.text)
  return file
}

function runV(argv) {
  const stdout = capture()
  const stderr = capture()
  return runValidate(argv, { stdout, stderr, env: {} }).then((code) => ({
    code,
    stdout: stdout.text,
    stderr: stderr.text,
  }))
}

test("a freshly sketched book validates clean against its own vessel", async (t) => {
  const roots = await makeChronicle()
  t.after(roots.cleanup)
  const book = await sketchTo(roots, join(roots.base, "book.twee"))
  const result = await runV(["--episode", "311", "--twee", book, "--chronicle-root", roots.chronicleRoot, "--json"])
  assert.equal(result.code, 0, result.stdout)
  const report = JSON.parse(result.stdout)
  assert.equal(report.ok, true)
  assert.equal(report.stamps.matched.length, 2)
  assert.equal(report.stamps.drifted.length, 0)
  assert.equal(report.walk.dangling.length, 0)
  assert.equal(report.walk.unreachable.length, 0)
})

test("re-syncing the weave under a finished book is caught as drift, and exits 1", async (t) => {
  const roots = await makeChronicle()
  t.after(roots.cleanup)
  const book = await sketchTo(roots, join(roots.base, "book.twee"))

  // The vessel moves on: inquiry-weave sync writes a new tree hash.
  await writeFile(join(roots.episodeDir, "inquiry", "weave.yaml"), weaveYaml(DRIFTED_HASH))

  const result = await runV(["--episode", "311", "--twee", book, "--chronicle-root", roots.chronicleRoot])
  assert.equal(result.code, 1)
  assert.match(result.stdout, /DRIFTED:      1/)
  assert.ok(result.stdout.includes(`stamped ${ARTEFACT_HASH}`))
  assert.ok(result.stdout.includes(`vessel  ${DRIFTED_HASH}`))
  assert.match(result.stdout, /RESULT: drift or a broken path/)
})

test("a unit that leaves the vessel is reported as a source that no longer exists", async (t) => {
  const roots = await makeChronicle()
  t.after(roots.cleanup)
  const book = await sketchTo(roots, join(roots.base, "book.twee"))
  await rm(join(roots.episodeDir, "inquiry", "weave.yaml"))

  const result = await runV(["--episode", "311", "--twee", book, "--chronicle-root", roots.chronicleRoot])
  assert.equal(result.code, 1)
  assert.match(result.stdout, /source gone:  1/)
  assert.match(result.stdout, /no longer exists in the vessel/)
})

test("a dangling link fails the walk even when every stamp still matches", async (t) => {
  const roots = await makeChronicle()
  t.after(roots.cleanup)
  const book = await sketchTo(roots, join(roots.base, "book.twee"))
  const source = await readFile(book, "utf8")
  await writeFile(book, `${source}\n:: orphan-door [hand]\n[[a choice nobody can take->no-such-passage]]\n`)

  const result = await runV(["--episode", "311", "--twee", book, "--chronicle-root", roots.chronicleRoot])
  assert.equal(result.code, 1)
  assert.match(result.stdout, /dangling links: 1/)
  assert.match(result.stdout, /orphan-door -> no-such-passage \(no such passage\)/)
  assert.match(result.stdout, /orphan-door is reachable from nothing/)
})

test("a hand-authored book with no stamps validates its walk and reports every passage unverifiable", async (t) => {
  const roots = await makeChronicle()
  t.after(roots.cleanup)
  const hand = join(roots.base, "hand.twee")
  await writeFile(
    hand,
    [
      ":: StoryTitle",
      "A book written beside the vessel",
      "",
      ":: StoryData",
      '{"ifid":"9E031100-311E-4C0F-B311-C0DE03110311","format":"Harlowe","format-version":"3.3.9","start":"Start"}',
      "",
      ":: Style [stylesheet]",
      "tw-story { background: #12141a; }",
      "",
      ":: Start [spine]",
      "[[On to the aspect->Aspect1]]",
      "",
      ":: Aspect1 [aspect]",
      "[[Back->Start]]",
      "",
    ].join("\n"),
  )
  const result = await runV(["--episode", "311", "--twee", hand, "--chronicle-root", roots.chronicleRoot, "--json"])
  assert.equal(result.code, 0, "an unstamped book is unverifiable, not broken")
  const report = JSON.parse(result.stdout)
  assert.equal(report.stamps.matched.length, 0)
  assert.equal(report.stamps.unstamped.length, 2, "the stylesheet is structure and is not counted")
  assert.equal(report.passages, 2)
  assert.equal(report.entry, "Start")
  assert.equal(report.walk.dangling.length, 0)
})

test("validate refuses without its two required flags", async (t) => {
  const roots = await makeChronicle()
  t.after(roots.cleanup)
  assert.equal((await runV(["--episode", "311"])).code, 2)
  assert.equal((await runV(["--twee", "/nowhere.twee"])).code, 2)
  assert.equal((await runV([])).code, 2)
  assert.equal((await runV(["--help"])).code, 0)
})
