import assert from "node:assert/strict"
import test from "node:test"
import { artefactNodeId, artefactOpenRoute, extractArtefactUris, findTextReferences, isArtefactUri, parseArtefactUri } from "../dist/references.js"

const NB = "0ae51b4c-8ed2-4ee2-a641-2c7e88b7e2ea"
const TRACE = "94e83f1094c14cc1aeaf3d3b2d94e120"
const PROMPT = "miadi-ep120-fork-voice-layer-ingestion-261009"

test("a notebook address is its uuid, a prototype its slug, a tracing resource its domain/resource/id", () => {
  assert.equal(isArtefactUri(`miadi-notebook:${NB}`), true)
  assert.equal(isArtefactUri("miadi-foundation:x"), false)
  const nb = parseArtefactUri(`miadi-notebook://${NB.toUpperCase()}?mc.show=card#files`)
  assert.deepEqual([nb.kind, nb.id, nb.options, nb.fragment, nb.canonical], ["notebook", NB, { show: "card" }, "files", `miadi-notebook:${NB}?mc.show=card#files`])
  const pr = parseArtefactUri("miadi-prototype:miadi-factory-interface-analysis")
  assert.deepEqual([pr.kind, pr.id, pr.canonical], ["prototype", "miadi-factory-interface-analysis", "miadi-prototype:miadi-factory-interface-analysis"])
  const tr = parseArtefactUri(`miadi-tracing:ceremony/trace/${TRACE}`)
  assert.deepEqual([tr.kind, tr.id, tr.tracing], ["tracing", `ceremony/trace/${TRACE}`, { domain: "ceremony", resource: "trace", id: TRACE }])
  assert.equal(artefactNodeId(nb), `notebook:${NB}`)
  assert.equal(artefactNodeId(tr), `tracing:ceremony/trace/${TRACE}`)
  assert.equal(artefactOpenRoute(pr), "/api/chronicle/open?uri=miadi-prototype%3Amiadi-factory-interface-analysis")
})

test("a decision instance's address is a tracing address (jgwill/Miadi#1147)", () => {
  const d = parseArtefactUri("miadi-tracing://eng/decision/isd-20261130134149626")
  assert.deepEqual([d.kind, d.id, d.canonical, d.tracing], ["tracing", "eng/decision/isd-20261130134149626", "miadi-tracing:eng/decision/isd-20261130134149626", { domain: "eng", resource: "decision", id: "isd-20261130134149626" }])
  assert.equal(artefactNodeId(d), "tracing:eng/decision/isd-20261130134149626")
  assert.equal(parseArtefactUri("miadi-tracing:eng/decision/plan-read.line-3").tracing.id, "plan-read.line-3", "a run with no id of its own is named by its line")
  const [inText] = findTextReferences("Decided in miadi-tracing://eng/decision/isd-20261130134149626 on that day.")
  assert.deepEqual([inText.kind, inText.form, parseArtefactUri(inText.uri).tracing.resource], ["tracing", "bare", "decision"])
  assert.equal(parseArtefactUri("miadi-tracing:engineering/decision/isd-1"), null)
})

test("miadi-trace: and miadi-prompt: are aliases that canonicalise to the tracing scheme", () => {
  const t = parseArtefactUri(`miadi-trace:ceremony/${TRACE}`)
  assert.deepEqual([t.kind, t.canonical, t.tracing.resource], ["tracing", `miadi-tracing:ceremony/trace/${TRACE}`, "trace"])
  const p = parseArtefactUri(`miadi-prompt://ceremony/${PROMPT}@2`)
  assert.deepEqual([p.canonical, p.tracing.version], [`miadi-tracing:ceremony/prompt/${PROMPT}@2`, 2])
  assert.equal(parseArtefactUri(`miadi-trace:langfuse/${TRACE}`), null, "a provider is not a domain")
  assert.equal(parseArtefactUri("miadi-notebook:not-a-uuid"), null)
  assert.equal(parseArtefactUri("miadi-prototype:../etc"), null)
  assert.equal(parseArtefactUri(`miadi-tracing:ceremony/trace/${TRACE}\u001b`), null)
})

test("the scanner finds artefact addresses in links, autolinks and bare text, and names their kind", () => {
  const text = [
    `See [the notebook](miadi-notebook:${NB}) and <miadi-prototype:miadi-factory-interface-analysis>.`,
    `Traced in miadi-tracing:ceremony/trace/${TRACE}, prompted by miadi-prompt:ceremony/${PROMPT}@2.`,
    "`miadi-notebook:0ae51b4c-0000-0000-0000-000000000000` in code is not one.",
  ].join("\n")
  const found = findTextReferences(text).map((r) => [r.kind, r.form, r.uri])
  assert.deepEqual(found, [
    ["notebook", "link", `miadi-notebook:${NB}`],
    ["prototype", "autolink", "miadi-prototype:miadi-factory-interface-analysis"],
    ["tracing", "bare", `miadi-tracing:ceremony/trace/${TRACE}`],
    ["tracing", "bare", `miadi-prompt:ceremony/${PROMPT}@2`],
  ])
  assert.deepEqual(extractArtefactUris(text), [
    `miadi-notebook:${NB}`,
    "miadi-prototype:miadi-factory-interface-analysis",
    `miadi-tracing:ceremony/trace/${TRACE}`,
    `miadi-prompt:ceremony/${PROMPT}@2`,
  ])
})

test("a versioned prompt address names the same node the door writes, without the version (F2)", () => {
  const parsed = parseArtefactUri("miadi-prompt:ceremony/miadi-ep120-fork@2")
  assert.equal(parsed.tracing.version, 2)
  assert.equal(artefactNodeId(parsed), "tracing:ceremony/prompt/miadi-ep120-fork")
  assert.equal(artefactNodeId(parseArtefactUri("miadi-tracing:ceremony/prompt/miadi-ep120-fork")), "tracing:ceremony/prompt/miadi-ep120-fork")
  assert.equal(artefactNodeId(parseArtefactUri("miadi-prototype:miadi-factory-interface-analysis")), "prototype:miadi-factory-interface-analysis")
})

test("a miadi-review: address is a full review uuid, keyed to the review node, linked from bare text and from a directive", () => {
  const REVIEW = "4346d23a-5d83-408f-ab3f-1ac369cb1beb"
  const r = parseArtefactUri(`miadi-review://${REVIEW.toUpperCase()}?mc.show=card`)
  assert.deepEqual([r.kind, r.id, r.options, r.canonical], ["review", REVIEW, { show: "card" }, `miadi-review:${REVIEW}?mc.show=card`])
  assert.equal(artefactNodeId(r), `review:${REVIEW}`, "the node Episode 345 named review:<uuid>")
  assert.equal(artefactOpenRoute(r), `/api/chronicle/open?uri=miadi-review%3A${REVIEW}`)
  assert.equal(parseArtefactUri("miadi-review:3cf740b9"), null, "a short prefix names no review")
  const text = `Held with miadi-review://${REVIEW}. Then {{ miadi-review:${REVIEW} | label="the bridge" }} and miadi-review:3cf740b9.`
  assert.deepEqual(findTextReferences(text).map((x) => [x.kind, x.form]), [["review", "bare"], ["review", "directive"]])
  assert.deepEqual(extractArtefactUris(text), [`miadi-review://${REVIEW}`, `miadi-review:${REVIEW}`], "each spelling as written; the short prefix is not one")
})
