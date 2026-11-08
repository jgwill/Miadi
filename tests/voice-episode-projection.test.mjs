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
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs"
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
    .replace('from "./getManifest"', 'from "./getManifest.js"'),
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

rmSync(outDir, { recursive: true, force: true })
rmSync(chronicle, { recursive: true, force: true })
console.log(`\n${passed} passed`)
