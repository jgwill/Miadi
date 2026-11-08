import assert from "node:assert/strict"
import test from "node:test"
import {
  canonicalCapabilityRef,
  capabilityCitation,
  capabilityOpenRoute,
  capabilityPageRoute,
  extractCapabilityUris,
  findTextReferences,
  isCapabilityUri,
  linkBareReferences,
  parseArtefactUri,
  parseCapabilityUri,
  transformDirectives,
} from "../dist/references.js"
import { resolveCapabilityRefForTerminal } from "../dist/chronicle-terminal.js"

test("a capability address is <owner>/<repo>/<kind>/<name>, // accepted and dropped", () => {
  assert.equal(isCapabilityUri("miadi-capability://jgwill/medicine-wheel/cli/mw"), true)
  assert.equal(isCapabilityUri("miadi-prototype:x"), false)
  const mw = parseCapabilityUri("miadi-capability://jgwill/medicine-wheel/cli/mw")
  assert.deepEqual(
    [mw.owner, mw.repo, mw.kind, mw.name, mw.id, mw.canonical],
    ["jgwill", "medicine-wheel", "cli", "mw", "jgwill/medicine-wheel/cli/mw", "miadi-capability:jgwill/medicine-wheel/cli/mw"],
  )
  assert.equal(capabilityCitation(mw), "miadi-capability://jgwill/medicine-wheel/cli/mw")
  assert.equal(canonicalCapabilityRef(mw), "miadi-capability:jgwill/medicine-wheel/cli/mw")
})

test("a scoped package keeps its @ and /; the kind is lowercased, options and fragment folded", () => {
  const p = parseCapabilityUri("miadi-capability:jgwill/Miadi/Package/@miadi/inquiry-weave?mc.show=card#consumers")
  assert.deepEqual([p.repo, p.kind, p.name, p.options, p.fragment], ["Miadi", "package", "@miadi/inquiry-weave", { show: "card" }, "consumers"])
  assert.equal(p.canonical, "miadi-capability:jgwill/Miadi/package/@miadi/inquiry-weave?mc.show=card#consumers")
  assert.equal(capabilityPageRoute(p), "/capabilities/jgwill/Miadi/package/%40miadi/inquiry-weave")
  assert.equal(capabilityOpenRoute(p), "/api/chronicle/open?uri=miadi-capability%3Ajgwill%2FMiadi%2Fpackage%2F%40miadi%2Finquiry-weave")
})

test("what is not an address is refused", () => {
  for (const bad of [
    "miadi-capability:jgwill/medicine-wheel/cli", // no name
    "miadi-capability:jgwill/medicine-wheel/cli/../etc",
    "miadi-capability:jgwill/medicine-wheel/Cli Tool/mw",
    "miadi-capability:jgwill/medicine-wheel.git/cli/mw",
    "miadi-capability:-x/y/cli/mw",
    "miadi-capability:jgwill//cli/mw",
    "miadi-capability:jgwill/medicine-wheel/cli/m\u0007w",
    "miadi-capability:jgwill/medicine-wheel/skill/a b",
  ]) {
    assert.equal(parseCapabilityUri(bad), null, bad)
  }
  // a capability is not one of the episode's artefacts
  assert.equal(parseArtefactUri("miadi-capability:jgwill/medicine-wheel/cli/mw"), null)
})

test("the text scan finds every form a person writes: bare, link, directive, autolink; never in code", () => {
  const text = [
    "The revision touched miadi-capability://jgwill/medicine-wheel/skill/fire-keeper-check.",
    "See [the mw command](miadi-capability:jgwill/medicine-wheel/cli/mw) and {{ miadi-capability:jgwill/Miadi/package/@miadi/inquiry-weave | label=\"the weave\" }}.",
    "<miadi-capability:jgwill/medicine-wheel/skill/ceremony-guide>",
    "`miadi-capability:jgwill/medicine-wheel/cli/mwsrv` is code.",
  ].join("\n")
  const refs = findTextReferences(text)
  assert.deepEqual(
    refs.map((r) => [r.kind, r.form, r.uri, r.label ?? null]),
    [
      ["capability", "bare", "miadi-capability://jgwill/medicine-wheel/skill/fire-keeper-check", null],
      ["capability", "link", "miadi-capability:jgwill/medicine-wheel/cli/mw", "the mw command"],
      ["capability", "directive", "miadi-capability:jgwill/Miadi/package/@miadi/inquiry-weave", "the weave"],
      ["capability", "autolink", "miadi-capability:jgwill/medicine-wheel/skill/ceremony-guide", null],
    ],
  )
  assert.deepEqual(extractCapabilityUris(text), [
    "miadi-capability://jgwill/medicine-wheel/skill/fire-keeper-check",
    "miadi-capability:jgwill/medicine-wheel/cli/mw",
    "miadi-capability:jgwill/Miadi/package/@miadi/inquiry-weave",
    "miadi-capability:jgwill/medicine-wheel/skill/ceremony-guide",
  ])
})

test("a directive folds into a link, and a bare mention becomes one", () => {
  assert.equal(
    transformDirectives("{{ miadi-capability:jgwill/medicine-wheel/cli/mw | show=card }}"),
    "[mw](miadi-capability:jgwill/medicine-wheel/cli/mw?mc.show=card)",
  )
  assert.equal(
    linkBareReferences("Revised: miadi-capability://jgwill/medicine-wheel/cli/mw"),
    "Revised: [miadi-capability://jgwill/medicine-wheel/cli/mw](miadi-capability://jgwill/medicine-wheel/cli/mw)",
  )
})

test("resolve answers the capability's page on each front and the address to cite", () => {
  const r = resolveCapabilityRefForTerminal("miadi-capability://jgwill/medicine-wheel/skill/fire-keeper-check", {
    bases: { local: "http://127.0.0.1:3335/", internal: "https://miadi.example.ts.net", public: undefined },
    prefer: "internal",
  })
  assert.deepEqual(
    r.destinations.map((d) => [d.label, d.url]),
    [
      ["capability·tailnet", "https://miadi.example.ts.net/capabilities/jgwill/medicine-wheel/skill/fire-keeper-check"],
      ["capability·local", "http://127.0.0.1:3335/capabilities/jgwill/medicine-wheel/skill/fire-keeper-check"],
    ],
  )
  assert.equal(r.citation, "miadi-capability://jgwill/medicine-wheel/skill/fire-keeper-check")
  assert.equal(r.shareable, "https://miadi.example.ts.net/capabilities/jgwill/medicine-wheel/skill/fire-keeper-check")
  assert.equal(resolveCapabilityRefForTerminal("miadi-capability:x"), null)
})
