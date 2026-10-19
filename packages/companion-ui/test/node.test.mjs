import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { companionRepliesDir, readCompanionForks, readCompanionReplies, readCompanionTakes } from "../dist/node.js"

const EP = "2026-07-10-episode-120-relational-film-production-media-editor"

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "companion-ui-"))
  const dir = join(root, EP)
  const take = (id, text, extra = {}) => {
    mkdirSync(join(dir, "captures", id), { recursive: true })
    writeFileSync(join(dir, "captures", id, "capture.json"), JSON.stringify({
      schema: "miadi.episode-capture.v1",
      audio: { filename: `${id}.m4a`, relativePath: `captures/${id}/${id}.m4a` },
      transcription: { outputs: [{ language: "en", filename: `transcription_${id}_EN.txt` }] },
      storedAt: extra.storedAt ?? "2026-10-12T19:06:43.000Z",
    }))
    if (text !== null) writeFileSync(join(dir, "captures", id, `transcription_${id}_EN.txt`), `${text}\n`)
    if (extra.purpose) writeFileSync(join(dir, "captures", id, "purpose.json"), JSON.stringify({ purpose: extra.purpose }))
  }
  take("261012150643", "can you hear me")
  take("261009104815", null, { storedAt: "2026-10-09T14:49:05.527Z" })
  take("261012151315", "a note", { purpose: "labelling" })
  mkdirSync(join(dir, "captures", "screenwalk-261009-001"), { recursive: true })
  for (const [name, files] of Object.entries({ jev: ["brief.md", "brief-2.md", "report.md", "report-2.md"], marks: ["brief.md"], "publishing-workflow-automation": ["README.md"] })) {
    mkdirSync(join(dir, "branches", name), { recursive: true })
    for (const f of files) writeFileSync(join(dir, "branches", name, f), "x")
  }
  const state = join(root, "state")
  const replies = join(state, "replies")
  mkdirSync(join(replies, "feedback"), { recursive: true })
  const origin = { user: "mia", host: "gaia", cwd: dir, multiplexer: "tmux", session: "episode-120-mia-companion", pane: "%12" }
  writeFileSync(join(replies, `${EP}.jsonl`), [
    JSON.stringify({ id: "b", episode: EP, take: "261012150643", text: "Yes.", seat: "claude-code@gaia", origin, at: "2026-10-12T19:08:00Z", related: [{ label: "Issue", href: "https://github.com/jgwill/Miadi/issues/781", kind: "link" }, { label: "" }, { label: "bad", href: "javascript:alert(1)" }], loop: { facts: ["x"] } }),
    "{torn",
    JSON.stringify({ id: "a", episode: EP, take: null, text: "Hello.", seat: "claude-code@gaia", origin, at: "2026-10-09T14:32:00Z" }),
    JSON.stringify({ id: "c", episode: "another", text: "Not here.", at: "2026-10-09T14:32:00Z" }),
  ].join("\n"))
  writeFileSync(join(replies, "feedback", `${EP}.jsonl`), [
    JSON.stringify({ reply: "b", value: "down" }),
    JSON.stringify({ reply: "b", value: "up" }),
  ].join("\n"))
  return { dir, state, replies }
}

test("takes are read from their descriptor and English transcript, never their audio", () => {
  const { dir } = fixture()
  const takes = readCompanionTakes(dir)
  assert.deepEqual(takes.map((t) => [t.id, t.text, t.audioPath, t.purpose]), [
    ["261009104815", "", "captures/261009104815/261009104815.m4a", undefined],
    ["261012150643", "can you hear me", "captures/261012150643/261012150643.m4a", undefined],
    ["261012151315", "a note", "captures/261012151315/261012151315.m4a", "labelling"],
  ])
  assert.deepEqual(readCompanionTakes(join(dir, "nowhere")), [])
})

test("replies keep what the conversation shows and leave the origin and the loop on the host", () => {
  const { replies } = fixture()
  const read = readCompanionReplies(replies, EP)
  assert.deepEqual(read.map((r) => r.id), ["a", "b"])
  assert.deepEqual(read[1], {
    id: "b", take: "261012150643", text: "Yes.", seat: "claude-code@gaia", session: "episode-120-mia-companion",
    at: "2026-10-12T19:08:00Z", related: [{ label: "Issue", href: "https://github.com/jgwill/Miadi/issues/781", kind: "link" }], feedback: "up",
  })
  assert.deepEqual(readCompanionReplies(replies, "../etc"), [])
  assert.deepEqual(readCompanionReplies(join(replies, "none"), EP), [])
})

test("a reply that walks the diagram keeps its steps, cleaned to what a board reads", () => {
  const replies = mkdtempSync(join(tmpdir(), "companion-steps-"))
  writeFileSync(join(replies, `${EP}.jsonl`), JSON.stringify({
    id: "w", episode: EP, take: "261012150643", text: "Here. Then there.", seat: "claude-code@gaia", at: "2026-10-18T22:00:00Z",
    steps: [
      { say: "Here.", title: "Start", doc: "/srv/ep/diagrams/wave.smdf.json", spotlight: ["state:Reading", "Reading", 7], region: { x: 0, y: 0, width: 10, height: 20 } },
      { say: "Then there.", doc: "relative.json", focus: "message:9", region: { x: 0, y: 0, width: 0, height: 5 } },
      { say: "", focus: "state:Dropped" },
    ],
  }) + "\n")
  const [reply] = readCompanionReplies(replies, EP)
  assert.deepEqual(reply.steps, [
    { say: "Here.", title: "Start", doc: "/srv/ep/diagrams/wave.smdf.json", spotlight: ["state:Reading"], region: { x: 0, y: 0, width: 10, height: 20 } },
    { say: "Then there.", focus: "message:9" },
  ])
})

test("the replies folder follows the phone page's own order", () => {
  assert.equal(companionRepliesDir({ MIADI_PHONE_CAPTURE_STATE_DIR: "/s" }, "/h"), "/s/replies")
  assert.equal(companionRepliesDir({ XDG_STATE_HOME: "/x" }, "/h"), "/x/miadi-phone-capture/replies")
  assert.equal(companionRepliesDir({}, "/h"), "/h/.local/state/miadi-phone-capture/replies")
})

test("forks are the branch folders that hold a brief, with their latest report", () => {
  const { dir } = fixture()
  assert.deepEqual(readCompanionForks(dir), [
    { name: "jev", brief: "branches/jev/brief.md", report: "branches/jev/report-2.md" },
    { name: "marks", brief: "branches/marks/brief.md" },
  ])
})
