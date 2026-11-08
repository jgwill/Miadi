import assert from "node:assert/strict"
import test from "node:test"
import {
  capabilityHoldingKey,
  capabilityNodeId,
  capabilityReference,
  parseCapabilityRef,
  readEpisodeCapabilities,
  toEpisodeCapabilityEntry,
} from "../dist/index.js"

test("a capability address reads to its parts, // dropped, the kind lowercased; query and fragment are not an address", () => {
  const ref = parseCapabilityRef("miadi-capability://jgwill/Miadi/Package/@miadi/inquiry-weave")
  assert.deepEqual(ref, { owner: "jgwill", repo: "Miadi", kind: "package", name: "@miadi/inquiry-weave", reference: "miadi-capability:jgwill/Miadi/package/@miadi/inquiry-weave" })
  assert.equal(capabilityReference(ref), ref.reference)
  for (const bad of ["miadi-capability:jgwill/Miadi/package", "miadi-capability:jgwill/Miadi/package/../x", "miadi-capability:jgwill/Miadi/package/x?mc.show=card", "rise://jgwill/Miadi/x", 7]) {
    assert.equal(parseCapabilityRef(bad), null, String(bad))
  }
})

test("the wheel node id is the registry's: capability:<kind>-<slug>", () => {
  assert.equal(capabilityNodeId({ kind: "package", name: "@miadi/inquiry-weave" }), "capability:package-miadi-inquiry-weave")
  assert.equal(capabilityNodeId({ kind: "skill", name: "fire-keeper-check" }), "capability:skill-fire-keeper-check")
  assert.equal(capabilityNodeId({ kind: "cli", name: "mw" }), "capability:cli-mw")
})

test("a holding names its relation, version and evidence; one entry per capability and version", () => {
  const mapper = "miadi-capability:jgwill/Miadi/package/@miadi/relational-git-repository-mapper"
  const held = readEpisodeCapabilities({
    capabilities: [
      { capability: `miadi-capability://jgwill/Miadi/package/@miadi/relational-git-repository-mapper`, relation: "revises", version: "0.5.0", evidence: ["jgwill/Miadi#901", "jgwill/Miadi#901"] },
      { capability: mapper, relation: "revises", version: "0.5.1", evidence: "jgwill/Miadi#902" },
      { capability: mapper, relation: "uses", version: "0.5.1" },
      { capability: "miadi-capability:jgwill/medicine-wheel/cli/mw", relation: "invents", version: "not a version!" },
      "miadi-capability:jgwill/medicine-wheel/skill/fire-keeper-check",
      { capability: "not an address" },
    ],
  })
  assert.deepEqual(held, [
    { capability: mapper, relation: "revises", version: "0.5.0", evidence: ["jgwill/Miadi#901"] },
    { capability: mapper, relation: "revises", version: "0.5.1", evidence: ["jgwill/Miadi#902"] },
    { capability: "miadi-capability:jgwill/medicine-wheel/cli/mw", relation: "uses" },
    { capability: "miadi-capability:jgwill/medicine-wheel/skill/fire-keeper-check", relation: "uses" },
  ])
  assert.equal(capabilityHoldingKey(held[1]), `${mapper}@0.5.1`)
  assert.equal(toEpisodeCapabilityEntry({ capability: mapper, evidence: ["has a space in it"] }).evidence, undefined)
  assert.deepEqual(readEpisodeCapabilities(null), [])
  assert.deepEqual(readEpisodeCapabilities({ capabilities: "x" }), [])
})
