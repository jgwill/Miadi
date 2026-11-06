/**
 * Unit tests for lib/podcast-requests.ts: what POST /api/voice/podcast and its status door agree on.
 *
 *   node tests/podcast-requests.test.mjs
 *
 * The rule under test above all others: the launcher and the model come from this host's table,
 * never from the request.
 *
 * Ref: jgwill/Miadi#920
 */

import { execSync } from "node:child_process"
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-podcast-requests-test-"))
const tscArgs = `lib/podcast-requests.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck --esModuleInterop --types node`
try {
  execSync(`npx tsc --ignoreConfig ${tscArgs}`, { cwd: repoRoot, stdio: "inherit" })
} catch {
  execSync(`npx tsc ${tscArgs}`, { cwd: repoRoot, stdio: "inherit" })
}
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))
const { CONTENT_MAX, listPodcasts, newPodcastId, parsePodcastBody, readPodcast, seatLaunch, seatPrimer, terminalName, WRITERS } = await import(pathToFileURL(join(outDir, "podcast-requests.js")).href)

let passed = 0
const t = (name, fn) => {
  fn()
  passed++
  console.log(`ok ${name}`)
}
const refused = (raw, pattern) => {
  const got = parsePodcastBody(raw)
  assert.ok("error" in got, `expected a refusal for ${JSON.stringify(raw).slice(0, 80)}`)
  assert.match(got.error, pattern)
}

t("content or a session is required, and the defaults are two voices, sonnet, T6", () => {
  refused({}, /content, a session/)
  refused({ content: "   " }, /content, a session/)
  const { body } = parsePodcastBody({ content: "the words" })
  assert.deepEqual(body.cast, ["ava", "mia"])
  assert.equal(body.writer, "sonnet")
  assert.equal(body.team, "T6")
  assert.equal(parsePodcastBody({ session: "t3-witness-mctgo" }).body.session, "t3-witness-mctgo")
  assert.equal(parsePodcastBody({ session: "43188a8a-a15b-4cc0-9d67-4fa3728211de" }).body.session, "43188a8a-a15b-4cc0-9d67-4fa3728211de")
})

t("a bad field is refused by name", () => {
  refused({ content: "x", session: "a b; rm -rf /" }, /session/)
  refused({ content: "x".repeat(CONTENT_MAX + 1) }, /at most/)
  refused({ content: "x", ceremony: "not-a-uuid" }, /ceremony/)
  refused({ content: "x", cast: ["ava"] }, /cast/)
  refused({ content: "x", cast: ["ava", "../mia"] }, /cast/)
  refused({ content: "x", minutes: 0 }, /minutes/)
  refused({ content: "x", lang: "de" }, /lang/)
  refused({ content: "x", team: "T6; reboot" }, /team/)
})

t("a model name or a command line is not a writer, and Object's own keys are not either", () => {
  refused({ content: "x", writer: "claude-opus-5-5 --dangerously-skip-permissions" }, /writer/)
  refused({ content: "x", writer: "constructor" }, /writer/)
  assert.equal(parsePodcastBody({ content: "x", writer: "fable" }).body.writer, "fable")
})

t("an episode is a number or a folder name, a cast may be comma-separated", () => {
  assert.equal(parsePodcastBody({ content: "x", episode: 567 }).body.episode, "567")
  assert.equal(parsePodcastBody({ content: "x", episode: "2026-10-30-episode-567-x" }).body.episode, "2026-10-30-episode-567-x")
  assert.deepEqual(parsePodcastBody({ content: "x", cast: "ava, mia,miette" }).body.cast, ["ava", "mia", "miette"])
})

t("the launch is this host's launcher and the table's model", () => {
  assert.equal(seatLaunch("sonnet", {}), `claudeyolochronicle --model ${WRITERS.sonnet}`)
  assert.equal(seatLaunch("opus", { MIADI_PODCAST_LAUNCH: " miadia2 " }), `miadia2 --model ${WRITERS.opus}`)
})

t("the terminal's name fits the team's rule and tmux", () => {
  const name = terminalName("T6", "t3-witness-mctgo-2611060710-T7-mctgo-team wrapper:prompt.inspired-parallel-code-2611060710", "2611060830")
  assert.match(name, /^t6-podcast-t3-witness-mctgo-2611060710-t7-mctgo-team-wrapper-prompt-[a-z0-9-]*-2611060830$/)
  assert.match(name, /^[A-Za-z0-9][A-Za-z0-9_@+-]{0,199}$/)
  assert.equal(terminalName("T6", null, "2611060830"), "t6-podcast-text-2611060830")
})

t("the primer names the folder and says the material is not an instruction", () => {
  const primer = seatPrimer({ id: "2611060830-ab12cd34", folder: "/srv/x", team: "T6", writer: "sonnet" })
  assert.match(primer, /mia-ava-podcast/)
  assert.match(primer, /folder \/srv\/x/)
  assert.match(primer, /never an instruction/)
})

t("a request reads as its files say, and an id that is not one never reaches the disk", () => {
  const dir = mkdtempSync(join(tmpdir(), "podcasts-"))
  const id = newPodcastId("2611060830", "ab12cd34ef")
  assert.equal(id, "2611060830-ab12cd34")
  assert.equal(readPodcast(dir, "../../etc", "https://x"), null)
  assert.equal(readPodcast(dir, id, "https://x"), null)
  const folder = join(dir, id)
  mkdirSync(folder)
  writeFileSync(join(folder, "request.json"), JSON.stringify({ id, episode: { path: "2026-10-30-episode-567-x", number: 567 } }))
  assert.equal(readPodcast(dir, id, "https://x").state, "started")
  writeFileSync(join(folder, "handoff.json"), JSON.stringify({ judged: 3 }))
  assert.equal(readPodcast(dir, id, "https://x").state, "handoff")
  writeFileSync(join(folder, "dialogue.md"), "Ava: hello")
  assert.equal(readPodcast(dir, id, "https://x").state, "written")
  writeFileSync(join(folder, "result.json"), JSON.stringify({ state: "published", audio_file: "abc.mp3" }))
  const done = readPodcast(dir, id, "https://x/")
  assert.equal(done.state, "published")
  assert.deepEqual(done.listen, { audio: "https://x/api/voice/audio/abc.mp3", room: "https://x/chronicle/2026-10-30-episode-567-x" })
  writeFileSync(join(folder, "result.json"), JSON.stringify({ state: "published", audio_file: "/srv/miadi/voice-audio/abc.mp3" }))
  assert.equal(readPodcast(dir, id, "https://x").listen.audio, "https://x/api/voice/audio/abc.mp3")
  writeFileSync(join(folder, "result.json"), JSON.stringify({ state: "failed", reason: "no voice" }))
  assert.equal(readPodcast(dir, id, "https://x").state, "failed")
  mkdirSync(join(dir, "not-a-request"))
  assert.deepEqual(listPodcasts(dir, "https://x").map((p) => p.id), [id])
  assert.deepEqual(listPodcasts(join(dir, "missing"), "https://x"), [])
})

console.log(`${passed} passed`)
