import assert from "node:assert/strict"
import test from "node:test"
import {
  canonicalPersonRef,
  extractPersonUris,
  findTextReferences,
  isPersonUri,
  linkBareReferences,
  parsePersonUri,
  personCitation,
  personRecordRoute,
  transformDirectives,
} from "../dist/references.js"
import { resolvePersonRefForTerminal } from "../dist/chronicle-terminal.js"

const ID = "node:human:1793984994409:gwdamn"
const CITED = `miadi-person://${ID}`

test("a person's address parses with or without //, and the canonical form drops it", () => {
  assert.equal(isPersonUri(CITED), true)
  assert.equal(isPersonUri("miadi-tmux:mia@gaia:x"), false)
  const parsed = parsePersonUri(CITED)
  assert.deepEqual(parsed, { uri: CITED, canonical: `miadi-person:${ID}`, id: ID, being: "human", query: {}, options: {} })
  assert.equal(parsePersonUri(`miadi-person:${ID}`).canonical, `miadi-person:${ID}`)
  assert.equal(parsePersonUri("miadi-person://node:agent:1789786084482:np9i46").being, "agent")
  assert.equal(canonicalPersonRef(ID), `miadi-person:${ID}`)
  assert.equal(personCitation(ID), CITED)
  assert.equal(personRecordRoute(ID), `/api/identity/people/${encodeURIComponent(ID)}`)
})

test("only a wheel node id is a person: a name, an email or a path is not", () => {
  for (const bad of ["miadi-person://Ava", "miadi-person://gerico@jgwill.com", "miadi-person://node:human:x:gwdamn", "miadi-person://node:human:1/2", "miadi-person:", "miadi-person://node:human:1793984994409:gw\u0007damn"]) {
    assert.equal(parsePersonUri(bad), null, bad)
  }
})

test("options fold into mc.* and survive the canonical form", () => {
  const parsed = parsePersonUri(`${CITED}?mc.label=J%C3%A9r%C3%A9mie&mc.show=card`)
  assert.deepEqual(parsed.options, { label: "Jérémie", show: "card" })
  assert.equal(parsed.canonical, `miadi-person:${ID}?mc.label=J%C3%A9r%C3%A9mie&mc.show=card`)
})

test("text finds a person in every form, and code is not a reference", () => {
  const text = [
    `With ${CITED}, write the plan.`,
    `[Jerry](miadi-person:${ID})`,
    `{{ miadi-person:${ID} | label="Gérico" }}`,
    "`miadi-person://node:human:1:a` stays code.",
  ].join("\n")
  const refs = findTextReferences(text)
  assert.deepEqual(
    refs.map((r) => [r.kind, r.form, r.uri, r.label ?? null]),
    [
      ["person", "bare", CITED, null],
      ["person", "link", `miadi-person:${ID}`, "Jerry"],
      ["person", "directive", `miadi-person:${ID}`, "Gérico"],
    ],
  )
  assert.deepEqual(extractPersonUris(text), [CITED, `miadi-person:${ID}`])
})

test("a directive folds into a link, and a bare mention is linked to itself", () => {
  assert.equal(transformDirectives(`{{ miadi-person:${ID} | label="Gérico" }}`), `[Gérico](miadi-person:${ID}?mc.label=G%C3%A9rico)`)
  assert.equal(linkBareReferences(`Ask ${CITED}.`), `Ask [${CITED}](${CITED}).`)
})

test("inquiry-weave resolve names the identity record on each front, and refuses what is not a person", () => {
  const bases = { local: "http://127.0.0.1:3335", internal: "https://miadi.example.ts.net", public: "https://miadi.example.org" }
  const result = resolvePersonRefForTerminal(CITED, { bases, prefer: "public" })
  assert.equal(result.canonical, `miadi-person:${ID}`)
  assert.equal(result.citation, CITED)
  assert.equal(result.being, "human")
  assert.deepEqual(result.destinations.map((d) => [d.label, d.url]), [
    ["person·public", `https://miadi.example.org/api/identity/people/${encodeURIComponent(ID)}`],
    ["person·local", `http://127.0.0.1:3335/api/identity/people/${encodeURIComponent(ID)}`],
    ["person·tailnet", `https://miadi.example.ts.net/api/identity/people/${encodeURIComponent(ID)}`],
  ])
  assert.equal(resolvePersonRefForTerminal("miadi-person://Ava", { bases }), null)
})
