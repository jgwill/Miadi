import test from "node:test"
import assert from "node:assert/strict"
import { missionOf, parseMission, resolveSessionRef } from "../dist/index.js"

const TRACE = "0ef81f48c439dd215145819216641f07"
const MISSION = "miadiRun-2610121041-pde-into-miadi-chronicle.v3"

test("full addresses resolve alone, short forms rewritten", () => {
  const r = resolveSessionRef({ session_id: "d547006e", trace: `miadi-trace:ceremony/${TRACE}`, rehydrate_with: "miadi-prompt:ceremony/miadiRun-2610121041-pde-into-miadi-chronicle@3" })
  assert.deepEqual(r, {
    trace: `miadi-tracing:ceremony/trace/${TRACE}`,
    rehydrate_with: "miadi-tracing:ceremony/prompt/miadiRun-2610121041-pde-into-miadi-chronicle@3",
    mission: MISSION,
  })
})

test("a provider session is accepted as the session's record", () => {
  assert.equal(resolveSessionRef({ trace: "miadi-tracing:ceremony/session/s-1" }).trace, "miadi-tracing:ceremony/session/s-1")
})

test("a bare trace id or a mission resolves only with a domain", () => {
  assert.deepEqual(resolveSessionRef({ trace: TRACE, mission: MISSION }), { trace: null, rehydrate_with: null, mission: null })
  const r = resolveSessionRef({ trace: TRACE, mission: MISSION }, { domain: "ceremony" })
  assert.equal(r.trace, `miadi-tracing:ceremony/trace/${TRACE}`)
  assert.equal(r.rehydrate_with, "miadi-tracing:ceremony/prompt/miadiRun-2610121041-pde-into-miadi-chronicle@3")
  assert.equal(r.mission, MISSION)
  assert.equal(resolveSessionRef({ rehydrate_with: MISSION }, { domain: "story" }).rehydrate_with, null, "story is not a domain")
})

test("a prompt that is not pinned cannot rehydrate, and a prompt is not a trace", () => {
  assert.equal(resolveSessionRef({ rehydrate_with: "miadi-prompt:ceremony/x" }).rehydrate_with, null)
  assert.equal(resolveSessionRef({ trace: "miadi-prompt:ceremony/x@1" }).trace, null)
  assert.equal(resolveSessionRef({ rehydrate_with: `miadi-trace:ceremony/${TRACE}` }).rehydrate_with, null)
})

test("mission spelling both ways", () => {
  assert.deepEqual(parseMission(MISSION), { name: "miadiRun-2610121041-pde-into-miadi-chronicle", version: 3 })
  assert.equal(parseMission("miadiRun-x"), null)
  assert.equal(missionOf("miadi-prompt:creative/miadiStory-a@7"), "miadiStory-a.v7")
  assert.equal(missionOf("miadi-prompt:creative/miadiStory-a"), null)
})
