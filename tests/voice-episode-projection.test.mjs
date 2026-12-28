/**
 * Unit tests for the episode-room playback projection (jgwill/Miadi#604) —
 * app/chronicle/lib/episodeRoom.ts, the ONE place the two audio corpora meet
 * (rispecs/voice-episode-binding/voice-episode-binding.spec.md § The
 * two-corpus resolution).
 *
 * No test framework in this repo — same pattern as tests/chronicle-dsl.test.mjs:
 * compile the module under test with the repo's tsc into a temp dir, stub its
 * three seams (react's `cache`, `./getManifest`'s chronicleRoot, and the
 * `@miadi/voice-client` package — compiled from its real source so the binding
 * read stays the single implementation), and run plain node + assert.
 *
 *   node tests/voice-episode-projection.test.mjs
 */

import { execSync } from "node:child_process"
import { createRequire } from "node:module"
import { copyFileSync, mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-voice-projection-"))

// --noCheck: emit only. The app's own type gate is `next build` /
// `tsc --noEmit`; here we only need runnable JS, and checking would drag the
// whole @miadi/voice graph (import.meta, @upstash/redis) into the program.
execSync(
  [
    "npx tsc --noCheck",
    "app/chronicle/lib/episodeRoom.ts",
    "app/chronicle/lib/segments.ts",
    "app/chronicle/lib/segmentFocus.ts",
    "packages/voice-client/src/index.ts",
    "packages/voice-client/src/client.ts",
    "packages/voice-client/src/envelope.ts",
    "packages/voice-client/src/episode.ts",
    "packages/voice-client/src/errors.ts",
    "packages/voice-client/src/tokens.ts",
    `--outDir ${outDir}`,
    "--rootDir .",
    "--module es2022 --target es2022 --moduleResolution bundler --skipLibCheck",
  ].join(" "),
  { cwd: repoRoot, stdio: "inherit" },
)
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))

const roomDir = join(outDir, "app/chronicle/lib")

// Seam 1: react's per-request `cache` is identity outside a React render.
writeFileSync(join(roomDir, "react-stub.js"), "export const cache = (fn) => fn\n")
// Seam 2: the chronicle root, read from the env the tests control.
writeFileSync(
  join(roomDir, "getManifest.js"),
  "export function chronicleRoot() { return process.env.MIADI_CHRONICLE_ROOT }\n",
)
// Seam 3: the bare package specifier → the compiled real source.
const emittedRoom = join(roomDir, "episodeRoom.js")
writeFileSync(
  emittedRoom,
  readFileSync(emittedRoom, "utf8")
    .replace('from "react"', 'from "./react-stub.js"')
    .replace('from "@miadi/voice-client"', 'from "../../../packages/voice-client/src/index.js"')
    .replace('from "@miadi/companion-ui/thread"', `from "${pathToFileURL(join(repoRoot, "packages/companion-ui/dist/thread.js")).href}"`)
    .replace('from "./getManifest"', 'from "./getManifest.js"')
    .replace('from "./pieces"', 'from "./pieces.js"')
    .replace('from "@miadi/episodic-memory-schema"', `from "${pathToFileURL(join(repoRoot, "packages/episodic-memory-schema/dist/index.js")).href}"`)
    .replace('from "js-yaml"', `from "${pathToFileURL(createRequire(import.meta.url).resolve("js-yaml")).href}"`),
)

// Plain JavaScript the pieces read, which the compiler does not carry.
mkdirSync(join(outDir, "lib"), { recursive: true })
for (const file of ["film-book.mjs", "phone-page-frame.mjs"]) copyFileSync(join(repoRoot, "lib", file), join(outDir, "lib", file))

const emittedPieces = join(roomDir, "pieces.js")
writeFileSync(
  emittedPieces,
  readFileSync(emittedPieces, "utf8")
    .replace('from "@miadi/episodic-memory-schema"', `from "${pathToFileURL(join(repoRoot, "packages/episodic-memory-schema/dist/index.js")).href}"`)
    .replace('from "js-yaml"', `from "${pathToFileURL(createRequire(import.meta.url).resolve("js-yaml")).href}"`),
)

