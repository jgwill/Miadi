import test from "node:test"
import assert from "node:assert/strict"
import {
  CREATIVE_READY,
  FACTORY_PROMPT_LABELS,
  FACTORY_PROMPT_LABEL_TERMS,
  factoryLabelsOf,
  isCreativeReady,
  isFactoryPromptLabel,
  promptLabelsOf,
} from "../dist/index.js"
import { fromMiadiRun } from "../dist/missions.js"

const PROMPT = "miadiRun-2610121041-pde-into-miadi-chronicle"

test("creative-ready is the factory's one prompt label, with an English and a French term", () => {
  assert.equal(CREATIVE_READY, "creative-ready")
  assert.deepEqual([...FACTORY_PROMPT_LABELS], ["creative-ready"])
  assert.ok(FACTORY_PROMPT_LABEL_TERMS["creative-ready"].en && FACTORY_PROMPT_LABEL_TERMS["creative-ready"].fr)
  assert.ok(isFactoryPromptLabel("creative-ready"))
  assert.ok(!isFactoryPromptLabel("production") && !isFactoryPromptLabel("Creative-Ready"))
})

test("labels are read from a provider summary, a mission record's prompt and an episode's tracing entry", () => {
  const summary = { name: PROMPT, version: 3, labels: ["production", "creative-ready"] }
  const recordPrompt = { name: PROMPT, version: 2, reference: `miadi-tracing:ceremony/prompt/${PROMPT}@2`, sha256: "ab", labels_at_prepare: ["latest"] }
  const tracingEntry = { domain: "ceremony", resource: "prompt", id: PROMPT, version: 3, label: "creative-ready" }
  assert.deepEqual(promptLabelsOf(summary), ["production", "creative-ready"])
  assert.deepEqual(promptLabelsOf(recordPrompt), ["latest"])
  assert.deepEqual(promptLabelsOf(tracingEntry), ["creative-ready"])
  assert.ok(isCreativeReady(summary) && isCreativeReady(tracingEntry) && !isCreativeReady(recordPrompt))
})

test("labels are trimmed and kept once, in the order given; non-strings and non-references yield nothing", () => {
  assert.deepEqual(promptLabelsOf({ labels: [" creative-ready ", "", 7, null, "latest"], labels_at_prepare: ["latest"], label: "creative-ready" }), ["creative-ready", "latest"])
  assert.deepEqual(promptLabelsOf({ labels: null, label: "   " }), [])
  assert.deepEqual(promptLabelsOf("miadi-prompt:ceremony/x@1"), [])
  assert.deepEqual(promptLabelsOf(null), [])
  assert.equal(isCreativeReady(undefined), false)
})

test("only the factory's own labels are recognised; a provider's labels pass through unread", () => {
  assert.deepEqual(factoryLabelsOf({ labels: ["production", "latest", "creative-ready"] }), ["creative-ready"])
  assert.deepEqual(factoryLabelsOf({ labels: ["production", "latest"] }), [])
})

test("a mission view's prompt carries the labels it was pinned with, and none when the record kept none", () => {
  const record = {
    schema: "miadi-run/mission@1",
    id: `${PROMPT}.v2`,
    state: "prepared",
    prompt: { domain: "ceremony", name: PROMPT, version: 2, reference: `miadi-tracing:ceremony/prompt/${PROMPT}@2`, sha256: "ab", labels_at_prepare: ["latest", "creative-ready"] },
    trace: { domain: "ceremony", id: "t", reference: "miadi-tracing:ceremony/trace/t" },
    episode: { ref: "560" },
    prepared_at: "2026-10-27T10:00:00.000Z",
    launch: { authorized_by: null, at: null, executed: false },
    observations: [],
  }
  const view = fromMiadiRun(record)
  assert.deepEqual(view.prompt.labels, ["latest", "creative-ready"])
  assert.ok(isCreativeReady(view.prompt))
  const { labels_at_prepare, ...older } = record.prompt
  assert.equal("labels" in fromMiadiRun({ ...record, prompt: older }).prompt, false)
})
