// The entry door's amend route and its title check (Guillaume's brief of 2026-11-26): the entry of a walk already
// registered is read as an amendment of its record, only the parts that differ are replaced, an unchanged item keeps
// who recorded it, and the 100-character limit is checked on the safe title, the field that becomes the YouTube title.
// Ref: jgwill/Miadi#1102.
import assert from "node:assert/strict"
import test from "node:test"
import { amendRegistration, amendmentChanges, amendmentFromEntry, createFromEntry, entryOf, entryProblems, proposalNotes, proposalProblems, registrationBrief } from "../dist/index.js"

const at = "2026-11-26T15:00:00Z"
const guillaume = { kind: "person", name: "Guillaume", id: "node:human:1" }

function pair() {
  return createFromEntry({
    entry: {
      screenwalk: "2611260648",
      episode: "miadi-chronicle://257",
      video: { url: "https://www.youtube.com/watch?v=example", uploaded_title: "screenwalk-2611260648-Developmental Editor Role", duration: "52:37", captions: "none", uploaded_description: null },
      proposal: { safe_title: "screenwalk-2611260648-DefiningTheDevelopmentalEditor", title: "Defining the Developmental Editor", description: "A walk." },
      relations: [
        { id: "continued-by-002", kind: "continues", target: "miadi-screenwalk:2611260729-002", label: "continued by 2611260729-002 (part two)" },
        { id: "sharedspark-personas", kind: "correlates", target: "miadi-chronicle://257", label: "SharedSpark possibility: the four editorial personas", note: "8:26–15:00. For Jerry's hunting." },
      ],
    },
    episodeFolder: "2026-11-14-episode-257-shared-spark",
    at,
    by: guillaume,
  })
}

test("the title is the YouTube title, 100 at most; a longer creative title goes in creative_title and is noted", () => {
  const long = "Building the Developmental Editor — Iris Track: Voice Tokens, Research Issues, Five-Branch Synthesis, and more"
  assert.ok(long.length > 100)
  assert.match(proposalProblems({ safe_title: "screenwalk-2611260729-002-Building", title: long }, "2611260729-002").join(" "), /A YouTube title is 100 characters at most; this one has 110\. A longer creative title goes in creative_title/)
  const names = { safe_title: "screenwalk-2611260729-002-Building", title: "screenwalk-2611260729-002 | Building the Developmental Editor", creative_title: long }
  assert.deepEqual(proposalProblems(names, "2611260729-002"), [])
  assert.match(proposalNotes(names)[0], /creative title has 110 characters.*kept as written in creative_title/)
  const base = { screenwalk: "2611260729-002", episode: "miadi-chronicle://257", video: { url: "https://example.invalid/v" } }
  assert.deepEqual(entryProblems({ ...base, proposal: names }), [])
  assert.deepEqual(entryProblems({ ...base, proposal: { title: long } }).map((p) => p.path), ["proposal"])
  // The creative title is kept on the record and read back in the brief.
  const r = createFromEntry({ entry: { ...base, proposal: names }, episodeFolder: "2026-11-14-episode-257-shared-spark", at, by: guillaume })
  assert.equal(r.rounds[0].proposal.creative_title, long)
  assert.match(registrationBrief(r), /Creative title: Building the Developmental Editor/)
})

test("a correction does not make a registered walk a test record", () => {
  const r = pair()
  const plan = amendmentFromEntry(r, { screenwalk: "2611260648", test: true }, { by: "Iggy", at })
  assert.deepEqual(plan.problems.map((p) => p.path), ["test"])
})

test("a record pasted back as its own entry amends nothing", () => {
  const r = pair()
  const plan = amendmentFromEntry(r, entryOf(r), { by: "Iggy", at })
  assert.deepEqual(plan.parts, {})
  assert.deepEqual(plan.problems, [])
  assert.ok(plan.unchanged.includes("relations") && plan.unchanged.includes("video") && plan.unchanged.includes("proposal"))
  assert.deepEqual(entryProblems(entryOf(r), "amend"), [])
})

test("removing one relation amends relations only, and the kept relation keeps who recorded it", () => {
  const r = pair()
  // A prepared amendment as an agent writes it: the relations it keeps, without their stamps.
  const kept = r.relations.filter((x) => x.id !== "continued-by-002").map(({ by: _by, at: _at, ...x }) => x)
  const plan = amendmentFromEntry(r, { screenwalk: "2611260648", relations: kept, submit: true }, { by: "Guillaume", at: "2026-11-26T18:00:00Z" })
  assert.deepEqual(Object.keys(plan.parts), ["relations"])
  assert.deepEqual(plan.ignored, ["submit"])
  const next = amendRegistration(r, { parts: plan.parts, note: "2611260729-002 states the continues relation; it is not stated twice", by: "Guillaume", at: "2026-11-26T18:00:00Z", expectedRevision: r.revision })
  assert.equal(next.revision, r.revision + 1)
  assert.deepEqual(next.relations.map((x) => x.id), ["sharedspark-personas"])
  assert.equal(next.relations[0].by, r.relations[1].by)
  assert.equal(next.relations[0].at, r.relations[1].at)
  assert.deepEqual(next.amendments.at(-1).parts, ["relations"])
  const changes = amendmentChanges(r, next, ["relations"])
  assert.deepEqual(changes[0].removed, ["continued-by-002"])
  assert.match(changes[0].labels["continued-by-002"], /^continues the shoot of miadi-screenwalk:2611260729-002/)
  assert.match(registrationBrief(next), /sharedspark-personas|four editorial personas/)
})

test("the whole entry pasted with one change amends that part, and a changed item is stamped by the amender", () => {
  const r = pair()
  const e = entryOf(r)
  e.relations = e.relations.map(({ by: _by, at: _at, ...x }) => (x.id === "sharedspark-personas" ? { ...x, note: "8:26–15:30. For Jerry's hunting." } : x))
  const plan = amendmentFromEntry(r, e, { by: "Iggy", at: "2026-11-26T18:00:00Z" })
  assert.deepEqual(Object.keys(plan.parts), ["relations"])
  const next = amendRegistration(r, { parts: plan.parts, note: "a timeframe corrected", by: "Iggy", at: "2026-11-26T18:00:00Z", expectedRevision: r.revision })
  const changed = next.relations.find((x) => x.id === "sharedspark-personas")
  const unchanged = next.relations.find((x) => x.id === "continued-by-002")
  assert.equal(changed.by, "Iggy")
  assert.equal(unchanged.by, r.relations[0].by)
})

test("an entry naming another walk, or holding a field no entry has, is refused by its path", () => {
  const r = pair()
  const plan = amendmentFromEntry(r, { screenwalk: "2611260729-002", relations: [], colour: "gold" }, { by: "Iggy", at })
  assert.deepEqual(plan.problems.map((p) => p.path).sort(), ["colour", "screenwalk"])
})
