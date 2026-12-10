/**
 * The shelf's GitHub identity as GET /api/research carries it: read again only
 * when stale, sooner while it is not ok, once for calls that arrive together.
 *
 * Run:
 *   node --experimental-strip-types --test lib/research-shelf-identity.test.ts
 *
 * Ref: jgwill/Miadi#1260
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { IDENTITY_RETRY_MS, IDENTITY_TTL_MS, resetShelfIdentity, shelfIdentityCached } from "./research-shelf-identity.ts"

const reading = (state: string) => ({
  state,
  repo: "owner/shelf",
  credential: "MIADI_INQUIRY_GITHUB_TOKEN",
  ...(state === "ok" ? { login: "shelf-bot", push: true } : {}),
  observed: state,
  checked_at: "2026-12-09T00:00:00.000Z",
}) as any

test("an ok reading is kept for ten minutes, then read again", async () => {
  resetShelfIdentity()
  let calls = 0
  const check = async () => (calls++, reading("ok"))
  assert.equal((await shelfIdentityCached({ now: 0, check })).state, "ok")
  await shelfIdentityCached({ now: IDENTITY_TTL_MS - 1, check })
  assert.equal(calls, 1)
  await shelfIdentityCached({ now: IDENTITY_TTL_MS, check })
  assert.equal(calls, 2)
})

test("a reading that is not ok is read again after a minute, so an unlocked keyring shows soon", async () => {
  resetShelfIdentity()
  const answers = ["unauthenticated", "ok"]
  let calls = 0
  const check = async () => reading(answers[calls++]!)
  assert.equal((await shelfIdentityCached({ now: 0, check })).state, "unauthenticated")
  assert.equal((await shelfIdentityCached({ now: IDENTITY_RETRY_MS - 1, check })).state, "unauthenticated")
  assert.equal((await shelfIdentityCached({ now: IDENTITY_RETRY_MS, check })).state, "ok")
  assert.equal(calls, 2)
})

test("calls that arrive together share one reading, which names the credential and never holds it", async () => {
  resetShelfIdentity()
  let calls = 0
  const check = async () => {
    calls++
    await new Promise((r) => setTimeout(r, 20))
    return reading("ok")
  }
  const [a, b] = await Promise.all([shelfIdentityCached({ now: 0, check }), shelfIdentityCached({ now: 0, check })])
  assert.equal(calls, 1)
  assert.equal(a, b)
  assert.equal(a.credential, "MIADI_INQUIRY_GITHUB_TOKEN")
})
