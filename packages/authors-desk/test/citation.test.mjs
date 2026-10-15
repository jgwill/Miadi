// Backstage material is cited by address, never copied.
import { test } from "node:test"
import assert from "node:assert/strict"
import { checkpointPointer, parseCitationAddress, validateDesk } from "../dist/index.js"
import { ABSTRACT_557, LEDGER_557, REVIEW, TRACE_120, sampleDesk } from "./fixtures.mjs"

const withCite = (cite) => {
  const desk = sampleDesk()
  desk.cards[0].cites = [cite]
  return validateDesk(desk)
}

test("the three named forms parse, with the canonical spelling", () => {
  assert.deepEqual(parseCitationAddress("miadi-chronicle:120"), { kind: "chronicle", canonical: "miadi-chronicle:120" })
  assert.equal(parseCitationAddress(`${REVIEW}?v=5`).kind, "review")
  assert.deepEqual(parseCitationAddress(TRACE_120), { kind: "tracing", canonical: TRACE_120, tracingDomain: "ceremony" })
  assert.equal(parseCitationAddress("miadi-prompt:ceremony/miadiPrototype-authors-desk-storytelling-pipeline-261010@7").canonical,
    "miadi-tracing:ceremony/prompt/miadiPrototype-authors-desk-storytelling-pipeline-261010@7")
})

test("a URL is not an address (the Codex build cited https links)", () => {
  assert.equal(parseCitationAddress("https://miadi-review-service.vercel.app/review/d7dcde0c-8ab2-4cd7-98d6-a2a937ff28fd"), null)
  const r = withCite({ address: "https://github.com/jgwill/Miadi/issues/754" })
  assert.deepEqual(r.errors.map((e) => e.code), ["invalid_address"])
})

test("a short review id is not an address", () => {
  assert.deepEqual(withCite({ address: "miadi-review:d7dcde0c" }).errors.map((e) => e.code), ["invalid_address"])
})

test("a citation that carries the source's text is refused (Pto2 kept an excerpt)", () => {
  const r = withCite({ address: REVIEW, excerpt: "The author's desk buffer…" })
  assert.deepEqual(r.errors.map((e) => [e.code, e.path]), [["copied_material", "$.cards[0].cites[0].excerpt"]])
})

test("a non-canonical spelling is a warning naming the canonical one", () => {
  const r = withCite({ address: "miadi-chronicle://316" })
  assert.deepEqual(r.errors, [])
  assert.deepEqual(r.warnings.map((w) => [w.code, w.expected]), [["non_canonical_address", ["miadi-chronicle:316"]]])
})

test("claim status and story level take their listed values", () => {
  const r = withCite({ address: REVIEW, claimStatus: "true", storyLevel: "sacred" })
  assert.deepEqual(r.errors.map((e) => e.code), ["invalid_value", "invalid_value"])
})

test("a desk card points at a checkpoint layer by its address", () => {
  assert.deepEqual(checkpointPointer(ABSTRACT_557), { episode: "557", checkpoint: "checkpoint-261015-01", layer: "human-abstract" })
  assert.deepEqual(checkpointPointer(LEDGER_557), { episode: "557", checkpoint: "checkpoint-261015-01", layer: "terminology-ledger", anchor: "story-level" })
  assert.deepEqual(checkpointPointer("miadi-chronicle:555/compaction/checkpoint-261015-02"), { episode: "555", checkpoint: "checkpoint-261015-02", layer: null })
  assert.equal(checkpointPointer("miadi-chronicle:552"), null)
  assert.equal(checkpointPointer(REVIEW), null)
})

test("a file in a checkpoint that is not one of its three layers is warned", () => {
  const r = withCite({ address: "miadi-chronicle:557/compaction/checkpoint-261015-01/checksum-result.md" })
  assert.deepEqual(r.errors, [])
  assert.deepEqual(r.warnings.map((w) => w.code), ["unknown_checkpoint_layer"])
})