const { getEpisodeRoom, ledgerAudioTracks, computeVoicedEpisodes, companionVoicesOf } = await import(
  pathToFileURL(emittedRoom).href
)

/* ── fixtures: a chronicle root on disk ─────────────────────────────────── */

const chronicle = mkdtempSync(join(tmpdir(), "miadi-chronicle-fixture-"))
process.env.MIADI_CHRONICLE_ROOT = chronicle

const EP001 = "2026-05-04-episode-001-the-portal-and-the-tree"
const EP323 = "2026-08-13-episode-323-an-empty-answer-is-not-an-empty-world"
const EP_BARE = "2026-08-01-episode-310-nothing-here"

// ep001's real shape: two `episode.*` stems (the double-primary bug) + segments.
mkdirSync(join(chronicle, EP001))
for (const f of ["episode.mp3", "episode.ogg", "chapter-01.ogg", "interlude-01.ogg"]) {
  writeFileSync(join(chronicle, EP001, f), "audio-bytes")
}
writeFileSync(join(chronicle, EP001, "episode.yaml"), "episode: 1\ntitle: The Portal and the Tree\n")

// ep323's real shape: a structured folder with NO audio files.
mkdirSync(join(chronicle, EP323))
writeFileSync(join(chronicle, EP323, "episode.yaml"), "episode: 323\ntitle: An Empty Answer\n")

// A folder with neither audio nor bound voices.
mkdirSync(join(chronicle, EP_BARE))
writeFileSync(join(chronicle, EP_BARE, "episode.yaml"), "episode: 310\n")

/** Ledger fixtures mirroring the live ep323 records (2026-08-13 census). */
const spoken = (id, over = {}) => ({
  id,
  timestamp: "2026-08-13T14:28:25.084100Z",
  text: "the words that were said",
  lang: "en",
  persona: "nyro",
  audio_file: `${id}.mp3`,
  listened: false,
  metadata: { voice: "en-US-AriaNeural", episode: EP323 },
  ...over,
})

let passed = 0
async function test(name, fn) {
  try {
    await fn()
    passed++
    console.log(`✔ ${name}`)
  } catch (e) {
    console.error(`✘ ${name}`)
    throw e
  }
}

/* ── the folder corpus: primary election ────────────────────────────────── */

await test("ep001 keeps its 4 tracks and gets exactly ONE primary, deterministically", async () => {
  const room = await getEpisodeRoom(EP001, { episodeVoices: async () => [] })
  assert.ok(room)
  assert.equal(room.audioTracks.length, 4)
  const primaries = room.audioTracks.filter((t) => t.primary)
  assert.equal(primaries.length, 1, "every `episode` stem used to claim primary — ep001 had two")
  assert.equal(primaries[0].file, "episode.mp3", "lexicographically first candidate wins")
  assert.ok(room.audioTracks.every((t) => t.corpus === "folder"))
  assert.ok(room.audioTracks.every((t) => t.id === t.file), "folder tracks key on their filename")
  // Primary leads the list, as before.
  assert.equal(room.audioTracks[0].file, "episode.mp3")
})

/* ── the merge point: the two corpora meet in audioTracks ───────────────── */

