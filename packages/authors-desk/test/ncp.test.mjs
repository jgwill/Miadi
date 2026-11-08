// The desk's three acts become an NCP narrative the bridge can carry onto a belt.
import { test } from "node:test"
import assert from "node:assert/strict"
import { addCard, setCardState, stageCard } from "../dist/index.js"
import { DESK_SCENE_FUNCTION, authorSummary, deskToNcp } from "../dist/ncp.js"
import { validateNcpDocument } from "@miadi/ncp-story-studio/schema"
import { projectNarrative } from "@miadi/ncp-wampum-bridge"
import { ABSTRACT_557, SUGGESTED, sampleDesk } from "./fixtures.mjs"

function threeActs() {
  let desk = sampleDesk()
  desk = addCard(desk, { id: "scene-2", surface: "scene", at: "2026-10-16T09:00:00-04:00", text: "\nThe second chair is moved.\nNobody says who moved it.", cites: [{ address: ABSTRACT_557 }] })
  desk = setCardState(desk, "scene-2", "selected")
  desk = stageCard(desk, { cardId: "scene-2", act: 3, at: "2026-10-16T09:05:00-04:00" })
  desk = addCard(desk, { id: "hook-1", surface: "story-hook", at: "2026-10-16T09:10:00-04:00", text: "What if the room remembers?", title: "The room remembers", state: "selected" })
  desk = stageCard(desk, { cardId: "hook-1", act: 2, at: "2026-10-16T09:12:00-04:00" })
  desk.onstage.title = "The Empty Room"
  return desk
}

test("the author's words only: summary is their title or first line, storytelling their whole text", () => {
  assert.equal(authorSummary("\n  First line.\nSecond.", undefined), "First line.")
  assert.equal(authorSummary("Text", "  Own title "), "Own title")
  assert.equal(authorSummary("   \n  "), undefined)

  const { narrative } = deskToNcp(threeActs())
  const beats = narrative.subtext.storybeats
  assert.deepEqual(beats.map((b) => [b.id, b.sequence]), [["scene-1-r1", 1], ["hook-1-r1", 2], ["scene-2-r1", 3]])
  assert.deepEqual(beats.map((b) => b.summary), [
    "The room where the agents argued is empty now; their chairs still face each other.",
    "The room remembers",
    "The second chair is moved.",
  ])
  assert.equal(beats[2].storytelling, "\nThe second chair is moved.\nNobody says who moved it.")
  assert.ok(beats.every((b) => b.narrative_function === DESK_SCENE_FUNCTION && b.appreciation === "event"))
  assert.ok(JSON.stringify(narrative).indexOf(SUGGESTED) === -1, "a suggestion's text never enters the narrative")
})

test("each act is a moment holding its scenes, in the author's order", () => {
  const { narrative } = deskToNcp(threeActs())
  assert.deepEqual(narrative.storytelling.moments.map((m) => [m.id, m.summary, m.storybeats.map((r) => r.storybeat_id)]), [
    ["act-1", "Setup", ["scene-1-r1"]],
    ["act-2", "Development", ["hook-1-r1"]],
    ["act-3", "Climax and Resolution", ["scene-2-r1"]],
  ])
})

test("citations travel beside the document as provenance", () => {
  const { provenance } = deskToNcp(threeActs())
  assert.deepEqual(provenance.map((p) => [p.beatId, p.act, p.cites]), [
    ["scene-1-r1", 1, ["miadi-chronicle:557/compaction/checkpoint-261015-01/human-abstract.md", "miadi-chronicle:557/compaction/checkpoint-261015-01/terminology-ledger.md#story-level"]],
    ["hook-1-r1", 2, []],
    ["scene-2-r1", 3, [ABSTRACT_557]],
  ])
})

test("the NCP studio's validator accepts it, and still says whose story it is not", () => {
  const result = validateNcpDocument(deskToNcp(threeActs()).document)
  assert.deepEqual(result.errors, [])
  assert.ok(result.warnings.some((w) => /perspective/i.test(w.message)), "no perspective is invented")
  assert.deepEqual(result.extensions_used, ["storybeat.custom_narrative_function"])
})

test("the bridge carries the scenes onto a belt and names what did not cross", () => {
  const { narrative } = deskToNcp(threeActs())
  const { belt, crossing } = projectNarrative(narrative)
  assert.deepEqual(belt.anchors.map((a) => [a.title, a.row, a.col]), [
    ["The room where the agents argued is empty now; their chairs still face each other.", 0, 0],
    ["The room remembers", 0, 1],
    ["The second chair is moved.", 0, 2],
  ])
  const kinds = crossing.notes.map((n) => `${n.kind}:${n.subject}`)
  assert.ok(kinds.includes("order_relaxed:subtext.storybeats"))
  assert.ok(kinds.includes("no_counterpart:storytelling"), "the three acts have no counterpart on a belt")
  assert.ok(kinds.includes("authoring_required:category"))
  assert.equal(belt.category, undefined, "the page never chooses a category")
})

test("an empty stage is an empty narrative, not an error", () => {
  const desk = sampleDesk()
  desk.onstage.acts[0].scenes = []
  const { narrative } = deskToNcp(desk)
  assert.equal(narrative.subtext.storybeats.length, 0)
  assert.deepEqual(validateNcpDocument(deskToNcp(desk).document).errors, [])
})
