import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { companionRepliesDir, readCompanionForks, readCompanionMarks, readCompanionReplies, readCompanionTakes } from "../dist/node.js"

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

test("a reply that answers a mark keeps its mark, only when the id is the loom's and the drawing an absolute .json path", () => {
  const replies = mkdtempSync(join(tmpdir(), "companion-mark-ref-"))
  const line = (id, mark) => JSON.stringify({ id, episode: EP, take: null, text: `reply ${id}`, seat: "s", at: `2026-10-20T03:3${id.length}:00Z`, mark })
  writeFileSync(join(replies, `${EP}.jsonl`), [
    line("a", { id: "m-0mvg4iw5pd4sg", doc: "/srv/ep/diagrams/screenwalk.smdf.json" }),
    line("bb", { id: "M-NOT", doc: "/srv/ep/diagrams/screenwalk.smdf.json" }),
    line("ccc", { id: "m-0mvg4iw5pd4sg", doc: "diagrams/screenwalk.smdf.json" }),
    line("dddd", { id: "m-0mvg4iw5pd4sg", doc: "/srv/ep/../etc/passwd.json" }),
    line("eeeee", { id: "m-0mvg4iw5pd4sg", doc: "/srv/ep/diagrams/screenwalk.smdf.yaml" }),
  ].join("\n"))
  const read = readCompanionReplies(replies, EP)
  assert.deepEqual(read.map((r) => [r.id, r.mark ?? null]), [
    ["a", { id: "m-0mvg4iw5pd4sg", doc: "/srv/ep/diagrams/screenwalk.smdf.json" }],
    ["bb", null],
    ["ccc", null],
    ["dddd", null],
    ["eeeee", null],
  ])
})

function markFixture() {
  const dir = join(mkdtempSync(join(tmpdir(), "companion-marks-")), EP)
  const diagrams = join(dir, "diagrams")
  mkdirSync(join(diagrams, "checkable-handoff", "a", "b"), { recursive: true })
  const person = { id: "node:human:1", name: "Guillaume", role: "person" }
  const mia = { id: "mia", name: "Mia", role: "agent" }
  writeFileSync(join(diagrams, "screenwalk.smdf.json"), JSON.stringify({ stateMachine: { settings: { name: "Screenwalk" }, state: { name: "Root" } } }))
  writeFileSync(join(diagrams, "screenwalk.smdf.marks.json"), JSON.stringify({
    doc: "screenwalk.smdf.json",
    marks: [
      {
        id: "m-0mvg4iw5pd4sg", kind: "comment", elements: ["state:Witnessing", 7], level: "Root", text: "One more machine in between?",
        author: person, at: "2026-10-20T03:28:41.292Z", status: "answered",
        replies: [
          { author: person, text: "Are you replying to me here", at: "2026-10-20T03:29:46.215Z" },
          { author: mia, text: "Yes, I answer here now.", at: "2026-10-20T03:33:32.210Z" },
          { author: { name: "Nobody" }, text: "no role", at: "2026-10-20T03:34:00Z" },
        ],
      },
      { id: "m-0mvg4lhv40b6v", text: "x".repeat(5000), author: person, at: "2026-10-20T03:30:00Z", status: "resolved", region: { x: 1, y: 2, width: 30, height: 40 } },
      { id: "bad id", text: "dropped", author: person, at: "2026-10-20T03:31:00Z" },
      { id: "m-0mvg4zzzzzzzz", text: "", author: person, at: "2026-10-20T03:31:00Z" },
    ],
  }))
  writeFileSync(join(diagrams, "screenwalk.erdf.marks.json"), "{ torn")
  writeFileSync(join(diagrams, "checkable-handoff", "record.erdf.marks.json"), JSON.stringify({
    marks: [{ id: "m-0mvg524za8vur", elements: ["entity:Screenwalk"], text: "What is this?", author: person, at: "2026-10-20T03:43:39.190Z", status: "open" }],
  }))
  writeFileSync(join(diagrams, "checkable-handoff", "a", "b", "deep.smdf.marks.json"), JSON.stringify({
    marks: [{ id: "m-0mvg600000001", text: "three folders down", author: person, at: "2026-10-20T04:00:00Z" }],
  }))
  mkdirSync(join(diagrams, "checkable-handoff", "a", "b", "c"), { recursive: true })
  writeFileSync(join(diagrams, "checkable-handoff", "a", "b", "c", "deeper.smdf.marks.json"), JSON.stringify({
    marks: [{ id: "m-0mvg600000002", text: "four folders down", author: person, at: "2026-10-20T04:00:00Z" }],
  }))
  mkdirSync(join(diagrams, ".hidden"), { recursive: true })
  writeFileSync(join(diagrams, ".hidden", "h.smdf.marks.json"), JSON.stringify({
    marks: [{ id: "m-0mvg600000003", text: "hidden", author: person, at: "2026-10-20T04:00:00Z" }],
  }))
  symlinkSync(join(diagrams, "checkable-handoff"), join(diagrams, "linked"))
  return { dir, diagrams }
}