await test("ep323's bound ledger voices appear as playable tracks with src, label and corpus", async () => {
  const a = spoken("0b87b4e8-79f3-4de8-a32a-15847060a0b9", { timestamp: "2026-08-13T14:27:41.391546Z" })
  const b = spoken("da2bd7fc-509f-48c4-adf3-0fe6beb58546")
  const room = await getEpisodeRoom(EP323, { episodeVoices: async () => [b, a] })
  assert.ok(room)
  assert.equal(room.audioTracks.length, 2, "the VOICE panel gate (length > 0) now opens for ep323")

  // Ordered by timestamp regardless of arrival order.
  assert.deepEqual(
    room.audioTracks.map((t) => t.id),
    ["0b87b4e8-79f3-4de8-a32a-15847060a0b9", "da2bd7fc-509f-48c4-adf3-0fe6beb58546"],
  )

  const t = room.audioTracks[1]
  assert.equal(t.corpus, "ledger")
  assert.equal(t.src, "/api/voice/audio/da2bd7fc-509f-48c4-adf3-0fe6beb58546.mp3")
  assert.equal(t.primary, false, "ledger tracks are never primary")
  assert.equal(t.label, "Nyro · 2026-08-13 14:28 UTC", "persona + published time, never a raw filename")
  assert.equal(t.id, "da2bd7fc-509f-48c4-adf3-0fe6beb58546", "ledger tracks key on the message id")
})

await test("folder tracks come first, ledger tracks after, and ledger never takes primary", async () => {
  const room = await getEpisodeRoom(EP001, {
    episodeVoices: async () => [spoken("aaaa-ledger-voice", { metadata: { episode: EP001 } })],
  })
  assert.ok(room)
  assert.equal(room.audioTracks.length, 5)
  assert.deepEqual(
    room.audioTracks.map((t) => t.corpus),
    ["folder", "folder", "folder", "folder", "ledger"],
  )
  assert.equal(room.audioTracks.filter((t) => t.primary).length, 1)
  assert.equal(room.audioTracks.find((t) => t.primary)?.corpus, "folder")
})

await test("a bound voice without a servable file is an explicit unplayable entry, never dropped", async () => {
  const voiceless = spoken("cccc-text-only", { audio_file: null })
  const room = await getEpisodeRoom(EP323, { episodeVoices: async () => [voiceless] })
  assert.ok(room)
  assert.equal(room.audioTracks.length, 1, "found-but-unservable stays visible (spec:315-341)")
  const t = room.audioTracks[0]
  assert.equal(t.src, undefined)
  assert.match(t.unplayableReason, /no audio file/)
  assert.equal(t.id, "cccc-text-only", "still keyed by message id even with audio_file null")
})

await test("a failed ledger read degrades to folder-only and never breaks the page", async () => {
  const room = await getEpisodeRoom(EP001, {
    episodeVoices: async () => {
      throw new Error("KV is down")
    },
  })
  assert.ok(room, "the room renders")
  assert.equal(room.audioTracks.length, 4, "the folder corpus is untouched")
  assert.ok(room.audioTracks.every((t) => t.corpus === "folder"))
})

/* ── ledgerAudioTracks in isolation ─────────────────────────────────────── */

await test("ledgerAudioTracks orders by timestamp and formats the published time deterministically", () => {
  const tracks = ledgerAudioTracks([
    spoken("later", { timestamp: "2026-08-13T15:00:00.000Z" }),
    spoken("earlier", { timestamp: "2026-08-13T09:05:00.000Z" }),
  ])
  assert.deepEqual(tracks.map((t) => t.id), ["earlier", "later"])
  assert.equal(tracks[0].label, "Nyro · 2026-08-13 09:05 UTC")
})

/* ── companion replies are a conversation, not the episode's recordings ── */

await test("a voice the companion's phone page made goes to companionVoices, never to the Voice card", async () => {
  const reply = spoken("cccc-companion-reply", {
    persona: "mia",
    source: "phone-capture",
    timestamp: "2026-10-12T23:35:15.031841Z",
    origin: { schemaVersion: 1, target: { multiplexer: "tmux", session: "episode-120-mia-companion", pane: "%12" } },
  })
  const room = await getEpisodeRoom(EP323, { episodeVoices: async () => [reply, spoken("dddd-other-voice")] })
  assert.deepEqual(room.audioTracks.map((t) => t.id), ["dddd-other-voice"])
  assert.deepEqual(room.companionVoices, [{
    id: "cccc-companion-reply",
    at: "2026-10-12T23:35:15.031841Z",
    text: "the words that were said",
    persona: "mia",
    source: "phone-capture",
    src: "/api/voice/audio/cccc-companion-reply.mp3",
    session: "episode-120-mia-companion",
  }])
  assert.deepEqual(companionVoicesOf([spoken("eeee")]), [])
})

