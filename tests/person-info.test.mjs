/**
 * A person's address at the resolve door (jgwill/Miadi#1058). `app/api/chronicle/resolve/route.ts`
 * answers a `miadi-person:` URI with `personInfoOf(parsed, { signedIn })` as its `artefact`, and
 * `ok` is that answer's `exists`. The route's import graph pulls `.tsx` modules node cannot load,
 * so this drives lib/person-info.ts, the whole of that branch, with the route harness. The
 * identity is a stub; @medicine-wheel/community-identity is the real one, so a node of the stub
 * wheel becomes a person exactly as the people directory makes it.
 *
 *   node --experimental-transform-types --test tests/person-info.test.mjs
 */

import { before, test } from "node:test"
import assert from "node:assert/strict"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ stubs: { "@/lib/identity": "person-resolve-identity.mjs" } })

const GERICO = "node:human:1793984994409:gwdamn"
const AVA = "node:human:1789786084482:np9i46"
const GONE = "node:agent:1791389895933:lpampx"
const node = (id, type, name, email, status = "active") => ({ id, type, name, metadata: { kind: "person", email, role: "participant", status } })

globalThis.__personTest = {
  nodes: [node(GERICO, "human", "Jerry (Gerico)", "gerico@example.org"), node(AVA, "agent", "Ava", "ava@example.org"), node(GONE, "agent", "Handoff probe", "probe@example.org", "deactivated")],
}

let info
let dsl
before(async () => {
  info = await importRoute("lib/person-info.ts")
  dsl = await importRoute("app/chronicle/lib/dsl.ts")
})
const of = (uri, signedIn) => info.personInfoOf(dsl.parsePersonUri(uri), { signedIn })

test("a signed-in reader learns the person's name and being, never an email or a role", async () => {
  const answer = await of(`miadi-person://${GERICO}`, true)
  assert.deepEqual(answer, { kind: "person", id: GERICO, exists: true, title: "Jerry (Gerico)", being: "human", route: `/api/identity/people/${encodeURIComponent(GERICO)}` })
  assert.equal((await of(`miadi-person:${AVA}`, true)).being, "agent")
  assert.doesNotMatch(JSON.stringify(await of(`miadi-person:${AVA}`, true)), /@example\.org|participant/)
})

test("a visitor learns nothing beyond the address, and the wheel is not asked", async () => {
  globalThis.__personTest.wheelDown = true
  try {
    assert.deepEqual(await of(`miadi-person://${GERICO}`, false), { kind: "person", id: GERICO, exists: false })
  } finally {
    globalThis.__personTest.wheelDown = false
  }
})

test("an id the wheel does not hold, a deactivated person and a silent wheel all read as unresolved", async () => {
  assert.equal((await of("miadi-person://node:human:1:nobody", true)).exists, false)
  assert.deepEqual(await of(`miadi-person:${GONE}`, true), { kind: "person", id: GONE, exists: false })
  globalThis.__personTest.wheelDown = true
  try {
    assert.equal((await of(`miadi-person://${GERICO}`, true)).exists, false)
  } finally {
    globalThis.__personTest.wheelDown = false
  }
})

test("a name is not a person's address", () => {
  assert.equal(dsl.parsePersonUri("miadi-person://Gerico"), null)
})
