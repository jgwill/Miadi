import assert from "node:assert/strict"
import test from "node:test"

import {
  TRACING_DOMAINS,
  TRACING_ENTRY_KEYS,
  TRACING_NODE_KIND,
  TRACING_RESOURCES,
  defaultTracingRelation,
  canonicalTracingRelation,
  isTracingId,
  parseTracingRef,
  readEpisodeTracing,
  toEpisodeTracingEntry,
  tracingNodeId,
  tracingReference,
} from "../dist/index.js"

const TRACE = "94e83f1094c14cc1aeaf3d3b2d94e120"
const PROMPT = "miadi-ep120-fork-voice-layer-ingestion-261009"

test("three domains, six resources, a default relation each, and no provider in the vocabulary", () => {
  assert.deepEqual([...TRACING_DOMAINS], ["ceremony", "creative", "eng"])
  assert.deepEqual([...TRACING_RESOURCES], ["trace", "prompt", "session", "dataset", "score-config", "decision"])
  assert.equal(defaultTracingRelation("decision"), "is-traced-in")
  assert.equal(defaultTracingRelation("trace"), "is-traced-in")
  assert.equal(defaultTracingRelation("prompt"), "is-prompted-by")
  assert.equal(defaultTracingRelation("score-config"), "is-assessed-against")
  assert.equal(TRACING_NODE_KIND, "tracing_resource")
  // A metric does not judge: the earlier name reads as the current one, and other names pass through.
  assert.equal(canonicalTracingRelation("is-scored-by"), "is-assessed-against")
  assert.equal(canonicalTracingRelation("generates-with"), "generates-with")
  assert.equal(toEpisodeTracingEntry({ domain: "eng", resource: "score-config", id: "faithfulness", relation: "is-scored-by" }).relation, "is-assessed-against")
  assert.equal(TRACING_ENTRY_KEYS.includes("provider"), false)
  assert.equal(TRACING_ENTRY_KEYS.includes("input"), false)
})

test("a reference is domain/resource/id with an optional prompt version, and the node id is its tail", () => {
  assert.deepEqual(parseTracingRef(`miadi-tracing:ceremony/trace/${TRACE}`), { domain: "ceremony", resource: "trace", id: TRACE })
  assert.deepEqual(parseTracingRef(`MIADI-TRACING://ceremony/prompt/${PROMPT}@2`), { domain: "ceremony", resource: "prompt", id: PROMPT, version: 2 })
  assert.deepEqual(parseTracingRef(`tracing:creative/score-config/cfg_1`), { domain: "creative", resource: "score-config", id: "cfg_1" })
  // A prompt in folders keeps its slashes; the first two segments are the domain and the resource (F13).
  assert.deepEqual(parseTracingRef("miadi-prompt:ceremony/miadi/ep120-fork@2"), { domain: "ceremony", resource: "prompt", id: "miadi/ep120-fork", version: 2 })
  assert.deepEqual(parseTracingRef("miadi-tracing://ceremony/prompt/miadi/ep120-fork"), { domain: "ceremony", resource: "prompt", id: "miadi/ep120-fork" })
  assert.equal(parseTracingRef("miadi-tracing:ceremony/prompt/miadi//ep120-fork"), null, "an empty segment is no id")
  assert.deepEqual(parseTracingRef(`eng/session/sess:abc`), { domain: "eng", resource: "session", id: "sess:abc" })
  // A decision instance: its run's own id in the ledger, or its line's position when the run has none (jgwill/Miadi#1147).
  assert.deepEqual(parseTracingRef("miadi-tracing://eng/decision/isd-20261130134149626"), { domain: "eng", resource: "decision", id: "isd-20261130134149626" })
  assert.deepEqual(parseTracingRef("miadi-tracing:eng/decision/dec-eda180cb-lane_status-20261006011620"), { domain: "eng", resource: "decision", id: "dec-eda180cb-lane_status-20261006011620" })
  assert.deepEqual(parseTracingRef("tracing:eng/decision/plan-read.line-3"), { domain: "eng", resource: "decision", id: "plan-read.line-3" })
  assert.deepEqual(toEpisodeTracingEntry("miadi-tracing:eng/decision/isd-20261130134149626"), { domain: "eng", resource: "decision", id: "isd-20261130134149626" })
  assert.equal(parseTracingRef("miadi-tracing:engineering/decision/isd-1"), null, "the domain's word is eng")
  assert.equal(parseTracingRef(`miadi-tracing:langfuse/trace/${TRACE}`), null, "the provider is not a domain")
  assert.equal(parseTracingRef(`miadi-tracing:ceremony/observation/${TRACE}`), null)
  assert.equal(parseTracingRef(`miadi-tracing:ceremony/trace/`), null)
  assert.equal(parseTracingRef(`miadi-review:${TRACE}`), null)
  assert.equal(parseTracingRef(7), null)
  assert.equal(tracingNodeId("ceremony", "trace", TRACE), `tracing:ceremony/trace/${TRACE}`)
  assert.equal(tracingReference("ceremony", "prompt", PROMPT, 2), `miadi-tracing:ceremony/prompt/${PROMPT}@2`)
  assert.equal(isTracingId("a b"), false)
  assert.equal(isTracingId("a/b"), true, "a folder prompt (F13)")
  assert.equal(isTracingId("a//b"), false)
  assert.equal(isTracingId("/a"), false)
  assert.equal(isTracingId("a/"), false)
  assert.equal(isTracingId("a".repeat(201)), false)
})

