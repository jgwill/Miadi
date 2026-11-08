import assert from "node:assert/strict"
import test from "node:test"
import { DEFAULT_RISPEC_RELATION, RISPEC_NODE_KIND, parseRiseRef, readEpisodeRispecs, riseNodeId, riseReference, toEpisodeRispecEntry } from "../dist/index.js"

const HOSTS = [{ prefix: "/src/Miadi/", owner: "jgwill", repo: "Miadi" }]

const TEXT = "rise://jgwill/llms-txt/llms-rise-framework.txt"

test("a rise address is owner, repo and a repository path, with an optional commit; a host path reads as its repository", () => {
  assert.deepEqual(parseRiseRef(`${TEXT}@27cf18f`), { owner: "jgwill", repo: "llms-txt", path: "llms-rise-framework.txt", commit: "27cf18f", reference: `${TEXT}@27cf18f` })
  assert.deepEqual(parseRiseRef("rise:jgwill/Miadi/rispecs/AGENTS.md"), { owner: "jgwill", repo: "Miadi", path: "rispecs/AGENTS.md", reference: "rise://jgwill/Miadi/rispecs/AGENTS.md" })
  assert.deepEqual(parseRiseRef("/src/Miadi/rispecs/pde/03-miaco-upgrade-requirements.rispec.md", { hostPaths: HOSTS }), {
    owner: "jgwill",
    repo: "Miadi",
    path: "rispecs/pde/03-miaco-upgrade-requirements.rispec.md",
    reference: "rise://jgwill/Miadi/rispecs/pde/03-miaco-upgrade-requirements.rispec.md",
  })
  assert.equal(parseRiseRef("rise://jgwill/Miadi/../etc"), null)
  assert.equal(parseRiseRef("rise://jgwill/Miadi/.git/config"), null)
  assert.equal(parseRiseRef("/home/x/rispecs/a.md"), null, "an unknown host path is not read as a repository")
  assert.equal(parseRiseRef("miadi-foundation:x"), null)
  assert.equal(riseNodeId({ owner: "jgwill", repo: "Miadi", path: "rispecs/AGENTS.md" }), "rise:jgwill/Miadi/rispecs/AGENTS.md")
  assert.equal(riseReference("a", "b", "c/d.md", "v1"), "rise://a/b/c/d.md@v1")
  assert.equal(RISPEC_NODE_KIND, "miadi_rispec")
  assert.equal(DEFAULT_RISPEC_RELATION, "is-specified-in")
})

test("an entry keeps the manifest's keys; the commit in the address becomes the commit field; a host path leaves a diagnostic", () => {
  assert.deepEqual(toEpisodeRispecEntry({ ref: `${TEXT}@27cf18f`, title: "RISE Framework for LLMs, v1.3.0", relation: "revises", added: new Date("2026-10-10T22:00:00Z") }), {
    ref: TEXT,
    title: "RISE Framework for LLMs, v1.3.0",
    commit: "27cf18f",
    relation: "revises",
    added: "2026-10-10T22:00:00.000Z",
  })
  assert.deepEqual(
    toEpisodeRispecEntry({ ref: "rise://jgwill/Miadi/rispecs/episode-120-fork-and-harvest/SPEC.md", derived_from: "miadi-prototype:miadi-factory-interface-analysis", system: "miadi-chronicle://120/diagrams/plot-threads" }),
    { ref: "rise://jgwill/Miadi/rispecs/episode-120-fork-and-harvest/SPEC.md", derived_from: "miadi-prototype:miadi-factory-interface-analysis", system: "miadi-chronicle://120/diagrams/plot-threads" },
  )
  const hosted = toEpisodeRispecEntry({ path: "/src/Miadi/rispecs/a.spec.md" }, { hostPaths: HOSTS })
  assert.equal(hosted.ref, "rise://jgwill/Miadi/rispecs/a.spec.md")
  assert.match(hosted.diagnostic, /host path/)
  assert.equal(toEpisodeRispecEntry({ title: "no address" }), null)
})

test("readEpisodeRispecs reads the list, then references, one per file", () => {
  const found = readEpisodeRispecs({
    references: ["jgwill/Miadi#769", `${TEXT}@27cf18f`, "rise://jgwill/etc-claude-code/skills/rise-framework/SKILL.md"],
    rispecs: [{ ref: TEXT, relation: "revises" }, "/src/Miadi/rispecs/AGENTS.md", { ref: TEXT, title: "dup" }],
  }, { hostPaths: HOSTS })
  assert.deepEqual(
    found.map((r) => [r.ref, r.declared, r.commit, Boolean(r.diagnostic)]),
    [
      [TEXT, "rispecs", undefined, false],
      ["rise://jgwill/Miadi/rispecs/AGENTS.md", "rispecs", undefined, true],
      ["rise://jgwill/etc-claude-code/skills/rise-framework/SKILL.md", "references", undefined, false],
    ],
  )
  assert.deepEqual(readEpisodeRispecs(null), [])
})

test("a host path with no hostPaths option is not a spec (F7): the package knows no host", () => {
  assert.equal(parseRiseRef("/src/Miadi/rispecs/AGENTS.md"), null)
  assert.equal(parseRiseRef("/a/src/Miadi-18/rispecs/AGENTS.md", { hostPaths: [] }), null)
})
