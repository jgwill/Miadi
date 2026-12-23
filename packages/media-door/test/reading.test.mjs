// What a person reads when a piece does not play: from the door, and in the page (in Chrome, where the host has one).
import { test } from "node:test"
import assert from "node:assert/strict"
import { rmSync } from "node:fs"
import path from "node:path"
import { GUEST, HTML, follow, h1, miadiApp, setup } from "./fixture.mjs"

const reader = { authorization: "Bearer reader" }
const says = async (s, target, headers = reader) => {
  const r = await s.get(`${target}${target.includes("?") ? "&" : "?"}check=1`, headers)
  assert.match(r.headers.get("content-type"), /json/)
  return [r.status, JSON.parse(r.text).state, JSON.parse(r.text).say]
}

for (const signer of [true, false]) {
  test(`the door says why a piece does not play, ${signer ? "from the storage's own answer" : "when it reads the bytes itself"}`, async (t) => {
    const s = await setup({ signer, door: { storageLimitMs: 250 } }); t.after(s.close)
    const a = await s.put(Buffer.from("AAAA"))
    const share = s.state.addShare({ digest: a.digest, purpose: "download", by: "G" })
    assert.deepEqual((await says(s, `/o/${a.digest}`)).slice(0, 2), [200, "ready"])
    assert.deepEqual((await says(s, `/m/${share.id}`, {})).slice(0, 2), [200, "ready"])
    assert.deepEqual((await says(s, `/o/${a.digest}`, {})).slice(0, 2), [401, "signed_out"])
    assert.deepEqual((await says(s, `/m/${"A".repeat(22)}`, {})).slice(0, 2), [404, "closed"])
    if (signer) {
      for (const mode of ["closed", "silent"]) {
        s.store.mode = mode
        const began = Date.now()
        assert.deepEqual((await says(s, `/o/${a.digest}`)), [503, "storage", "The storage does not answer. Wait a minute, then open it again."], mode)
        assert.ok(Date.now() - began < 2000)
        const page = await s.get(`/m/${share.id}?raw=1`, HTML)
        assert.deepEqual([page.status, h1(page.text)], [503, "The storage does not answer."], mode)
        assert.match(page.text, new RegExp(`href="/m/${share.id}"`))
      }
      s.store.mode = "ok"
    }
    rmSync(path.join(s.bytes, a.custodies[0].key))
    assert.deepEqual((await says(s, `/o/${a.digest}`)), [404, "missing", "This piece is not in the storage. Tell whoever gave you this address."])
    for (const target of [`/m/${share.id}?raw=1`, `/o/${a.digest}?raw=1&download=1`]) {
      const page = await s.get(target, { ...HTML, ...reader })
      assert.deepEqual([page.status, h1(page.text), page.location], [404, "This piece is not in the storage.", null], target)
      assert.doesNotMatch(page.text, /NoSuchKey|holds nothing/)
    }
  })
}

test("the page's script asks the door while Miadi does not answer, and a player's request is not asked twice", async (t) => {
  const app = await miadiApp()
  app.options = { limitMs: 200 }
  const s = await setup({ app, here: true, signer: true }); t.after(s.close)
  const a = await s.put(Buffer.from("AAAA"))
  app.mode = "closed"
  assert.deepEqual(await says(s, `/o/${a.digest}`, { authorization: `Bearer ${GUEST}` }), [503, "miadi", "Miadi does not answer. Wait a minute, then open it again."])
  app.mode = "ok"
  assert.equal((await s.get(`/o/${a.digest}?raw=1`, { authorization: `Bearer ${GUEST}`, accept: "*/*" })).status, 302, "a player goes to the storage at once")
  const page = await follow(s, `/o/${a.digest}`, { miadi_identity: GUEST })
  assert.match(page.headers.get("content-security-policy"), /connect-src 'self'/)
  assert.match(page.text, /<p id="said" role="status"><\/p>/)
})
