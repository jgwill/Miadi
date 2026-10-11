import assert from "node:assert/strict"
import test from "node:test"

import {
  DEFAULT_PROTOTYPE_RELATION,
  PROTOTYPE_ENTRY_KEYS,
  PROTOTYPE_NODE_KIND,
  isPrototypeSlug,
  prototypeNodeId,
  prototypeReference,
  prototypeSlugOf,
  prototypeUrlOf,
  readEpisodePrototypes,
  toEpisodePrototypeEntry,
} from "../dist/index.js"

const SLUG = "miadi-factory-interface-analysis"
const URL = "https://miadi-factory-interface-analysis.vercel.app/"

test("a prototype slug is a name, and its node and reference are derived from it", () => {
  assert.equal(isPrototypeSlug(SLUG), true)
  assert.equal(isPrototypeSlug("../x"), false)
  assert.equal(isPrototypeSlug("a/b"), false)
  assert.equal(isPrototypeSlug(".hidden"), false)
  assert.equal(isPrototypeSlug(""), false)
  assert.equal(prototypeNodeId(SLUG), `prototype:${SLUG}`)
  assert.equal(prototypeReference(SLUG), `miadi-prototype:${SLUG}`)
  assert.equal(prototypeSlugOf(`miadi-prototype:${SLUG}`), SLUG)
  assert.equal(prototypeSlugOf(`MIADI-PROTOTYPE://${SLUG}/anything`), null, "a prototype address carries no path; the chip parser agrees (F17)")
  assert.equal(prototypeSlugOf(`miadi-review:${SLUG}`), null)
  assert.equal(prototypeSlugOf("miadi-prototype:../x"), null)
  assert.equal(PROTOTYPE_NODE_KIND, "miadi_prototype")
  assert.equal(DEFAULT_PROTOTYPE_RELATION, "is-prototyped-in")
  assert.equal(PROTOTYPE_ENTRY_KEYS.includes("editor"), false, "the editing address never has a manifest key")
})

test("a published address is https with no credentials", () => {
  assert.equal(prototypeUrlOf(URL), URL)
  assert.equal(prototypeUrlOf(" https://example.com/p "), "https://example.com/p")
  assert.equal(prototypeUrlOf("http://example.com/p"), null)
  assert.equal(prototypeUrlOf("https://user:pw@example.com/p"), null)
  assert.equal(prototypeUrlOf("not a url"), null)
  assert.equal(prototypeUrlOf(7), null)
})

test("an entry keeps the manifest's keys and drops what is not a prototype", () => {
  assert.deepEqual(
    toEpisodePrototypeEntry({
      id: SLUG,
      title: "Miadi Factory Interface Analysis",
      url: URL,
      made_with: "v0",
      source: "jgwill/Miadi:packages/ep120-factory-interface-analysis/app",
      commit: "8716774d",
      issue: "jgwill/Miadi#757",
      relation: "is-prototyped-in",
      reads: ["miadi-tracing:ceremony/trace/94e83f1094c14cc1aeaf3d3b2d94e120", " ", "jgwill/Miadi#754"],
      added: new Date("2026-10-10T20:00:00Z"),
      editor: "https://v0.app/x",
    }),
    {
      id: SLUG,
      title: "Miadi Factory Interface Analysis",
      url: URL,
      made_with: "v0",
      source: "jgwill/Miadi:packages/ep120-factory-interface-analysis/app",
      commit: "8716774d",
      issue: "jgwill/Miadi#757",
      relation: "is-prototyped-in",
      reads: ["miadi-tracing:ceremony/trace/94e83f1094c14cc1aeaf3d3b2d94e120", "jgwill/Miadi#754"],
      added: "2026-10-10T20:00:00.000Z",
    },
    "an editor key written by hand is not read; the editing address lives on the node",
  )
  assert.equal(toEpisodePrototypeEntry({ id: SLUG }), null, "no address, no prototype")
  assert.equal(toEpisodePrototypeEntry({ id: SLUG, url: "http://insecure" }), null)
  assert.equal(toEpisodePrototypeEntry({ id: "../x", url: URL }), null)
  assert.equal(toEpisodePrototypeEntry(URL), null)
})

test("readEpisodePrototypes reads the list, then references, one per slug", () => {
  const found = readEpisodePrototypes({
    references: ["jgwill/Miadi#757", `miadi-prototype:${SLUG}`, "miadi-prototype:another-one"],
    prototypes: [
      { id: SLUG, url: URL, relation: "is-prototyped-in" },
      { id: SLUG, url: "https://dup.example/" },
      { id: "no-address" },
    ],
  })
  assert.deepEqual(
    found.map((p) => [p.id, p.declared, p.url]),
    [
      [SLUG, "prototypes", URL],
      ["another-one", "references", ""],
    ],
  )
  assert.deepEqual(readEpisodePrototypes(null), [])
  assert.deepEqual(readEpisodePrototypes({ prototypes: "nope" }), [])
})

test("a miadi-prototype: reference with a path is not a slug (F17)", () => {
  assert.equal(prototypeSlugOf("miadi-prototype:foo/bar"), null)
  assert.equal(prototypeSlugOf("miadi-prototype:foo?mc.show=card#x"), "foo")
})
