/**
 * A page's read asked again when nobody answered (lib/community/client.ts `readAgain`, jgwill/Miadi#1197).
 *
 *   node --experimental-transform-types --test tests/community-read-again.test.mjs
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({})
const { api, readAgain } = await importRoute("lib/community/client.ts")
const answers = (...list) => { const asked = []; return { asked, read: async () => { const one = list[Math.min(asked.length, list.length - 1)]; asked.push(one); if (one === "dropped") throw new TypeError("Load failed"); return { ok: one < 400, status: one, data: one < 400 ? { it: "is here" } : { error: `said ${one}` } } } } }
const at = [0, 0, 0]

test("a ceremony opened while the wheel is slow, or the network drops, comes when it answers", async () => {
  const { asked, read } = answers(504, "dropped", 200)
  let said = 0
  assert.deepEqual(await readAgain(read, at, () => { said += 1 }), { ok: true, status: 200, data: { it: "is here" } })
  assert.equal(asked.length, 3)
  assert.equal(said, 2, "the page can say each time that it asks again")
})

test("an answer is an answer: a refusal is not asked again", async () => {
  for (const status of [401, 403, 404]) {
    const { asked, read } = answers(status)
    assert.equal((await readAgain(read, at)).status, status)
    assert.equal(asked.length, 1)
  }
})

test("a silence that lasts ends with words, never with a page that loads for ever", async () => {
  const { asked, read } = answers("dropped")
  const last = await readAgain(read, at)
  assert.equal(asked.length, 4)
  assert.equal(last.ok, false)
  assert.match(last.data.error, /did not answer/)
})

test("an act the network drops answers with words, so its button comes back and what was written stays", async (t) => {
  t.mock.method(globalThis, "fetch", async () => { throw new TypeError("Load failed") })
  const answer = await api("/api/ceremony/x/turns", { method: "POST", json: { said: "a made-up turn" } })
  assert.equal(answer.ok, false)
  assert.equal(answer.status, 0)
  assert.match(answer.data.error, /did not answer/)
  await assert.rejects(api("/api/ceremony/x"), /Load failed/, "a read still rejects, for the pages that catch it")
  await assert.rejects(api("/api/ceremony/x", { method: "POST", signal: AbortSignal.abort() }), /Load failed/, "an act its own page gave up is not a failure to tell")
})
