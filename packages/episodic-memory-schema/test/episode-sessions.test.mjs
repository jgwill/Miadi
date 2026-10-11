import assert from "node:assert/strict"
import test from "node:test"
import { observeEpisodeSessions, parseBindingLines } from "../dist/index.js"

const EP = "2026-07-10-episode-120-relational-film-production-media-editor"
const line = (o) => JSON.stringify({ host: "gaia", agent: "claude", ...o })
const JSONL = [
  line({ at: "2026-10-09T15:19:43Z", event: "session.start", session_id: "50991d9b-1", name: { name: "ep120-261009-fork-03-jev" }, tmux: { session: "ep120-261009-fork-03-jev", window: 0, pane: 0, pane_id: "%90" }, team: { id: "unassigned", source: "no rule matched" }, episode: { id: EP, source: "cwd" }, launch_alias: "claudeyolochronicle", argv: ["claude"], cwd: "/x", transcript_path: "/y", pid: 1 }),
  line({ at: "2026-10-09T15:19:40Z", event: "session.start", session_id: "dabd7cfc-2", name: { name: "episode-120-mia-companion" }, tmux: { session: "episode-120-mia-companion", window: 0, pane: 0, pane_id: "%88" }, team: { id: "unassigned" }, episode: { id: EP, source: "cwd" } }),
  line({ at: "2026-10-09T16:00:00Z", event: "session.rename", session_id: "50991d9b-1", name: { name: "ep120-jev-renamed" }, tmux: { session: "ep120-261009-fork-03-jev", window: 0, pane: 1, pane_id: "%91" }, episode: { id: EP, source: "cwd" } }),
  line({ at: "2026-10-09T17:00:00Z", event: "session.end", session_id: "dabd7cfc-2", episode: { id: EP, source: "cwd" } }),
  line({ at: "2026-10-09T18:00:00Z", event: "session.start", session_id: "other-3", episode: { id: "2026-10-01-episode-550-the-screenwalk-as-a-media-type", source: "declared" } }),
  "{not json",
  "",
].join("\n")

test("the binding line projects into one record per session bound to the episode, newest event winning", () => {
  const lines = parseBindingLines(JSONL)
  assert.equal(lines.length, 5, "a torn line is skipped")
  const sessions = observeEpisodeSessions(lines, EP)
  assert.deepEqual(
    sessions.map((s) => [s.session_id, s.name, s.tmux, s.pane_id, s.team?.id, s.ended, s.events, s.last_event]),
    [
      ["dabd7cfc-2", "episode-120-mia-companion", "episode-120-mia-companion:0.0", "%88", "unassigned", true, 2, "session.end"],
      ["50991d9b-1", "ep120-jev-renamed", "ep120-261009-fork-03-jev:0.1", "%91", "unassigned", false, 2, "session.rename"],
    ],
  )
  assert.equal(sessions[1].first_seen, "2026-10-09T15:19:43Z")
  assert.equal(sessions[1].last_seen, "2026-10-09T16:00:00Z")
  assert.equal(sessions[1].launch_alias, "claudeyolochronicle")
  assert.equal(sessions[1].episode_source, "cwd")
  assert.equal(JSON.stringify(sessions).includes("transcript_path"), false, "host paths never enter the record")
  assert.equal(JSON.stringify(sessions).includes('"cwd":'), false)
  assert.deepEqual(observeEpisodeSessions(lines, "2026-07-10-episode-120-diamond-forms-and-relational-media-triage"), [], "a folder is matched exactly, never by number")
})

test("an older line arriving after a newer one does not roll the record back", () => {
  const lines = parseBindingLines(JSONL).reverse()
  const [jev] = observeEpisodeSessions(lines, EP).filter((s) => s.session_id === "50991d9b-1")
  assert.equal(jev.name, "ep120-jev-renamed")
  assert.equal(jev.pane_id, "%91")
  assert.equal(jev.last_event, "session.rename")
  assert.equal(jev.events, 2)
})
