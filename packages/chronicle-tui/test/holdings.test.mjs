import { test } from "node:test"
import assert from "node:assert/strict"
import http from "node:http"
import { MiadiApi, artefactDoors, chipText, fileView, holdingsSummary, loadHoldings, referenceDoors } from "../dist/index.js"

process.env.MIADI_WEB_URL = "http://127.0.0.1:3335"
process.env.MIADI_URL_BASE_INTERNAL = "https://miadi.tail.example"
delete process.env.MIADI_URL_BASE

const NB = "6c3f477f-3606-47bf-871c-29bf66a3988e"

test("a notebook, prototype, trace or RISE spec is a chip of its own, never a circle (0.10 showed ○ and opened a circle)", () => {
  const view = fileView(
    `Notes in miadi-notebook:${NB}, built miadi-prototype:ep550-walk, traced at miadi-tracing:ceremony/trace/4b1c and ran miadi-prompt:creative/miadiRun-2610121030-mia-walk@3 under rise://jgwill/Miadi/rispecs/x.spec.md`,
    200,
  )
  assert.deepEqual(view.refs.map((r) => r.kind), ["notebook", "prototype", "tracing", "tracing", "rise"])
  assert.deepEqual(view.refs.map(chipText), [
    "▤ notebook 6c3f477f-3606-47bf-8…",
    "▣ ep550-walk",
    "≋ trace 4b1c",
    "≋ prompt miadiRun-2610121030-mia-walk@3",
    "⌘ Miadi/rispecs/x.spec.md",
  ])
  assert.ok(!view.refs.map(chipText).some((chip) => chip.startsWith("○")))
})

test("each opens through the app's open door on every front, and a RISE spec on GitHub too", async () => {
  const notebook = artefactDoors(`miadi-notebook://${NB}`)
  assert.deepEqual(notebook.doors.map((d) => [d.label, d.url]), [
    ["notebook·local", `http://127.0.0.1:3335/api/chronicle/open?uri=${encodeURIComponent(`miadi-notebook:${NB}`)}`],
    ["notebook·tailnet", `https://miadi.tail.example/api/chronicle/open?uri=${encodeURIComponent(`miadi-notebook:${NB}`)}`],
  ])
  const prompt = artefactDoors("miadi-prompt:creative/miadiRun-2610121030-mia-walk@3")
  assert.match(prompt.doors[0].url, /uri=miadi-tracing%3Acreative%2Fprompt%2FmiadiRun-2610121030-mia-walk/)
  const rise = artefactDoors("rise://jgwill/Miadi/rispecs/x.spec.md")
  assert.deepEqual(rise.doors.map((d) => d.label), ["rise·local", "rise·tailnet", "rise·github"])
  assert.match(rise.doors[2].url, /^https:\/\/github\.com\/jgwill\/Miadi\/blob\/.+\/rispecs\/x\.spec\.md$/)
  // Through the doors a reference opens, as Enter and o use them.
  const [ref] = fileView(`see miadi-prototype:ep550-walk`, 80).refs
  const doors = await referenceDoors({ root: "/", rows: [] }, ref, [])
  assert.equal(doors.doors[0].label, "prototype·local")
})

/** The five routes as the app answered them for episodes 550 and 552 on 2026-10-12. */
async function fakeApp() {
  const server = http.createServer((request, response) => {
    const send = (status, json) => {
      response.writeHead(status, { "content-type": "application/json" })
      response.end(JSON.stringify(json))
    }
    const route = request.url.split("/").pop()
    if (route === "notebooks") return send(200, { notebooks: [{ id: NB, relation: "cites", made_by: "miadisabelle/deepdiver", sources: ["a", "b"], files: ["manifest.json"] }], count: 1 })
    if (route === "prototypes") return send(500, { error: "wheel down" })
    if (route === "tracing") return send(200, { tracing: [{ domain: "ceremony", resource: "prompt", id: "screenwalk-261010", version: 1, label: "draft", relation: "is-scripted-by" }], count: 1 })
    if (route === "rispecs") return send(200, { rispecs: [{ ref: "rise://jgwill/llms-txt/llms-rise-framework.txt", title: "RISE Framework for LLMs, v1.3.0", commit: "27cf18f", relation: "revises" }], count: 1 })
    if (route === "screenwalks")
      return send(200, { screenwalks: [{ relativePath: "captures/screenwalk-261004-001/screenwalk.json", early: false, record: { screenwalk: "261004-001", reference: "miadi-screenwalk:261004-001", state: "Chronicled", video: { url: "https://youtu.be/idyPM19V95A", title: "the factory finishes what it makes" } } }], count: 1 })
    send(404, {})
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((resolve) => server.close(resolve)) }
}

test("what an episode holds, from its five routes; a route that fails is named and the rest still show", async () => {
  const app = await fakeApp()
  try {
    const { items, errors } = await loadHoldings(new MiadiApi(app.base), "550")
    assert.deepEqual(items.map((i) => [i.kind, i.ref, i.title]), [
      ["notebook", `miadi-notebook:${NB}`, `notebook ${NB}`],
      ["tracing", "miadi-tracing:ceremony/prompt/screenwalk-261010@1", "prompt screenwalk-261010@1"],
      ["rispec", "rise://jgwill/llms-txt/llms-rise-framework.txt", "RISE Framework for LLMs, v1.3.0"],
      ["screenwalk", "miadi-screenwalk:261004-001", "the factory finishes what it makes"],
    ])
    assert.equal(items[0].detail, "cites · miadisabelle/deepdiver · 2 sources · 1 file")
    assert.deepEqual(items[3].extra.map((d) => d.url), ["https://youtu.be/idyPM19V95A"])
    assert.equal(errors.length, 1)
    assert.match(errors[0], /^prototypes: /)
    assert.equal(holdingsSummary(items), "1 notebook · 1 trace or prompt · 1 RISE spec · 1 screenwalk")
  } finally {
    await app.close()
  }
})