test("marks are read from the drawings' sidecars, three folders deep at most, each with its drawing and thread", () => {
  const { dir, diagrams } = markFixture()
  const marks = readCompanionMarks(dir)
  assert.deepEqual(marks.map((m) => [m.id, m.drawing, m.title ?? null]), [
    ["m-0mvg4iw5pd4sg", "screenwalk.smdf.json", "Screenwalk"],
    ["m-0mvg4lhv40b6v", "screenwalk.smdf.json", "Screenwalk"],
    ["m-0mvg524za8vur", "checkable-handoff/record.erdf.json", null],
    ["m-0mvg600000001", "checkable-handoff/a/b/deep.smdf.json", null],
  ], "the torn sidecar, a mark without an id or words, a fourth folder, a hidden folder and a link are left out")
  const [first, second, third] = marks
  assert.deepEqual(first, {
    id: "m-0mvg4iw5pd4sg",
    doc: join(diagrams, "screenwalk.smdf.json"),
    drawing: "screenwalk.smdf.json",
    title: "Screenwalk",
    elements: ["state:Witnessing"],
    text: "One more machine in between?",
    author: { name: "Guillaume", role: "person" },
    at: "2026-10-20T03:28:41.292Z",
    lastAt: "2026-10-20T03:33:32.210Z",
    status: "answered",
    replies: [
      { author: { name: "Guillaume", role: "person" }, text: "Are you replying to me here", at: "2026-10-20T03:29:46.215Z" },
      { author: { name: "Mia", role: "agent" }, text: "Yes, I answer here now.", at: "2026-10-20T03:33:32.210Z" },
    ],
  }, "no author id leaves the module")
  assert.equal(second.text.length, 4000)
  assert.equal(second.area, true)
  assert.equal(second.lastAt, second.at)
  assert.equal(third.status, "open")
  assert.deepEqual(readCompanionMarks(join(dir, "nowhere")), [])
})

test("an episode with many marks gives its latest forty", () => {
  const dir = join(mkdtempSync(join(tmpdir(), "companion-marks-many-")), EP)
  mkdirSync(join(dir, "diagrams"), { recursive: true })
  const person = { name: "Guillaume", role: "person" }
  const marks = Array.from({ length: 45 }, (_, i) => ({ id: `m-${String(i).padStart(4, "0")}`, text: `mark ${i}`, author: person, at: `2026-10-20T03:${String(i).padStart(2, "0")}:00Z` }))
  writeFileSync(join(dir, "diagrams", "wave.smdf.marks.json"), JSON.stringify({ marks }))
  const read = readCompanionMarks(dir)
  assert.equal(read.length, 40)
  assert.equal(read[0].id, "m-0005")
  assert.equal(read.at(-1).id, "m-0044")
})
