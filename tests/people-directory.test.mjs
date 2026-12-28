/**
 * What the directory of people tells somebody who is no administrator: `GET /api/identity/people`. Names and roles,
 * and nothing by which an address could be found.
 *
 * Run:
 *   node --experimental-transform-types --test tests/people-directory.test.mjs
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { JsonlCredentialStore } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ stubs: { "@/lib/wheel": "wheel-people.mjs" } })

const T0 = "2026-10-01T00:00:00.000Z"
const person = (id, name, more) => ({ id, name, type: "human", metadata: { kind: "person", role: "participant", status: "active", grants: [], ...more }, created_at: T0, updated_at: T0 })
const ANA = "node:human:test:ana", BEN = "node:human:test:ben"
let dir, people
const tokens = {}
before(async () => {
  dir = mkdtempSync(join(tmpdir(), "people-directory-"))
  process.env.MIADI_IDENTITY_DIR = dir
  globalThis.__testWheelNodes = {
    [ANA]: person(ANA, "Ana", { role: "admin", email: "ana@example.org" }),
    [BEN]: person(BEN, "Ben", { email: "made.up@example.org", local_accounts: [{ host: "made-up-host", user: "ben" }], api_access: true }),
  }
  const store = new JsonlCredentialStore(join(dir, "credentials.jsonl"))
  for (const [key, id] of [["ana", ANA], ["ben", BEN]]) tokens[key] = (await store.issue(id, "test")).token
  people = await importRoute("app/api/identity/people/route.ts")
})
after(() => rmSync(dir, { recursive: true, force: true }))
const find = async (who, search) => (await (await people.GET(new Request(`https://miadi.test/api/identity/people?${new URLSearchParams({ search })}`, { headers: { authorization: `Bearer ${tokens[who]}` } }))).json()).people

test("somebody who is no administrator finds a person by name, and never by a part of their address", async () => {
  assert.deepEqual((await find("ben", "an")).map((p) => p.name), ["Ana"])
  for (const part of ["ana@", "made.up", "example.org"]) assert.deepEqual(await find("ben", part), [], part)
  assert.deepEqual((await find("ana", "made.up")).map((p) => p.name), ["Ben"])
})

test("what they are given of a person is the directory's: no address, no account of a host, no API access", async () => {
  const [ben] = await find("ben", "Ben")
  assert.deepEqual(["email", "local_accounts", "api_access"].filter((field) => field in ben), [])
  assert.deepEqual([ben.id, ben.role], [BEN, "participant"])
  assert.equal((await find("ana", "Ben"))[0].email, "made.up@example.org")
})