/* ── the voiced-episodes set: hasAudioHint's honest upstream ────────────── */

await test("voiced = folder audio OR bound ledger voices; a bare structured folder is NOT voiced", async () => {
  const voiced = await computeVoicedEpisodes({
    messages: async () => [spoken("da2bd7fc-509f-48c4-adf3-0fe6beb58546")],
  })
  assert.ok(voiced.has(EP001), "folder audio counts")
  assert.ok(voiced.has(EP323), "a bound ledger voice counts")
  assert.ok(!voiced.has(EP_BARE), "an episode.yaml alone is not a voice — the old hasAudioHint lie")
})

await test("a dead ledger degrades the voiced set to folder evidence only", async () => {
  const voiced = await computeVoicedEpisodes({
    messages: async () => {
      throw new Error("KV is down")
    },
  })
  assert.ok(voiced.has(EP001))
  assert.ok(!voiced.has(EP323))
})

/* ── the chapters agents write (jgwill/Miadi#1347) ───────────────────────── */

const EP587 = "2026-12-03-episode-587-the-threshold-in-practice"
mkdirSync(join(chronicle, EP587, "chapter-02-the-r2-adapter"), { recursive: true })
writeFileSync(join(chronicle, EP587, "chapter-02-the-r2-adapter", "replies.md"), "a reply\n")
writeFileSync(join(chronicle, EP587, "chapter-02-the-r2-adapter", ".hidden"), "")
for (const [file, text] of Object.entries({
  "script.md": "# The script\n",
  "chapter-01-the-hold-script.md": "# Chapter 1 · The hold\n\nWords.\n",
  "chapter-01-the-hold-tts-readiness.md": "ready\n",
  "chapter-01-the-hold.ogg": "audio-bytes",
  "chapter-07-when-a-seat-compacts.md": "No heading here.\n",
  "chapter-08-simple-take-iris.md": "# Chapter 8 · Simply, for Iris\n",
  "chapter-08-the-companion-decides.md": "# Chapter 8 · The companion decides\n",
  "chapter-choosing-what-to-read.md": "# Choosing\n",
  "interlude-07-08-what-it-holds.md": "# Interlude\n",
  "issue-map.md": "# Map\n",
})) writeFileSync(join(chronicle, EP587, file), text)
writeFileSync(join(chronicle, EP587, "episode.yaml"), `episode: 587
title: The threshold in practice
chapters:
  - id: chapter-08-the-companion-decides
    title: The companion decides on every wake
    state: open
    opened_by: miadi-tmux://mia@gaia:episode-587-mia-companion
    opened_at: 2026-12-22T22:05:48.000Z
    answers: who decides
    relates_to:
      - ref: miadi-screenwalk:2612211301
        relation: opened from
      - ref: miadi-tmux://mia@gaia:other
`)

const { segmentName, segmentAddress, segmentStem, relationHref, segmentForVisitor, alreadySays } = await import(pathToFileURL(join(roomDir, "segments.js")).href)
const focusFile = join(roomDir, "segmentFocus.js")
writeFileSync(focusFile, readFileSync(focusFile, "utf8").replace('from "@miadi/episodic-memory-schema"', `from "${pathToFileURL(join(repoRoot, "packages/episodic-memory-schema/dist/index.js")).href}"`))
const { segmentFocus } = await import(pathToFileURL(focusFile).href)
const threshold = await getEpisodeRoom(EP587, { episodeVoices: async () => [] })

