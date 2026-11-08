import assert from "node:assert/strict"
import test from "node:test"

import {
  foundationNodeId,
  foundationSlugOf,
  isFoundationSlug,
  foundationNotHeldMark,
  readEpisodeFoundations,
  readFoundationsNotHeld,
  toEpisodeFoundationEntry,
  withFolderFoundations,
} from "../dist/index.js"

const SLUG = "resource-addressing-and-terminal-hypermedia"

test("a slug is a packet directory name and nothing that walks out of one", () => {
  assert.equal(isFoundationSlug(SLUG), true)
  assert.equal(isFoundationSlug("hAWK"), true)
  assert.equal(isFoundationSlug("../etc"), false)
  assert.equal(isFoundationSlug("a/b"), false)
  assert.equal(isFoundationSlug(".hidden"), false)
  assert.equal(isFoundationSlug("a..b"), false)
  assert.equal(isFoundationSlug(""), false)
  assert.equal(isFoundationSlug(7), false)
})

test("foundationSlugOf reads the rootless form and the // form, and nothing else", () => {
  assert.equal(foundationSlugOf(`miadi-foundation:${SLUG}`), SLUG)
  assert.equal(foundationSlugOf(`miadi-foundation://${SLUG}/synthesis.md#through-line`), SLUG)
  assert.equal(foundationSlugOf(`MIADI-FOUNDATION:${SLUG}`), SLUG)
  assert.equal(foundationSlugOf(`miadi-chronicle:${SLUG}`), null)
  assert.equal(foundationSlugOf("miadi-foundation:../x"), null)
})

test("a shared packet is one node; an episode's own packet is keyed by its folder", () => {
  assert.equal(foundationNodeId(SLUG), `foundation:${SLUG}`)
  assert.equal(foundationNodeId("screenwalk", "2026-10-01-episode-550-x"), "foundation:2026-10-01-episode-550-x/screenwalk")
})

test("an episode's own packet takes its path from the source, never from the file", () => {
  assert.deepEqual(toEpisodeFoundationEntry({ slug: "screenwalk", source: "episode", path: "../../elsewhere", version: "9" }), {
    slug: "screenwalk",
    source: "episode",
    path: "foundations/screenwalk",
  })
  assert.deepEqual(toEpisodeFoundationEntry({ slug: SLUG, version: 0.1, relation: "grounded-by" }), {
    slug: SLUG,
    source: "package",
    version: "0.1",
    relation: "grounded-by",
  })
  assert.equal(toEpisodeFoundationEntry({ slug: "../x" }), null)
  assert.equal(toEpisodeFoundationEntry(["x"]), null)
})

test("readEpisodeFoundations reads the list, then references, one per packet", () => {
  const found = readEpisodeFoundations({
    references: ["jgwill/Miadi#713", `miadi-foundation:${SLUG}`, "miadi-foundation:lattice"],
    foundations: [
      { slug: SLUG, source: "package", version: "0.1.6", title: "Resource Addressing", added: new Date("2026-10-02T10:00:00Z") },
      { slug: "screenwalk", source: "episode" },
      { slug: SLUG, title: "duplicate" },
      { nope: true },
    ],
  })
  assert.deepEqual(found, [
    { slug: SLUG, source: "package", version: "0.1.6", title: "Resource Addressing", added: "2026-10-02T10:00:00.000Z", declared: "foundations" },
    { slug: "screenwalk", source: "episode", path: "foundations/screenwalk", declared: "foundations" },
    { slug: "lattice", source: "package", declared: "references" },
  ])
  assert.deepEqual(readEpisodeFoundations(null), [])
})

test("a topic folder the episode wrote is held without a record, unless foundations_not_held names it", () => {
  const manifest = {
    foundations: [{ slug: "screenwalk", source: "episode", relation: "extends" }],
    foundations_not_held: ["draft-notes", "../etc", 7],
  }
  const notHeld = readFoundationsNotHeld(manifest)
  assert.deepEqual(notHeld, ["draft-notes"])
  const topics = [{ slug: "screenwalk", title: "Screenwalk" }, { slug: "draft-notes" }, { slug: "miaco-decompose", title: "Miaco Decompose" }, { slug: "../up" }]
  assert.deepEqual(withFolderFoundations(readEpisodeFoundations(manifest), topics, notHeld), [
    { slug: "screenwalk", source: "episode", path: "foundations/screenwalk", relation: "extends", declared: "foundations" },
    { slug: "miaco-decompose", source: "episode", title: "Miaco Decompose", path: "foundations/miaco-decompose", relation: "grounded-by", declared: "folder" },
  ])
  assert.deepEqual(readFoundationsNotHeld({ foundations_not_held: "draft-notes" }), [])
})

test("a distributed packet set aside under foundations_not_held is not held from its references", () => {
  assert.equal(foundationNotHeldMark("lattice", "package"), "miadi-foundation:lattice")
  assert.equal(foundationNotHeldMark("draft-notes", "episode"), "draft-notes")
  const manifest = {
    references: ["miadi-foundation:lattice/sources.md#ledger", `miadi-foundation:${SLUG}`],
    foundations_not_held: ["miadi-foundation:lattice"],
  }
  assert.deepEqual(readEpisodeFoundations(manifest).map((f) => f.slug), [SLUG])
  assert.deepEqual(readFoundationsNotHeld(manifest), [])
})
