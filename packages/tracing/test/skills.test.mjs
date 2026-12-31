// The skill versions a trace used, as its tags name them (jgwill/Miadi#1206).
import assert from "node:assert/strict"
import test from "node:test"
import { createTracingService, skillsOfTags, skillTraceTag } from "../dist/index.js"

test("a skill's tag names it and its version, and reads back", () => {
  assert.equal(skillTraceTag({ name: "talking-circle", version: 3 }), "skill:talking-circle@3")
  assert.deepEqual(skillsOfTags(["test", "skill:talking-circle@3", "skill:/u/guillaume/iggy/skills/x@12", "skill:talking-circle@3", "skill:none", "skill:x@0", "skill:@1"]), [
    { name: "talking-circle", version: 3 },
    { name: "/u/guillaume/iggy/skills/x", version: 12 },
  ])
  assert.deepEqual(skillsOfTags(undefined), [])
})

test("a trace is described with the skills it used, and says nothing of them when it has none", async () => {
  const trace = (id) => ({ id, name: "t", ...(id === "with" ? { skills: [{ name: "talking-circle", version: 3 }] } : {}) })
  const service = createTracingService({ name: "fake", configured: () => true, project: async () => ({ id: "p" }), getTrace: async (_d, id) => trace(id) })
  assert.deepEqual((await service.describe("miadi-tracing:ceremony/trace/with")).skills, [{ name: "talking-circle", version: 3 }])
  assert.equal("skills" in (await service.describe("miadi-tracing:ceremony/trace/without")), false)
})