await test("every chapter of an episode is in its room: bare names, two with one number, a folder, its companions", () => {
  assert.deepEqual(threshold.segments.map((s) => [s.id, s.title]), [
    ["chapter-01-the-hold", "The hold"],
    ["chapter-02-the-r2-adapter", "The R2 Adapter"],
    ["chapter-07-when-a-seat-compacts", "When A Seat Compacts"],
    ["interlude-07-08-what-it-holds", "What It Holds"],
    ["chapter-08-simple-take-iris", "Simply, for Iris"],
    ["chapter-08-the-companion-decides", "The companion decides on every wake"],
  ])
  assert.deepEqual(threshold.segments[0].files, ["chapter-01-the-hold-tts-readiness.md"])
  assert.deepEqual(threshold.segments[0].audio.map((t) => t.file), ["chapter-01-the-hold.ogg"])
  assert.deepEqual(threshold.segments[1].files, ["chapter-02-the-r2-adapter/replies.md"])
  assert.equal(threshold.segments[2].scriptMd, "No heading here.\n")
  assert.equal(threshold.scriptMd, "# The script\n")
  assert.deepEqual(threshold.docs.map((d) => d.file), ["chapter-01-the-hold-tts-readiness.md", "chapter-choosing-what-to-read.md", "issue-map.md"])
})

await test("media the factory keeps for an episode plays through the media door, in its chapter when it names one", async () => {
  const D = "1512b8f98d8f1ddb206d641a9ca29a5cc8975aa993e683745092ecf6170d3401"
  const EP_MEDIA = "2026-12-23-episode-990-media-held-by-the-door"
  mkdirSync(join(chronicle, EP_MEDIA))
  writeFileSync(join(chronicle, EP_MEDIA, "chapter-03-strands-script.md"), "# Chapter 3\n")
  writeFileSync(
    join(chronicle, EP_MEDIA, "episode.yaml"),
    [
      "episode: 990",
      "media:",
      `  - address: miadi-media:${D}`,
      '    title: "Chapter 3, strands and cutouts, a review"',
      "    mime: audio/mpeg",
      "    segment: chapter-03-strands",
      `  - address: miadi-media://${"b".repeat(64)}`,
      "    mime: video/mp4",
      "  - address: not-an-address",
      "    mime: audio/mpeg",
      "",
    ].join("\n"),
  )
  const room = await getEpisodeRoom(EP_MEDIA, { episodeVoices: async () => [] })
  const media = room.audioTracks.filter((t) => t.corpus === "media")
  assert.equal(media.length, 1, "video and a malformed address are not played here")
  assert.deepEqual(
    { id: media[0].id, src: media[0].src, label: media[0].label, sub: media[0].sub },
    { id: `miadi-media:${D}`, src: `/media/o/${D}?raw=1`, label: "Chapter 3, strands and cutouts, a review", sub: "chapter-03-strands" },
  )
  const chapter = room.segments.find((s) => s.id === "chapter-03-strands")
  assert.ok(chapter?.audio.some((t) => t.id === media[0].id), "the track sits in the chapter it names")
  const film = (r) => r.pieces.map((p) => [p.kind, p.title, p.versions.map((v) => [v.version ?? null, v.inForce, v.src ?? null])])
  assert.deepEqual(film(room), [["film", `miadi-media:${"b".repeat(12)}`, [[null, true, `/media/o/${"b".repeat(64)}?raw=1`]]]], "a film stands at the top of the page, not in Voice")

  // A film's record lists its versions; the one in force first, a version not stored without a player.
  mkdirSync(join(chronicle, EP_MEDIA, "film", "261214-une-session"), { recursive: true })
  writeFileSync(join(chronicle, EP_MEDIA, "film", "261214-une-session", "film.json"), JSON.stringify({
    schema: "miadi.film.v1", name: "une-session-prend-sa-place", title: "Une session prend sa place", in_force: { version: "v4" },
    versions: [{ version: "v3", seconds: 190 }, { version: "v4", seconds: 202, media: `miadi-media:${"b".repeat(64)}` }],
  }))
  const filmed = await getEpisodeRoom(EP_MEDIA, { episodeVoices: async () => [] })
  assert.equal(filmed.pieces[0].href, "https://media.sanctuaireagentique.com/990/une-session-prend-sa-place")
  assert.deepEqual(film(filmed), [["film", "Une session prend sa place", [["v4", true, `/media/o/${"b".repeat(64)}?raw=1`], ["v3", false, null]]]], "a media: film that a film record holds is shown once")

  // A piece that says it is music leaves the Voice card.
  const yaml = join(chronicle, EP_MEDIA, "episode.yaml")
  const before = readFileSync(yaml, "utf8")
  writeFileSync(yaml, `${before}  - address: miadi-media:${"c".repeat(64)}\n    title: Low strings\n    mime: audio/mpeg\n    kind: music\n`)
  const played = await getEpisodeRoom(EP_MEDIA, { episodeVoices: async () => [] })
  assert.deepEqual(played.pieces.map((p) => p.kind), ["film", "music"])
  assert.equal(played.audioTracks.filter((t) => t.corpus === "media").length, media.length)
  writeFileSync(yaml, before)
})

