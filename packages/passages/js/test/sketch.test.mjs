import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import vessel from "../lib/vessel.js"
import twee from "../lib/twee.js"
import sketch from "../lib/sketch.js"

const { parseYamlLite, splitMarkdownSections, readVessel, shortArtefact } = vessel
const { parseTwee, walkGraph, passageName, scanHarloweCollisions } = twee
const { runSketch, buildSketch, deriveIfid } = sketch

/* ------------------------------------------------------------------ fixture */

const EPISODE_DIR = "2026-08-05-episode-311-fixture-vessel"

/**
 * A vessel shaped exactly like ep311's — including its malformed episode.yaml,
 * which is the defect this reader exists to survive. The YAML below is a
 * faithful transcription of the real vessel's stranded key, not an invention.
 */
const EPISODE_YAML = `episode: 311
title: "écoute factorisation logiciels — the relational software factory"
slug: coute-factorisation-logiciels-the-relational-software-factory
date: '2026-08-05'
series: miadi-chronicle
status: vessel
type: chronicle-episode
goal: "The Miadi software factory is factored relationally — observability as
medicine_wheel_ceremony_id: ceremony:1785951385863:ewv6e
  stewardship of knowledge, configuration as interconnected community,
  the listening decomposed into upgrades for the packages we maintain"
references:
  - "jgwill/Miadi#591"
lineage:
  relates_to:
    - episode: 35
      path: 2026-06-03-episode-035-agent-session-witness-ceremony-bridge
      relation: the factory listening names observability the stewardship of
        knowledge; the witness bridge is where that stewardship already stands
        as practice
    - episode: 90
      path: 2026-06-24-episode-090-networking-ceremonies
      relation: the phase-3 consolidation lives in episode 090's event-streaming
        branch, where the question was first asked
`

const ARTEFACT = "ep311-poll-stewardship-observability-260805-7e0778d4-7681-4224-a900-aabf8443f5be"
const ARTEFACT_HASH = "18d06cc25d695ae1d2b3600523423b39f7bf065c1be8e7954c4fdd24ebabde60"
const AUDIO_HASH = "683f5881b8c5d00fac40db8457b95b0f5c5a7860bc848020b9d502935ebc6d7a"

const WEAVE_YAML = `weave: 1
episode:
  number: 311
  slug: coute-factorisation-logiciels-the-relational-software-factory
inquiries:
  - artefact: ${ARTEFACT}
    issue: miadisabelle/Etuaptmumk-RSM#255
    issue_url: https://github.com/miadisabelle/Etuaptmumk-RSM/issues/255
    related_at: 2026-08-05T19:03:09.345Z
    last_sync:
      at: 2026-08-05T19:04:06.731Z
      tree_sha256: ${ARTEFACT_HASH}
      file_count: 6
      bytes_total: 3157
`

const NARRATIVE_MD = `# Écoute factorisation logiciels — the listening, preserved

*Episode 311 — the preamble the board inherits.*

## The preparation

Two steps, given before any listening.

## The listening

Variation 2 was chosen.

## NEXT (carried from the input)

A second listening, queued.
`

