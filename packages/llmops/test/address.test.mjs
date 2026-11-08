import test from "node:test"
import assert from "node:assert/strict"
import { canonicalAddress, formatAddress, parseAddress } from "../dist/index.js"

const TRACE = "d87a4c119eb24fb4a718c29e130bd642"

test("the canonical form reads every resource and names its class and capability", () => {
  const a = parseAddress(`miadi-tracing:ceremony/trace/${TRACE}`)
  assert.equal(a.canonical, `miadi-tracing:ceremony/trace/${TRACE}`)
  assert.equal(a.short, `miadi-trace:ceremony/${TRACE}`)
  assert.deepEqual([a.domain, a.resource, a.id, a.class, a.capability], ["ceremony", "trace", TRACE, "record", "tracing"])
  const s = parseAddress("miadi-tracing:creative/session/s-1")
  assert.equal(s.short, undefined, "a session has no per-capability form")
  assert.equal(parseAddress("miadi-tracing:eng/dataset/d-1").capability, "dataset-management")
})

test("the per-capability forms rewrite to the canonical form", () => {
  assert.equal(canonicalAddress(`miadi-trace:ceremony/${TRACE}`), `miadi-tracing:ceremony/trace/${TRACE}`)
  assert.equal(canonicalAddress("miadi-prompt:creative/miadiStory-x@3"), "miadi-tracing:creative/prompt/miadiStory-x@3")
  assert.equal(canonicalAddress("miadi-score:eng/faithfulness"), "miadi-tracing:eng/score-config/faithfulness")
  const score = parseAddress("miadi-score:eng/faithfulness")
  assert.deepEqual([score.class, score.capability, score.short], ["instrument", "evaluation", "miadi-score:eng/faithfulness"])
})

test("a held miadi-tracing: address keeps resolving, with // and a folder prompt", () => {
  assert.equal(canonicalAddress("miadi-tracing://ceremony/prompt/folder/name@2"), "miadi-tracing:ceremony/prompt/folder/name@2")
  assert.equal(canonicalAddress("MIADI-PROMPT://ceremony/folder/name"), "miadi-tracing:ceremony/prompt/folder/name")
})

test("an address names its domain: a form without one names nothing", () => {
  for (const input of [`miadi-trace:${TRACE}`, "miadi-prompt:name@2", `trace:ceremony/${TRACE}`, `prompt:ceremony/x`, "miadi-score:x", `miadi-tracing:story/trace/${TRACE}`, `tracing:ceremony/trace/${TRACE}`, `ceremony/trace/${TRACE}`, "miadi-metric:eng/x", "", null]) {
    assert.equal(parseAddress(input), null, String(input))
  }
})

test("formatAddress writes either spelling", () => {
  const ref = { domain: "creative", resource: "prompt", id: "miadiWrite-x", version: 2 }
  assert.equal(formatAddress(ref), "miadi-tracing:creative/prompt/miadiWrite-x@2")
  assert.equal(formatAddress(ref, { form: "short" }), "miadi-prompt:creative/miadiWrite-x@2")
  assert.equal(formatAddress({ domain: "eng", resource: "dataset", id: "d" }, { form: "short" }), "miadi-tracing:eng/dataset/d")
})

test("no form names the provider", () => {
  for (const input of [`miadi-trace:ceremony/${TRACE}`, "miadi-prompt:creative/x@1", "miadi-score:eng/x"]) {
    const a = parseAddress(input)
    assert.doesNotMatch(JSON.stringify(a), /langfuse/i)
  }
})

test("a skill has its own address and is never a miadi-tracing resource", async () => {
  const { parseSkillAddress, formatSkillAddress } = await import("../dist/index.js")
  assert.deepEqual(parseSkillAddress("miadi-skill:eng/miadi-llmops@3"), { domain: "eng", name: "miadi-llmops", canonical: "miadi-skill:eng/miadi-llmops@3", class: "instrument", capability: "skill-management", version: 3 })
  assert.equal(parseSkillAddress("miadi-skill://ceremony/x").canonical, "miadi-skill:ceremony/x")
  assert.equal(formatSkillAddress({ domain: "creative", name: "x", version: 2 }), "miadi-skill:creative/x@2")
  for (const bad of ["miadi-skill:x", "miadi-tracing:eng/skill/x", "miadi-prompt:eng/x"]) assert.equal(parseSkillAddress(bad), null, bad)
  assert.equal(parseAddress("miadi-skill:eng/x"), null, "parseAddress keeps its five resources")
  assert.equal(parseAddress("miadi-tracing:eng/skill/x"), null)
})
