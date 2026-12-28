/**
 * What /me says before a person revokes a token, and what revoking the one in use does (jgwill/Miadi#1454).
 *
 * Run:
 *   node --experimental-transform-types --test tests/revoke-warning.test.mjs
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { JsonlCredentialStore } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute, REPO_ROOT } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ stubs: { "@/lib/wheel": "wheel-people.mjs" } })

const PERSON = "node:human:test:participant"
let dir, warning
before(async () => {
  dir = mkdtempSync(join(tmpdir(), "revoke-warning-"))
  process.env.MIADI_IDENTITY_DIR = dir
  globalThis.__testWheelNodes = { [PERSON]: { id: PERSON, name: "Participant", type: "human", metadata: { kind: "person", role: "participant", status: "active", api_access: false, grants: [] }, created_at: "2026-10-01T00:00:00.000Z", updated_at: "2026-10-01T00:00:00.000Z" } }
  warning = (await importRoute("lib/community/revoke-warning.ts")).revokeWarning
})
after(() => rmSync(dir, { recursive: true, force: true }))

test("revoking the token in use signs the person out, and without API access they issue no other", async () => {
  const issued = await new JsonlCredentialStore(join(dir, "credentials.jsonl")).issue(PERSON, "first token (registration)")
  const [me, tokens] = [await importRoute("app/api/identity/me/route.ts"), await importRoute("app/api/identity/tokens/route.ts")]
  const ask = (method, url) => new Request(`https://miadi.test${url}`, { method, headers: { cookie: `miadi_identity=${issued.token}` } })
  assert.equal((await (await me.GET(ask("GET", "/api/identity/me"))).json()).credential.id, issued.record.id, "the page knows which token it is signed in with")
  assert.equal((await tokens.POST(ask("POST", "/api/identity/tokens"))).status, 403)
  assert.equal((await tokens.DELETE(ask("DELETE", `/api/identity/tokens?id=${issued.record.id}`))).status, 200)
  assert.equal((await me.GET(ask("GET", "/api/identity/me"))).status, 401)
})

test("the page says so before, for the token in use and for the last one", () => {
  const list = [{ id: "a" }, { id: "b" }, { id: "old", revoked_at: "2026-10-01T00:00:00.000Z" }]
  assert.equal(warning("b", list, { inUse: "a", canIssue: true }), "Devices and sites using this token will lose access.")
  assert.match(warning("a", list, { inUse: "a", canIssue: true }), /signed out here\.$/)
  assert.match(warning("a", [list[0], list[2]], { inUse: "a", canIssue: false }), /signed out here\. It is your last token, and only an admin can give you another one\.$/)
  assert.match(warning("a", [list[0]], { inUse: "b", canIssue: true }), /issue another one first/)
})

test("the token card asks it, and the page signs the person out when the token in use is revoked", () => {
  const read = (file) => readFileSync(join(REPO_ROOT, file), "utf8")
  assert.match(read("app/me/profile-tokens.tsx"), /revokeWarning\(token\.id, tokens, \{ inUse, canIssue \}\)/)
  assert.match(read("app/me/page.tsx"), /<ProfileTokens [^>]*inUse=\{m\.credential\?\.id\} onSignedOut=/)
})