async function makeChronicle() {
  const base = await mkdtemp(join(tmpdir(), "passages-sketch-test-"))
  const chronicleRoot = join(base, "chronicle")
  const episodeDir = join(chronicleRoot, EPISODE_DIR)
  await mkdir(join(episodeDir, "inquiry", ARTEFACT), { recursive: true })
  await mkdir(join(episodeDir, "images"), { recursive: true })
  await writeFile(join(episodeDir, "episode.yaml"), EPISODE_YAML)
  await writeFile(join(episodeDir, "inquiry", "weave.yaml"), WEAVE_YAML)
  await writeFile(
    join(episodeDir, "inquiry", ARTEFACT, "aspect.md"),
    [
      "# The Stewardship of Knowledge (Observability)",
      "",
      "**Candidate repos in the choice:** jgwill/medicine-wheel · jgwill/Miadi · miadisabelle/forgewright · jgwill/smcraft",
      "",
      "## The inquiry",
      "",
      "Which of the four repos does THIS aspect refactor first?",
      "",
    ].join("\n"),
  )
  await writeFile(join(episodeDir, "inquiry", ARTEFACT, "AGENTS.md"), "ignored\n")
  await writeFile(join(episodeDir, "ecoute-factorisation-logiciels.md"), NARRATIVE_MD)
  await writeFile(join(episodeDir, "source-ledger.md"), "# Source ledger\n")
  await writeFile(join(episodeDir, "delivery-notes.md"), "# Delivery notes\n")
  await writeFile(join(episodeDir, "script.md"), "# Script\n")
  await writeFile(
    join(episodeDir, "audio-manifest.json"),
    `${JSON.stringify(
      {
        episode: 311,
        stem: "variation-prompt-v2-observation",
        canonical_audio: "variation-prompt-v2-observation.mp3",
        provider: "edge",
        audio: { codec: "mp3", duration_seconds: 24.12, size_bytes: 249285, sha256: AUDIO_HASH },
        transcript: { path: "variation-prompt-v2-observation.transcript.md", sha256: "67c5383" },
        verified: true,
      },
      null,
      2,
    )}\n`,
  )
  await writeFile(join(episodeDir, "variation-prompt-v2-observation.transcript.md"), "spoken\n")
  await writeFile(join(episodeDir, "variation-prompt-v2-observation.mp3"), "not really audio")
  await writeFile(join(episodeDir, "images", "relational-software-factory.jpg"), "not really a jpg")
  await writeFile(
    join(episodeDir, ".mw-registration.json"),
    `${JSON.stringify({ state: "registered", node_id: `chronicle:${EPISODE_DIR}`, timestamp: "2026-08-05T18:01:36.770Z" })}\n`,
  )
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

function run(argv, options = {}) {
  const stdout = capture()
  const stderr = capture()
  return runSketch(argv, { stdout, stderr, env: {}, ...options }).then((code) => ({
    code,
    stdout: stdout.text,
    stderr: stderr.text,
  }))
}

/* -------------------------------------------------------------- yaml reader */

test("parseYamlLite lifts a key stranded inside an unterminated quoted scalar", () => {
  const { value, diagnostics } = parseYamlLite(EPISODE_YAML)
  assert.equal(value.episode, 311)
  assert.equal(value.medicine_wheel_ceremony_id, "ceremony:1785951385863:ewv6e")
  assert.ok(
    !value.goal.includes("medicine_wheel_ceremony_id"),
    "the ceremony id must not be folded into the goal — a conforming parser swallows it",
  )
  assert.match(value.goal, /^The Miadi software factory is factored relationally/)
  assert.match(value.goal, /the packages we maintain$/)
  assert.equal(diagnostics.length, 1)
  assert.match(diagnostics[0], /medicine_wheel_ceremony_id/)
})

test("parseYamlLite folds multi-line plain scalars inside a sequence of maps", () => {
  const { value } = parseYamlLite(EPISODE_YAML)
  assert.equal(value.lineage.relates_to.length, 2)
  const [first, second] = value.lineage.relates_to
  assert.equal(first.episode, 35)
  assert.equal(first.path, "2026-06-03-episode-035-agent-session-witness-ceremony-bridge")
  assert.equal(
    first.relation,
    "the factory listening names observability the stewardship of knowledge; the witness bridge is where that stewardship already stands as practice",
  )
  assert.equal(second.episode, 90)
  assert.match(second.relation, /where the question was first asked$/)
})

test("parseYamlLite reads the weave's nested last_sync without hashing anything", () => {
  const { value } = parseYamlLite(WEAVE_YAML)
  assert.equal(value.inquiries.length, 1)
  assert.equal(value.inquiries[0].artefact, ARTEFACT)
  assert.equal(value.inquiries[0].last_sync.tree_sha256, ARTEFACT_HASH)
  assert.equal(value.inquiries[0].last_sync.file_count, 6)
  assert.equal(value.inquiries[0].issue_url, "https://github.com/miadisabelle/Etuaptmumk-RSM/issues/255")
})

test("splitMarkdownSections separates the h1 title, the preamble, and each ## section", () => {
  const parsed = splitMarkdownSections(NARRATIVE_MD)
  assert.match(parsed.title, /^Écoute factorisation logiciels/)
  assert.match(parsed.preamble, /the preamble the board inherits/)
  assert.deepEqual(
    parsed.sections.map((section) => section.heading),
    ["The preparation", "The listening", "NEXT (carried from the input)"],
  )
})

test("shortArtefact trims the date-and-uuid tail an inquiry name carries", () => {
  assert.equal(shortArtefact(ARTEFACT), "ep311-poll-stewardship-observability")
  assert.equal(shortArtefact("no-tail-here"), "no-tail-here")
})

/* ------------------------------------------------------------ the derivation */

test("readVessel addresses each unit and copies only hashes the vessel recorded", async (t) => {
  const roots = await makeChronicle()
  t.after(roots.cleanup)
  const read = await readVessel(roots.episodeDir)

  assert.equal(read.number, 311)
  assert.equal(read.ceremonyId, "ceremony:1785951385863:ewv6e")
  assert.equal(read.inquiries.length, 1)
  assert.equal(read.inquiries[0].recordedHash, ARTEFACT_HASH)
  assert.equal(read.media.length, 1)
  assert.equal(read.media[0].stem, "variation-prompt-v2-observation")
  assert.equal(read.media[0].recordedHash, AUDIO_HASH)
  assert.equal(read.exits.length, 2)
  // source-ledger / delivery-notes / script are ledgers; role files belong to a
  // media stem; exactly one narrative document survives that filter.
  assert.deepEqual(
    read.documents.map((document) => document.file),
    ["ecoute-factorisation-logiciels.md"],
  )
  assert.deepEqual(read.images, ["relational-software-factory.jpg"])
  assert.equal(read.registration.state, "registered")
})

test("readVessel pulls the artefact's own labelled fields rather than inventing a branch", async (t) => {
  const roots = await makeChronicle()
  t.after(roots.cleanup)
  const read = await readVessel(roots.episodeDir)
  const labels = read.inquiries[0].labelledFields
  assert.equal(labels.length, 1)
  assert.equal(labels[0].label, "Candidate repos in the choice")
  assert.equal(labels[0].value, "jgwill/medicine-wheel · jgwill/Miadi · miadisabelle/forgewright · jgwill/smcraft")
})

test("buildSketch emits one passage per addressable unit and nothing else", async (t) => {
  const roots = await makeChronicle()
  t.after(roots.cleanup)
  const built = buildSketch(await readVessel(roots.episodeDir))

  assert.deepEqual(built.counts, { board: 1, inquiry: 1, document: 3, media: 1, exit: 2, provenance: 1 })
  assert.equal(built.records.length, 9)
  assert.equal(built.stampedCount, 2)
  assert.equal(built.unstampedCount, 7)
})

test("a stamped hash is copied from the vessel, never computed", async (t) => {
  const roots = await makeChronicle()
  t.after(roots.cleanup)
  const built = buildSketch(await readVessel(roots.episodeDir))

  const inquiry = built.records.find((record) => record.kind === "inquiry")
  assert.equal(inquiry.hash, ARTEFACT_HASH)
  assert.equal(inquiry.source, `inquiry/weave.yaml#${ARTEFACT}`)
  assert.match(inquiry.stampedFrom, /last-sync-tree-sha256/)

  const media = built.records.find((record) => record.kind === "media")
  assert.equal(media.hash, AUDIO_HASH)
  assert.equal(media.stampedFrom, "audio-manifest.json-audio-sha256")

  // The hashes appear verbatim in the emitted source.
  assert.ok(built.twee.includes(`source-tree-sha256=${ARTEFACT_HASH}`))
  assert.ok(built.twee.includes(`source-tree-sha256=${AUDIO_HASH}`))
})

test("units the vessel records no hash for are stamped unstamped, with a reason", async (t) => {
  const roots = await makeChronicle()
  t.after(roots.cleanup)
  const built = buildSketch(await readVessel(roots.episodeDir))
  for (const record of built.records.filter((entry) => entry.kind !== "inquiry" && entry.kind !== "media")) {
    assert.equal(record.hash, "unstamped", `${record.name} claims a hash the vessel does not hold`)
  }
  assert.match(built.twee, /reason=episode-yaml-records-no-hash-for-lineage/)
  assert.match(built.twee, /reason=the-vessel-records-no-hash-for-its-narrative-documents/)
})

test("the emitted book walks: every link resolves and every passage is reachable", async (t) => {
  const roots = await makeChronicle()
  t.after(roots.cleanup)
  const built = buildSketch(await readVessel(roots.episodeDir))
  const parsed = parseTwee(built.twee)
  const walk = walkGraph(parsed)
  assert.equal(parsed.start, "board")
  assert.deepEqual(walk.dangling, [])
  assert.deepEqual(walk.unreachable, [])
  assert.equal(walk.walkableCount, 9)
  assert.equal(walk.reachedCount, 9)
})

test("the exit passage carries the relation verbatim and refuses to invent a direction", async (t) => {
  const roots = await makeChronicle()
  t.after(roots.cleanup)
  const built = buildSketch(await readVessel(roots.episodeDir))
  const parsed = parseTwee(built.twee)
  const exit = parsed.passages.find((passage) => passage.name === "exit-episode-035")
  assert.ok(exit.body.includes("the witness bridge is where that stewardship already stands as practice"))
  assert.match(exit.body, /direction a reader should enter this episode through is \*\*not\*\* recorded/)
})

test("the provenance passage names what the book cannot prove", async (t) => {
  const roots = await makeChronicle()
  t.after(roots.cleanup)
  const built = buildSketch(await readVessel(roots.episodeDir))
  const parsed = parseTwee(built.twee)
  const provenance = parsed.passages.find((passage) => passage.name === "provenance")
  assert.match(provenance.body, /And what is not proven, said plainly/)
  assert.ok(provenance.body.includes(ARTEFACT_HASH))
  assert.match(provenance.body, /every hash above was copied from the record the vessel already held/)
})

test("deriveIfid is stable for an episode and distinct between episodes", () => {
  const a = deriveIfid(311, "coute-factorisation-logiciels")
  assert.equal(a, deriveIfid(311, "coute-factorisation-logiciels"))
  assert.notEqual(a, deriveIfid(311, "a-different-slug"))
  assert.notEqual(a, deriveIfid(312, "coute-factorisation-logiciels"))
  assert.match(a, /^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/)
})

test("passageName yields Harlowe-safe names — no underscores, sigils or accents", () => {
  assert.equal(passageName("The four aspects (chosen result, verbatim)"), "the-four-aspects-chosen-result-verbatim")
  assert.equal(passageName("Écoute — factorisation"), "ecoute-factorisation")
  assert.ok(!passageName("a_b $c (d: e)").match(/[_$():]/))
})

test("scanHarloweCollisions ignores passage names and known macros, reports unknown ones", () => {
  const source = [
    ":: A1_Miadi [door]",
    "[[go->A1_Miadi]]",
    "(set: $walked to (a:))",
    "an (edge: presupposes) in prose, and a submit_report token",
  ].join("\n")
  const found = scanHarloweCollisions(source)
  const kinds = found.map((entry) => `${entry.kind}:${entry.token}`)
  assert.ok(kinds.includes("macro-call-unknown:(edge:"), JSON.stringify(kinds))
  assert.ok(kinds.includes("temp-variable:submit_report"), JSON.stringify(kinds))
  assert.ok(kinds.includes("macro-call-known:(set:"), JSON.stringify(kinds))
  assert.ok(!kinds.some((kind) => kind.endsWith("A1_Miadi")), "a passage name is structure, not prose")
})

/* ---------------------------------------------------------------- the CLI */

test("sketch writes only to --out and leaves the chronicle untouched", async (t) => {
  const roots = await makeChronicle()
  t.after(roots.cleanup)
  const before = (await readdir(roots.episodeDir)).sort()
  const out = join(roots.base, "out", "book.twee")

  const result = await run(["--episode", "311", "--chronicle-root", roots.chronicleRoot, "--out", out])
  assert.equal(result.code, 0, result.stderr)
  assert.deepEqual((await readdir(roots.episodeDir)).sort(), before)
  const written = await readFile(out, "utf8")
  assert.match(written, /^:: StoryTitle/)
  assert.equal(result.stdout, "", "with --out, stdout stays empty")
  assert.match(result.stderr, /9 passages \(2 stamped, 7 unstamped\)/)
})

test("sketch emits Twee source only — no HTML document is ever produced", async (t) => {
  const roots = await makeChronicle()
  t.after(roots.cleanup)
  const result = await run(["--episode", "311", "--chronicle-root", roots.chronicleRoot])
  assert.equal(result.code, 0, result.stderr)
  assert.ok(!/<!DOCTYPE|<html|<tw-storydata/i.test(result.stdout))
  assert.match(result.stdout, /^:: StoryTitle/)
  assert.match(result.stdout, /"format-version": "3\.3\.9"/)
})

test("sketch --json reports the derivation, and surfaces the vessel's own defects", async (t) => {
  const roots = await makeChronicle()
  t.after(roots.cleanup)
  const result = await run(["--episode", "311", "--chronicle-root", roots.chronicleRoot, "--json"])
  assert.equal(result.code, 0, result.stderr)
  const report = JSON.parse(result.stdout)
  assert.equal(report.episode, 311)
  assert.equal(report.stamped, 2)
  assert.equal(report.unstamped, 7)
  assert.equal(report.passages.length, 9)
  assert.match(report.diagnostics.join(" "), /medicine_wheel_ceremony_id/)
  assert.match(result.stderr, /medicine_wheel_ceremony_id/)
})

test("sketch refuses without an episode, and reports an unresolvable one", async (t) => {
  const roots = await makeChronicle()
  t.after(roots.cleanup)
  assert.equal((await run(["--chronicle-root", roots.chronicleRoot])).code, 2)
  assert.equal((await run(["--help"])).code, 0)
  assert.equal((await run([])).code, 2)
  const missing = await run(["--episode", "999", "--chronicle-root", roots.chronicleRoot])
  assert.equal(missing.code, 1)
  assert.match(missing.stderr, /no episode numbered 999/)
})
