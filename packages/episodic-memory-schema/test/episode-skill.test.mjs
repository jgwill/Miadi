import assert from "node:assert/strict"
import test from "node:test"
import { parseSkillRef, readEpisodeSkills, skillHoldingKey, skillReference, toEpisodeSkillEntry } from "../dist/index.js"

test("a skill address reads to its domain, name and version, // dropped", () => {
  assert.deepEqual(parseSkillRef("miadi-skill://eng/miadi-llmops@3"), { domain: "eng", name: "miadi-llmops", version: 3, reference: "miadi-skill:eng/miadi-llmops@3" })
  assert.deepEqual(parseSkillRef("miadi-skill:ceremony/chronicle-episode"), { domain: "ceremony", name: "chronicle-episode", reference: "miadi-skill:ceremony/chronicle-episode" })
  assert.equal(skillReference("creative", "x", 2), "miadi-skill:creative/x@2")
})

test("a form without a known domain, a folder in the name or a version that is not a positive integer names nothing", () => {
  for (const bad of ["miadi-skill:miadi-llmops", "miadi-skill:story/x", "miadi-skill:eng/a/b", "miadi-skill:eng/Upper", "miadi-skill:eng/a_b", "miadi-skill:eng/x@0", "miadi-skill:eng/x@latest", "miadi-skill:eng/x?y=1", "miadi-tracing:eng/skill/x", "", null, 3]) {
    assert.equal(parseSkillRef(bad), null, String(bad))
  }
})

test("an entry keeps its relation, version, label and evidence, and a version in the address is read when the key is absent", () => {
  assert.deepEqual(toEpisodeSkillEntry({ skill: "miadi-skill:eng/miadi-llmops", relation: "discusses", version: 3, label: "production", evidence: ["jgwill/Miadi#978", "jgwill/Miadi#978"], added: "2026-11-08T00:00:00.000Z" }), {
    skill: "miadi-skill:eng/miadi-llmops",
    relation: "discusses",
    version: 3,
    label: "production",
    evidence: ["jgwill/Miadi#978"],
    added: "2026-11-08T00:00:00.000Z",
  })
  assert.deepEqual(toEpisodeSkillEntry("miadi-skill:eng/x@2"), { skill: "miadi-skill:eng/x", relation: "uses", version: 2 })
})

test("a version in the address wins over the version key, and a version out of range is not kept", () => {
  assert.equal(toEpisodeSkillEntry({ skill: "miadi-skill:eng/x@2", version: 3 }).version, 2)
  assert.equal(toEpisodeSkillEntry({ skill: "miadi-skill:eng/x", version: 99999999999 }).version, undefined)
  assert.equal(toEpisodeSkillEntry({ skill: "miadi-skill:eng/x", version: 0 }).version, undefined)
})

test("an unknown relation reads as uses, and an item that names no skill is no entry", () => {
  assert.equal(toEpisodeSkillEntry({ skill: "miadi-skill:eng/x", relation: "owns" }).relation, "uses")
  for (const bad of [{}, { skill: "x" }, [], null]) assert.equal(toEpisodeSkillEntry(bad), null)
})

test("a manifest holds one entry per skill and version, in its order", () => {
  const held = readEpisodeSkills({
    skills: ["miadi-skill:eng/b@1", { skill: "miadi-skill:eng/a", version: 1 }, { skill: "miadi-skill:eng/a", version: 2 }, "miadi-skill:eng/b@1", "nothing"],
  })
  assert.deepEqual(held.map(skillHoldingKey), ["miadi-skill:eng/b@1", "miadi-skill:eng/a@1", "miadi-skill:eng/a@2"])
  assert.deepEqual(readEpisodeSkills({}), [])
  assert.deepEqual(readEpisodeSkills(null), [])
})
