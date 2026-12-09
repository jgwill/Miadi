import assert from "node:assert/strict"
import test from "node:test"
import {
  DEFAULT_FEATURE_RELATION,
  featureNodeId,
  featuresDevelopedBy,
  parseFeatureRef,
  readEpisodeFeatures,
  toEpisodeFeatureEntry,
} from "../dist/index.js"

test("a feature reference reads the address and the mapping's node id alike", () => {
  const a = parseFeatureRef("miadi-feature://jgwill/dotagents/musical-composition-review")
  assert.deepEqual(a, {
    owner: "jgwill",
    repo: "dotagents",
    slug: "musical-composition-review",
    reference: "miadi-feature:jgwill/dotagents/musical-composition-review",
    nodeId: "feature:jgwill/dotagents#musical-composition-review",
  })
  assert.deepEqual(parseFeatureRef("feature:jgwill/dotagents#musical-composition-review"), a)
  assert.equal(featureNodeId({ owner: "jgwill", repo: "smcraft", slug: "erd" }), "feature:jgwill/smcraft#erd")
  for (const bad of ["miadi-feature:jgwill/dotagents", "miadi-feature:jgwill/x/Not_Kebab", "miadi-feature:jgwill/x/a?mc.show=card", "miadi-capability:jgwill/x/cli/y", 7, null]) {
    assert.equal(parseFeatureRef(bad), null, String(bad))
  }
})

test("an episode's features: develops by default, one entry per feature, evidence kept", () => {
  const manifest = {
    features: [
      { feature: "miadi-feature://jgwill/dotagents/musical-composition-review", evidence: ["jgwill/dotagents#44", "jgwill/dotagents#44"], added: new Date("2026-12-06T12:00:00Z") },
      "miadi-feature:jgwill/dotagents/musical-composition-review",
      { ref: "feature:jgwill/Miadi#review-service", relation: "uses", title: "The review service" },
      { feature: "not a feature" },
    ],
  }
  const entries = readEpisodeFeatures(manifest)
  assert.deepEqual(entries, [
    { feature: "miadi-feature:jgwill/dotagents/musical-composition-review", relation: "develops", evidence: ["jgwill/dotagents#44"], added: "2026-12-06T12:00:00.000Z" },
    { feature: "miadi-feature:jgwill/Miadi/review-service", relation: "uses", title: "The review service" },
  ])
  assert.equal(DEFAULT_FEATURE_RELATION, "develops")
  assert.deepEqual(featuresDevelopedBy(manifest).map((e) => e.feature), ["miadi-feature:jgwill/dotagents/musical-composition-review"])
  assert.equal(toEpisodeFeatureEntry({ feature: "miadi-feature:jgwill/x/y", relation: "invents" }).relation, "develops")
  assert.deepEqual(readEpisodeFeatures({}), [])
  assert.deepEqual(readEpisodeFeatures(null), [])
})
