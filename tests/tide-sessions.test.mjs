// The cockpit's Sessions tab reads the binding line beside the panes now (lib/tide-sessions.ts,
// jgwill/Miadi#1190). Run: node --experimental-transform-types --test tests/tide-sessions.test.mjs
import { test } from "node:test"
import assert from "node:assert/strict"
import { foldAgentSessions, sessionPlaces, placeMatches, compactPlace } from "../lib/tide-sessions.ts"

const start = (id, at, tmux, extra = {}) => ({ event: "session.start", session_id: id, at, host: "gaia", agent: "claude", tmux: tmux ? { session: tmux, pane_id: "%9" } : null, ...extra })
const end = (id, at, source) => ({ event: "session.end", session_id: id, at, host: "gaia", source })

const lines = [
  start("aaaaaaaa-1", "2026-12-01T10:00:00Z", "backup", { launch_alias: "claudeyolo", team: { id: "T1" }, episode: { id: "2026-12-04-episode-588-x" }, cwd: "/a/src/gaia" }),
  start("bbbbbbbb-2", "2026-12-03T10:00:00Z", "backup"),
  start("cccccccc-3", "2026-12-03T11:00:00Z", "kherix-hermenia"),
  end("cccccccc-3", "2026-12-03T12:00:00Z", "other"),
  start("dddddddd-4", "2026-12-02T09:00:00Z", "done-work"),
  end("dddddddd-4", "2026-12-02T10:00:00Z", "prompt_input_exit"),
  start("eeeeeeee-5", "2026-12-04T09:00:00Z", "live-one"),
  start("ffffffff-6", "2026-12-04T09:00:00Z", "elsewhere", { host: "223cf84a724f" }),
  start("99999999-7", "2026-12-04T08:00:00Z", null),
  "not an object",
  { event: "session.start" },
]

test("fold: one record per session of this host, newest event decides how it ended", () => {
  const f = foldAgentSessions(lines, "gaia")
  assert.equal(f.size, 6)
  assert.equal(f.has("ffffffff-6"), false)
  const a = f.get("aaaaaaaa-1")
  assert.equal(a.launch_alias, "claudeyolo")
  assert.equal(a.team, "T1")
  assert.equal(a.episode, "2026-12-04-episode-588-x")
  assert.equal(a.tmux_session, "backup")
  assert.equal(a.ended, false)
  assert.equal(f.get("cccccccc-3").end_source, "other")
  assert.equal(f.get("dddddddd-4").end_source, "prompt_input_exit")
})

test("places: running, cut by a kill or a crash, exited by a person", () => {
  const panes = [
    { session: "backup", pane_id: "%3", command: "bash", agent: null },
    { session: "kherix-hermenia", pane_id: "%4", command: "bash", agent: null },
    { session: "live-one", pane_id: "%5", command: "claude", agent: { kind: "claude", state: "running", session_id: "eeeeeeee-5" } },
    { session: "only-a-shell", pane_id: "%6", command: "bash", agent: null },
  ]
  const { places, counts } = sessionPlaces(foldAgentSessions(lines, "gaia").values(), panes)
  const by = Object.fromEntries(places.map(p => [p.key, p]))
  assert.equal(by["live-one"].state, "running")
  assert.equal(by["live-one"].running_pane, "%5")
  assert.equal(by["backup"].state, "cut")
  assert.equal(by["backup"].current.session_id, "bbbbbbbb-2", "the newest session under the name")
  assert.deepEqual(by["backup"].earlier.map(e => e.session_id), ["aaaaaaaa-1"])
  assert.equal(by["backup"].tmux_open, true)
  assert.equal(by["kherix-hermenia"].state, "cut", "a session.end from a kill is a cut")
  assert.equal(by["done-work"].state, "exited")
  assert.equal(by["done-work"].tmux_open, false)
  assert.deepEqual(counts, { running: 1, cut: 2, exited: 1, all: 4, shells_only: 1, open_down: 2, no_tmux: 1 })
  assert.equal(places[0].key, "live-one", "newest first")
})

test("search: every word is found in the place, its ids, team, episode or folder", () => {
  const { places } = sessionPlaces(foldAgentSessions(lines, "gaia").values(), [])
  const backup = places.find(p => p.key === "backup")
  assert.equal(placeMatches(backup, "back"), true)
  assert.equal(placeMatches(backup, "aaaaaaaa"), true, "an earlier session's id finds its place")
  assert.equal(placeMatches(backup, "backup kherix"), false)
  assert.equal(placeMatches(backup, "  "), true)
  assert.equal(compactPlace(backup).earlier.length, 0)
  assert.equal(compactPlace(backup).earlier_count, 1)
  assert.equal(compactPlace(backup, true).earlier.length, 1)
})
