import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import test from "node:test"

import {
  DEFAULT_NOTEBOOK_RELATION,
  NOTEBOOK_NODE_KIND,
  isNotebookId,
  notebookFolder,
  notebookNodeId,
  notebookReference,
  notebookUrl,
  parseNotebookRef,
  parseNotebookSource,
  readEpisodeNotebooks,
  toEpisodeNotebookEntry,
} from "../dist/index.js"

const here = dirname(fileURLToPath(import.meta.url))
const fixture = (n) => JSON.parse(readFileSync(join(here, "fixtures", "notebooks", `episode${n}.json`), "utf8"))

const ID = "0ae51b4c-8ed2-4ee2-a641-2c7e88b7e2ea"
const URL = `https://notebook.google.com/notebook/${ID}`

test("a notebook id is a uuid; the node, reference, url and folder are derived from it", () => {
  assert.equal(isNotebookId(ID), true)
  assert.equal(isNotebookId(ID.toUpperCase()), true)
  assert.equal(isNotebookId("0ae51b4c"), false)
  assert.equal(isNotebookId(7), false)
  assert.equal(notebookNodeId(ID.toUpperCase()), `notebook:${ID}`)
  assert.equal(notebookReference(ID), `miadi-notebook:${ID}`)
  assert.equal(notebookUrl(ID), URL)
  assert.equal(notebookFolder(ID), `captures/notebook-${ID}`)
  assert.equal(NOTEBOOK_NODE_KIND, "miadi_notebook")
  assert.equal(DEFAULT_NOTEBOOK_RELATION, "cites")
})

test("parseNotebookRef reads the url, the two prefixed forms and a bare uuid, on the notebook origin only", () => {
  assert.deepEqual(parseNotebookRef(URL), { id: ID, url: URL })
  assert.deepEqual(parseNotebookRef(`${URL}/?pli=1`), { id: ID, url: URL })
  assert.deepEqual(parseNotebookRef(`miadi-notebook:${ID}`), { id: ID, url: URL })
  assert.deepEqual(parseNotebookRef(`notebook:${ID.toUpperCase()}`), { id: ID, url: URL })
  assert.deepEqual(parseNotebookRef(ID), { id: ID, url: URL })
  assert.equal(parseNotebookRef(`https://example.com/notebook/${ID}`), null)
  assert.equal(parseNotebookRef("https://notebook.google.com/"), null)
  assert.equal(parseNotebookRef(`miadi-review:${ID}`), null)
  assert.equal(parseNotebookRef(""), null)
  assert.equal(parseNotebookRef(null), null)
})

test("a source line may carry the review version it was read at (Episode 120) or not (Episode 550)", () => {
  assert.deepEqual(parseNotebookSource("miadi-review:e29a4fc3-302a-4309-8ad9-39085ee26283 v10"), {
    reference: "miadi-review:e29a4fc3-302a-4309-8ad9-39085ee26283",
    version: 10,
  })
  assert.deepEqual(parseNotebookSource("miadi-review:d64a2fdf-2dbe-48f9-8199-251e5d01a41f"), {
    reference: "miadi-review:d64a2fdf-2dbe-48f9-8199-251e5d01a41f",
  })
  assert.deepEqual(parseNotebookSource("  miadi-screenwalk:2610061207  "), { reference: "miadi-screenwalk:2610061207" })
  assert.deepEqual(parseNotebookSource("https://youtu.be/HMXMDDe3HIA"), { reference: "https://youtu.be/HMXMDDe3HIA" })
  assert.equal(parseNotebookSource(""), null)
  assert.equal(parseNotebookSource(3), null)
})

test("an entry's folder comes from its id, never from the file, and only when the episode keeps files", () => {
  assert.deepEqual(toEpisodeNotebookEntry({ id: ID.toUpperCase(), path: "../../elsewhere", relation: "cites" }), {
    id: ID,
    url: URL,
    path: `captures/notebook-${ID}`,
    relation: "cites",
  })
  assert.deepEqual(toEpisodeNotebookEntry({ url: URL, files: ["manifest.json", " ", "keep/x.mp4"] }), {
    id: ID,
    url: URL,
    path: `captures/notebook-${ID}`,
    files: ["manifest.json", "keep/x.mp4"],
  })
  assert.deepEqual(toEpisodeNotebookEntry({ id: ID, added: new Date("2026-10-07T17:23:39Z") }), {
    id: ID,
    url: URL,
    added: "2026-10-07T17:23:39.000Z",
  })
  assert.deepEqual(toEpisodeNotebookEntry(URL), { id: ID, url: URL })
  assert.equal(toEpisodeNotebookEntry({ id: "not-a-notebook" }), null)
  assert.equal(toEpisodeNotebookEntry(["x"]), null)
})

test("the three manifests Deep Diver wrote by hand read as one notebook each, exactly as written", () => {
  const ep550 = readEpisodeNotebooks(fixture(550))
  assert.equal(ep550.length, 1, "the url in references: is the same notebook as the list entry")
  assert.equal(ep550[0].id, ID)
  assert.equal(ep550[0].declared, "notebooks")
  assert.equal(ep550[0].path, `captures/notebook-${ID}`)
  assert.equal(ep550[0].relation, "cites")
  assert.match(ep550[0].made_by, /^miadisabelle\/deepdiver/)
  assert.equal(ep550[0].sources.length, 5)
  assert.equal(ep550[0].files.length, 8)
  assert.equal(ep550[0].added, "2026-10-07T17:23:39Z")

  const ep120 = readEpisodeNotebooks(fixture(120))
  assert.equal(ep120.length, 1)
  assert.equal(ep120[0].id, "369b2662-5ad5-4a3d-a96e-ce6a240d74fa")
  assert.deepEqual(ep120[0].sources.map(parseNotebookSource).slice(0, 2), [
    { reference: "miadi-review:e29a4fc3-302a-4309-8ad9-39085ee26283", version: 10 },
    { reference: "miadi-review:aa3bb198-59b2-4108-a452-36d25603d5e3", version: 5 },
  ])
  assert.equal(ep120[0].added, "2026-10-10")

  const ep140 = readEpisodeNotebooks(fixture(140))
  assert.equal(ep140.length, 1)
  assert.equal(ep140[0].id, "53f63f29-10c4-4283-81ce-4ae67d27e9cb")
})

test("a notebook cited only in references: is held, once", () => {
  const found = readEpisodeNotebooks({
    references: ["jgwill/Miadi#707", URL, `miadi-notebook:${ID}`, "https://notebook.google.com/notebook/369b2662-5ad5-4a3d-a96e-ce6a240d74fa"],
  })
  assert.deepEqual(
    found.map((n) => [n.id, n.declared]),
    [
      [ID, "references"],
      ["369b2662-5ad5-4a3d-a96e-ce6a240d74fa", "references"],
    ],
  )
  assert.deepEqual(readEpisodeNotebooks(null), [])
  assert.deepEqual(readEpisodeNotebooks({ notebooks: "not a list" }), [])
})

test("a bare uuid in references: is not a notebook (F16); only the URL and the miadi-notebook: forms are", () => {
  const uuid = "80f50d5b-d5f3-4c82-a6b5-5302db559f5a"
  assert.deepEqual(readEpisodeNotebooks({ references: [uuid, `miadi-review:${uuid}`] }), [])
  assert.equal(readEpisodeNotebooks({ references: [`miadi-notebook:${uuid}`] }).length, 1)
  assert.equal(readEpisodeNotebooks({ notebooks: [uuid] }).length, 1, "in notebooks: a bare uuid is the notebook")
})