await test("a chapter's name and address say which of two it is", () => {
  const [one, , , between, iris, decides] = threshold.segments
  const all = threshold.segments
  assert.equal(segmentName(one), "Chapter 1 · The hold")
  assert.equal(segmentName(iris), "Chapter 8 · Simply, for Iris")
  assert.equal(segmentAddress("587", segmentStem(one, all)), "miadi-chronicle://587/chapter-01")
  assert.equal(segmentAddress("587", segmentStem(between, all)), "miadi-chronicle://587/interlude-07")
  assert.equal(segmentAddress("587", segmentStem(decides, all)), "miadi-chronicle://587/chapter-08-the-companion-decides")
})

await test("a chapter's link opens on it, and says so when it names none or two", () => {
  const focus = (reference) => segmentFocus(reference, threshold.segments)
  assert.deepEqual(focus(undefined), {})
  assert.deepEqual(focus("chapter-7"), { id: "chapter-07-when-a-seat-compacts" })
  assert.deepEqual(focus("chapter-08-the-companion-decides"), { id: "chapter-08-the-companion-decides" })
  assert.deepEqual(focus("chapter-08"), {
    id: "chapter-08-simple-take-iris",
    others: ["chapter-08-the-companion-decides"],
    notice: "Two chapters carry the number 8. The other:",
  })
  assert.deepEqual(focus("chapter-12"), { notice: "This episode has no chapter-12." })
  assert.deepEqual(focus("<b>x"), { notice: "This address names no chapter of this episode." })
})

await test("what a chapter relates to opens where it lives, and a session's address stays with people who may write", () => {
  assert.equal(relationHref("miadi-screenwalk:2612211301"), "/screenwalks/2612211301")
  assert.equal(relationHref("jgwill/Miadi#1347"), "https://github.com/jgwill/Miadi/issues/1347")
  assert.equal(relationHref("miadi-chronicle://257"), "/api/chronicle/open?uri=miadi-chronicle%3A%2F%2F257")
  assert.equal(relationHref("javascript:alert(1)"), null)
  assert.equal(relationHref("a take of the evening"), null)
  const seen = segmentForVisitor(threshold.segments[5]).record
  assert.equal(seen.opened_by, "an agent's session")
  assert.ok(alreadySays("# Chapter 1\n\nWhat an episode is, and why.\n", "What an episode is, and why"))
  assert.ok(!alreadySays("# Chapter 1\n\nAnother opening.\n", "What an episode is, and why"))
  assert.ok(!alreadySays(undefined, "What an episode is"))
  assert.deepEqual(seen.relates_to, [{ ref: "miadi-screenwalk:2612211301", relation: "opened from" }])
  assert.equal(seen.answers, "who decides")
})

rmSync(outDir, { recursive: true, force: true })
rmSync(chronicle, { recursive: true, force: true })
console.log(`\n${passed} passed`)