test("an entry keeps the manifest's keys; a prompt's id is its name; version reads as a number", () => {
  assert.deepEqual(
    toEpisodeTracingEntry({ domain: "ceremony", resource: "prompt", id: PROMPT, version: "2", label: "draft", relation: "is-prompted-by", added: new Date("2026-10-10T20:00:00Z") }),
    { domain: "ceremony", resource: "prompt", id: PROMPT, version: 2, label: "draft", relation: "is-prompted-by", added: "2026-10-10T20:00:00.000Z" },
  )
  assert.deepEqual(toEpisodeTracingEntry({ domain: "ceremony", resource: "prompt", name: PROMPT }), { domain: "ceremony", resource: "prompt", id: PROMPT })
  assert.deepEqual(
    toEpisodeTracingEntry({ domain: "ceremony", resource: "trace", id: TRACE, name: "Miadi Episode 120 | branching", session: "miadi-chronicle-documentation" }),
    { domain: "ceremony", resource: "trace", id: TRACE, name: "Miadi Episode 120 | branching", session: "miadi-chronicle-documentation" },
  )
  assert.deepEqual(
    toEpisodeTracingEntry({ domain: "creative", resource: "prompt", id: "miadiStory-nfff-NarrativeBeatGalaxy", relation: "generates-with", backstage: ["miadi-chronicle://120", " "] }),
    { domain: "creative", resource: "prompt", id: "miadiStory-nfff-NarrativeBeatGalaxy", relation: "generates-with", backstage: ["miadi-chronicle://120"] },
  )
  assert.deepEqual(toEpisodeTracingEntry(`miadi-tracing:eng/trace/${TRACE}`), { domain: "eng", resource: "trace", id: TRACE })
  assert.equal(toEpisodeTracingEntry({ domain: "langfuse", resource: "trace", id: TRACE }), null)
  assert.equal(toEpisodeTracingEntry({ domain: "ceremony", resource: "trace" }), null)
  assert.equal(toEpisodeTracingEntry({ domain: "ceremony", resource: "trace", id: TRACE, input: "secret" }).input, undefined, "trace input never reads into an entry")
})

test("readEpisodeTracing reads the list, then references, one per domain/resource/id", () => {
  const found = readEpisodeTracing({
    references: ["jgwill/Miadi#769", `miadi-tracing:ceremony/trace/${TRACE}`, `miadi-tracing:eng/prompt/${PROMPT}@3`],
    tracing: [
      { domain: "ceremony", resource: "trace", id: TRACE, name: "n", relation: "is-traced-in" },
      `miadi-tracing:ceremony/prompt/${PROMPT}@2`,
      { domain: "ceremony", resource: "trace", id: TRACE, name: "duplicate" },
      { domain: "ceremony", resource: "nope", id: "x" },
    ],
  })
  assert.deepEqual(
    found.map((e) => [e.domain, e.resource, e.id, e.version, e.declared]),
    [
      ["ceremony", "trace", TRACE, undefined, "tracing"],
      ["ceremony", "prompt", PROMPT, 2, "tracing"],
      ["eng", "prompt", PROMPT, 3, "references"],
    ],
  )
  assert.deepEqual(readEpisodeTracing(null), [])
})

test("the two aliases are read in references: (F5), a trace is never named by its name alone (F19)", () => {
  const held = readEpisodeTracing({ references: ["miadi-prompt:ceremony/foo@2", "miadi-trace:eng/abc123", "miadi-prompt://creative/bar"] })
  assert.deepEqual(held.map((h) => [h.domain, h.resource, h.id, h.version]), [["ceremony", "prompt", "foo", 2], ["eng", "trace", "abc123", undefined], ["creative", "prompt", "bar", undefined]])
  assert.equal(toEpisodeTracingEntry({ domain: "ceremony", resource: "trace", name: "ep120-run" }), null)
  assert.deepEqual(toEpisodeTracingEntry({ domain: "ceremony", resource: "prompt", name: "ep120-run" }), { domain: "ceremony", resource: "prompt", id: "ep120-run" })
})
