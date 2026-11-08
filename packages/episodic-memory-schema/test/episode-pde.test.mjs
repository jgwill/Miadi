import assert from "node:assert/strict"
import test from "node:test"

import {
  DEFAULT_PDE_RELATION,
  PDE_ENTRY_KEYS,
  isPdeUuid,
  isRelativePdePath,
  pdeFolderOf,
  pdeReference,
  pdeTitleOf,
  pdeUuidOf,
  readEpisodePdes,
  toEpisodePdeEntry,
} from "../dist/index.js"

const ROOT = "a9a728ee-505f-4ceb-ba49-50a2c3a16e3d"
const OTHER = "1c6d8629-5587-4a0e-a001-538f48482f88"

test("a PDE is addressed by its uuid, with or without //, never by a location", () => {
  assert.equal(pdeReference(ROOT), `miadi-pde:${ROOT}`)
  assert.equal(pdeUuidOf(`miadi-pde:${ROOT}`), ROOT)
  assert.equal(pdeUuidOf(`miadi-pde://${ROOT}`), ROOT)
  assert.equal(pdeUuidOf(`MIADI-PDE:${ROOT.toUpperCase()}`), ROOT)
  assert.equal(pdeUuidOf(ROOT), ROOT)
  assert.equal(pdeUuidOf("miadi-pde:not-a-uuid"), null)
  assert.equal(pdeUuidOf(`miadi-pde:${ROOT}/child`), null)
  assert.equal(isPdeUuid(ROOT), true)
  assert.equal(isPdeUuid(ROOT.slice(1)), false)
})

test("a PDE folder name carries the stamp and the uuid miaco wrote", () => {
  assert.deepEqual(pdeFolderOf(`2606101709--${ROOT}`), { stamp: "2606101709", uuid: ROOT })
  assert.equal(pdeFolderOf(`2606101709-${ROOT}`), null)
  assert.equal(pdeFolderOf("node_modules"), null)
})

test("a path is relative and never climbs out", () => {
  assert.equal(isRelativePdePath(`.pde/2606101709--${ROOT}`), true)
  for (const bad of ["/srv/miadi/x/.pde", "../x/.pde", "a/../../b", "C:/x", "a\\b", ""]) assert.equal(isRelativePdePath(bad), false, bad)
  assert.equal(toEpisodePdeEntry({ uuid: ROOT, path: "/abs/.pde" }).path, undefined)
  assert.equal(toEpisodePdeEntry({ uuid: ROOT, path: "./.pde/x/" }).path, ".pde/x")
})

test("an entry keeps the manifest's keys in order and drops a repo that is not owner/repo", () => {
  assert.deepEqual([...PDE_ENTRY_KEYS], ["uuid", "title", "repo", "path", "commit", "engine", "model", "session", "issue", "relation", "added"])
  const e = toEpisodePdeEntry({ uuid: OTHER, repo: "jgwill/Miadi", path: `.pde/2610131206--${OTHER}`, commit: "499f052", relation: DEFAULT_PDE_RELATION, added: new Date("2026-10-13T16:30:00Z") })
  assert.deepEqual(e, { uuid: OTHER, repo: "jgwill/Miadi", path: `.pde/2610131206--${OTHER}`, commit: "499f052", relation: "is-decomposed-in", added: "2026-10-13T16:30:00.000Z" })
  assert.equal(toEpisodePdeEntry({ uuid: OTHER, repo: "not a repo" }).repo, undefined)
  assert.equal(toEpisodePdeEntry({ title: "no uuid" }), null)
})

test("Episode 044's root_pde: field is read as the record of the PDE it names, without a migration", () => {
  const manifest = {
    root_pde: { uuid: ROOT, engine: "copilot", model: "gpt-5-mini", session: "47507c84-cc81-46cf-8dfe-c3b55924f091", dir: `.pde/2606101709--${ROOT}/` },
  }
  assert.deepEqual(readEpisodePdes(manifest), [
    { uuid: ROOT, path: `.pde/2606101709--${ROOT}`, engine: "copilot", model: "gpt-5-mini", session: "47507c84-cc81-46cf-8dfe-c3b55924f091", declared: "root_pde" },
  ])
})

test("pdes: comes first, root_pde fills what it lacks, references add the rest, one entry per uuid", () => {
  const manifest = {
    pdes: [{ uuid: ROOT, title: "teach the foundations" }, { uuid: ROOT, title: "duplicate" }, { title: "invalid" }],
    root_pde: { uuid: ROOT, engine: "copilot" },
    references: [`miadi-pde:${OTHER}`, `miadi-pde:${ROOT}`, "jgwill/Miadi#778", "miadi-prototype:x"],
  }
  assert.deepEqual(readEpisodePdes(manifest), [
    { uuid: ROOT, title: "teach the foundations", engine: "copilot", declared: "pdes" },
    { uuid: OTHER, declared: "references" },
  ])
  assert.deepEqual(readEpisodePdes(null), [])
  assert.deepEqual(readEpisodePdes({ pdes: "not a list" }), [])
})

test("a decomposition titles itself by its primary action and target", () => {
  assert.equal(pdeTitleOf({ result: { primary: { action: "teach", target: "academic foundations" } } }), "teach academic foundations")
  assert.equal(pdeTitleOf({ primary: { action: "outline" } }), "outline")
  assert.equal(pdeTitleOf({ result: {} }), undefined)
  assert.equal(pdeTitleOf(null), undefined)
})
