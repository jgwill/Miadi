/**
 * Who may read a pane's screen through /api/tide/peek (jgwill/Miadi#938).
 *
 * The claim: a person who holds `tide_peek` reads a pane without an API tier, and
 * `tide_annotate` alone does not admit them, because that names an agent's last reply
 * and a screen is any pane's. The writer token still passes, and no token is still 401.
 *
 * People come from real credentials in a temporary MIADI_IDENTITY_DIR; the wheel is a
 * stub. A 400 for a pane that is not one is the proof a request passed the gate: tmux
 * is never run.
 *
 * Run: node --experimental-strip-types --test tests/peek-person-grant.test.mjs
 */
import { test, before } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { JsonlCredentialStore } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"
import { seatHolderIs } from "./helpers/factory-seat.mjs"

registerRouteTestHooks({ stubs: { "@/lib/wheel": "wheel-people.mjs" } })

const WRITER = "test-writer-token-peek-grant-writer0000"
const READER = "test-reader-token-peek-grant-reader0000"
const READS = "node:human:test:reads"
const ANNOTATES = "node:human:test:annotates"
const ADMIN = "node:human:test:admin"

let route, catalog, viewer
/** The pane is one of the factory's account: the person under test holds that account (jgwill/Miadi#1165). */
const seat = (id) => seatHolderIs(id, viewer)
let readsToken, annotatesToken, adminToken

function person(id, name, role, extra = {}) {
  return { id, name, type: "human", metadata: { kind: "person", role, ...extra }, created_at: "2026-09-21T00:00:00Z", updated_at: "2026-09-21T00:00:00Z", direction: "east" }
}

before(async () => {
  process.env.NODE_ENV = "development"
  process.env.MIADI_API_TOKEN_WRITER = WRITER
  process.env.MIADI_API_TOKEN_READER = READER
  process.env.MIADI_IDENTITY_DIR = mkdtempSync(join(tmpdir(), "miadi-identity-"))
  delete process.env.MIADI_TRUST_TAILNET_SERVICE
  delete process.env.MIADI_TAILNET_LOGINS
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  const store = new JsonlCredentialStore(join(process.env.MIADI_IDENTITY_DIR, "credentials.jsonl"))
  readsToken = (await store.issue(READS, "test")).token
  annotatesToken = (await store.issue(ANNOTATES, "test")).token
  adminToken = (await store.issue(ADMIN, "test")).token
  globalThis.__testWheelNodes = {
    [READS]: person(READS, "Reads", "ceremony_facilitator", { grants: ["tide_peek"] }),
    [ANNOTATES]: person(ANNOTATES, "Annotates", "participant", { grants: ["tide_annotate", "tide_deliver", "tide_submit"] }),
    [ADMIN]: person(ADMIN, "Admin", "admin", { api_access: true }),
  }
  route = await importRoute("app/api/tide/peek/route.ts")
  catalog = await importRoute("lib/community/permissions.ts")
  viewer = await importRoute("lib/cockpit-viewer.ts")
})

const peek = (token) =>
  route.GET(
    Object.assign(
      new Request("https://miadi.example.test/api/tide/peek?pane=not-a-pane", {
        headers: { host: "miadi.example.test", "x-forwarded-for": "203.0.113.9", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      }),
      { nextUrl: new URL("https://miadi.example.test/api/tide/peek?pane=not-a-pane") },
    ),
  )

test("a person given tide_peek reads a pane of their own account, with no API tier", async () => {
  seat(READS)
  assert.equal((await peek(readsToken)).status, 400)
})

test("tide_annotate alone does not read a screen, and the refusal names what is missing", async () => {
  seat(ANNOTATES)
  const res = await peek(annotatesToken)
  assert.equal(res.status, 403)
  assert.match((await res.json()).error, /Annotates does not hold "Read a pane's screen"/)
})

test("those the write tier admits still pass, and nobody else", async () => {
  seat(ADMIN)
  assert.equal((await peek(WRITER)).status, 400)
  assert.equal((await peek(adminToken)).status, 400)
  assert.equal((await peek(READER)).status, 401)
  assert.equal((await peek(null)).status, 401)
})

test("a person with no seat on the account and no relation toward its holder reads nothing, whatever they hold", async () => {
  // M6 D2: a permission or the admin role reaches nothing across accounts. The answer is the one
  // for a session that does not exist.
  seat(ANNOTATES)
  for (const token of [readsToken, adminToken]) {
    const res = await peek(token)
    assert.equal(res.status, 404)
    assert.deepEqual(await res.json(), { error: "No such session." })
  }
  // The writer token names no person: it is the service's own caller, as before.
  assert.equal((await peek(WRITER)).status, 400)
})

test("the catalog offers it to an admin, as its own permission", () => {
  assert.ok(catalog.PERMISSION_CATALOG.some((p) => p.id === "tide_peek"))
  assert.equal(catalog.isGrantable("tide_peek"), true)
})
