import assert from "node:assert/strict"
import test from "node:test"
import {
  canonicalFeatureRef,
  extractFeatureUris,
  featureCitation,
  featureNodeIdOf,
  featureOpenRoute,
  featurePageRoute,
  featureRefOfNodeId,
  findTextReferences,
  isFeatureUri,
  parseCapabilityUri,
  parseFeatureUri,
  transformDirectives,
} from "../dist/references.js"
import { resolveFeatureRefForTerminal } from "../dist/chronicle-terminal.js"

test("a feature address is <owner>/<repo>/<slug>, // accepted and dropped, naming the mapping's node", () => {
  assert.equal(isFeatureUri("miadi-feature://jgwill/dotagents/musical-composition-review"), true)
  assert.equal(isFeatureUri("miadi-capability:jgwill/x/cli/y"), false)
  const f = parseFeatureUri("miadi-feature://jgwill/dotagents/musical-composition-review")
  assert.deepEqual(
    [f.owner, f.repo, f.slug, f.id, f.canonical, f.nodeId],
    ["jgwill", "dotagents", "musical-composition-review", "jgwill/dotagents/musical-composition-review", "miadi-feature:jgwill/dotagents/musical-composition-review", "feature:jgwill/dotagents#musical-composition-review"],
  )
  assert.equal(featureCitation(f), "miadi-feature://jgwill/dotagents/musical-composition-review")
  assert.equal(canonicalFeatureRef(f), "miadi-feature:jgwill/dotagents/musical-composition-review")
  assert.equal(featureNodeIdOf(f), "feature:jgwill/dotagents#musical-composition-review")
  assert.equal(featureRefOfNodeId("feature:jgwill/smcraft#erd"), "miadi-feature:jgwill/smcraft/erd")
  assert.equal(featureRefOfNodeId("repository:jgwill/smcraft"), null)
})

test("options and fragment fold; the page and the open door", () => {
  const f = parseFeatureUri("miadi-feature:jgwill/Miadi/authors-desk?mc.label=Desk#episodes")
  assert.deepEqual([f.repo, f.slug, f.options, f.fragment], ["Miadi", "authors-desk", { label: "Desk" }, "episodes"])
  assert.equal(f.canonical, "miadi-feature:jgwill/Miadi/authors-desk?mc.label=Desk#episodes")
  assert.equal(featurePageRoute(f), "/features/jgwill/Miadi/authors-desk")
  assert.equal(featureOpenRoute(f), "/api/chronicle/open?uri=miadi-feature%3Ajgwill%2FMiadi%2Fauthors-desk")
})

test("what is not a feature address is refused", () => {
  for (const bad of [
    "miadi-feature:jgwill/dotagents", // no slug
    "miadi-feature:jgwill/dotagents/a/b", // a slug is one segment
    "miadi-feature:jgwill/dotagents/Not_Kebab", // the mapping's slugs are kebab-case
    "miadi-feature:jgwill/dotagents.git/x",
    "miadi-feature:jgwill/../x",
    "miadi-feature:jgwill/dotagents/x\u0007",
    "miadi-feature:",
  ]) assert.equal(parseFeatureUri(bad), null, bad)
  assert.equal(parseCapabilityUri("miadi-feature:jgwill/dotagents/x"), null)
})

test("prose names a feature: bare, link, autolink and directive forms", () => {
  const text = [
    "Episode 590 develops miadi-feature://jgwill/dotagents/musical-composition-review.",
    "See [the review](miadi-feature:jgwill/dotagents/musical-composition-review) and <miadi-feature:jgwill/smcraft/erd>.",
    "{{ miadi-feature:jgwill/Miadi/authors-desk | label=\"Author's desk\" }}",
    "`miadi-feature:jgwill/code/not-a-reference`",
  ].join("\n")
  const refs = findTextReferences(text).filter((r) => r.kind === "feature")
  assert.deepEqual(refs.map((r) => r.form).sort(), ["autolink", "bare", "directive", "link"])
  assert.deepEqual(extractFeatureUris(text), [
    "miadi-feature://jgwill/dotagents/musical-composition-review",
    "miadi-feature:jgwill/dotagents/musical-composition-review",
    "miadi-feature:jgwill/smcraft/erd",
    "miadi-feature:jgwill/Miadi/authors-desk",
  ])
  const folded = transformDirectives("{{ miadi-feature:jgwill/Miadi/authors-desk | label=\"Desk\" }}")
  assert.match(folded, /\[Desk\]\(miadi-feature:jgwill\/Miadi\/authors-desk/)
})

test("a terminal opens a feature's page on each front it knows", () => {
  const r = resolveFeatureRefForTerminal("miadi-feature://jgwill/dotagents/musical-composition-review", {
    bases: { local: "http://127.0.0.1:3335/", public: "https://miadi.example" },
    prefer: "public",
  })
  assert.equal(r.nodeId, "feature:jgwill/dotagents#musical-composition-review")
  assert.equal(r.open, "https://miadi.example/features/jgwill/dotagents/musical-composition-review")
  assert.deepEqual(r.destinations.map((d) => d.label), ["feature·public", "feature·local"])
  assert.equal(r.citation, "miadi-feature://jgwill/dotagents/musical-composition-review")
  assert.equal(resolveFeatureRefForTerminal("miadi-feature:jgwill/x"), null)
})
