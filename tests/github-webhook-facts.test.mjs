/**
 * POST /api/workflow/webhook against the real handler: a pull request becomes one fact, and reaches the companions'
 * seats that asked for it (jgwill/Miadi#1461).
 *
 * Run:
 *   node --experimental-transform-types --test tests/github-webhook-facts.test.mjs
 *
 * It runs in a throwaway folder: the ledger, the seats, and the working directory, so that no hook of the repository runs.
 * Build packages/hooks-core and packages/hooks-gateway first.
 */

import { after, before, beforeEach, test } from "node:test"
import assert from "node:assert/strict"
import { createHmac } from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { PULL_REQUEST_EVENTS } from "@miadi/hooks-core"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ stubs: { "@/lib/tracer": "tracer.mjs", "@upstash/redis": "upstash-redis-webhook.mjs" } })

const SECRET = "a-test-secret-of-this-file"
const redis = (globalThis[Symbol.for("miadi.tests.webhook-redis")] ??= { down: false, calls: 0 })
const cwd = process.cwd()
let base
let dir
let route
let facts

before(async () => {
  base = fs.mkdtempSync(path.join(os.tmpdir(), "github-webhook-facts-"))
  route = await importRoute("app/api/workflow/webhook/route.ts")
  facts = await importRoute("lib/github-facts.ts")
  process.chdir(base)
})
after(() => {
  process.chdir(cwd)
  fs.rmSync(base, { recursive: true, force: true })
})
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(base, "world-"))
  process.env.GITHUB_WEBHOOK_SECRET = SECRET
  process.env.MIADI_EVENTS_DIR = path.join(dir, "events")
  process.env.MIADI_SEAT_EVENTS_DIR = path.join(dir, "seats")
  redis.down = false
})

const delivery = (over = {}, pr = {}) => ({
  action: "opened",
  repository: { full_name: "octo-org/hello", private: false, name: "hello", owner: { login: "octo-org" } },
  sender: { login: "octocat" },
  pull_request: { number: 12, title: "A second voice", body: "", state: "open", draft: true, merged: false, updated_at: "2026-12-27T17:00:00Z", head: { sha: "a".repeat(40), ref: "second-voice" }, base: { ref: "main" }, user: { login: "octocat" }, ...pr },
  ...over,
})

async function post(body, { event = "pull_request", secret = SECRET, form = false } = {}) {
  const text = form ? new URLSearchParams({ payload: JSON.stringify(body) }).toString() : JSON.stringify(body)
  const response = await route.POST(
    new Request("http://localhost/api/workflow/webhook", {
      method: "POST",
      headers: {
        "content-type": form ? "application/x-www-form-urlencoded" : "application/json",
        "x-github-event": event,
        "x-github-delivery": "0c5e0000-0000-4000-8000-000000000001",
        "x-hub-signature-256": `sha256=${createHmac("sha256", secret).update(text).digest("hex")}`,
      },
      body: text,
    }),
  )
  return { status: response.status, body: await response.json() }
}

function seat(name, over = {}) {
  fs.mkdirSync(path.join(dir, "seats", "subscriptions"), { recursive: true })
  fs.mkdirSync(path.join(dir, "seats", "inbox", name), { recursive: true })
  fs.writeFileSync(
    path.join(dir, "seats", "subscriptions", `${name}.json`),
    JSON.stringify({
      schema: "miadi.seat-subscriptions.v1",
      seat: name,
      renewed_at: new Date().toISOString(),
      hears: [{ id: "h1", ceremony: "a-ceremony", events: PULL_REQUEST_EVENTS, about: ["octo-org/hello"], accounts: ["github:octocat"], since: "2026-12-27T16:00:00.000Z", ended_at: null, ...over }],
    }),
  )
}
const waiting = (name) => fs.readdirSync(path.join(dir, "seats", "inbox", name)).filter((file) => file.endsWith(".json"))
const lines = () => {
  const file = path.join(dir, "events", "ledger", "ledger.jsonl")
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8").trim().split("\n").map((line) => JSON.parse(line)) : []
}

test("a pull request is recorded once, reaches the seat that named its account, and the door answers as before", async () => {
  seat("mia-1")
  seat("orpheus-2", { accounts: ["github:somebody-else"] })
  const first = await post(delivery())
  assert.equal(first.status, 200)
  assert.equal(first.body.message, "GitHub webhook received and stored")
  assert.equal(first.body.fact.state, "recorded")
  assert.equal(first.body.fact.canonical_event, "github.repositories.pull_request.opened")
  const again = await post(delivery(), { form: true })
  assert.equal(again.body.fact.state, "duplicate")
  assert.deepEqual(waiting("mia-1"), [`${first.body.fact.idempotency_key}.json`])
  assert.deepEqual(waiting("orpheus-2"), [])
  assert.deepEqual(lines().map((line) => line.kind), ["accepted", "dispatched", "duplicate"])
})

test("with no seat at all the fact is recorded, and no folder is made for seats", async () => {
  assert.equal((await post(delivery())).body.fact.state, "recorded")
  assert.equal(fs.existsSync(path.join(dir, "seats")), false)
})

test("a delivery with a wrong signature is refused, and nothing is recorded", async () => {
  seat("mia-1")
  assert.equal((await post(delivery(), { secret: "another" })).status, 401)
  assert.deepEqual([lines(), waiting("mia-1")], [[], []])
})

test("while the secret is renewed, a delivery signed with the one before is still taken", async () => {
  process.env.GITHUB_WEBHOOK_SECRET = "the-renewed-secret"
  assert.equal((await post(delivery())).status, 401)
  process.env.GITHUB_WEBHOOK_SECRET_PREVIOUS = SECRET
  try {
    assert.equal((await post(delivery())).status, 200)
    assert.equal((await post(delivery(), { secret: "the-renewed-secret" })).status, 200)
    assert.equal((await post(delivery(), { secret: "another" })).status, 401)
  } finally {
    delete process.env.GITHUB_WEBHOOK_SECRET_PREVIOUS
  }
})

test("the hooks that run are those of the folder this test works in, never the repository's, and they get the delivery's id", async () => {
  const { GitHubWebhookHooks } = await importRoute("lib/github-webhook-hooks.ts")
  const folder = path.join(fs.realpathSync(base), ".github-hooks")
  assert.equal(GitHubWebhookHooks.getHooksDirectory(), folder)
  const told = path.join(dir, "told")
  fs.mkdirSync(folder)
  fs.writeFileSync(path.join(folder, "ping"), `#!/bin/bash\ncat > /dev/null\nprintf %s "$WEBHOOK_DELIVERY" > "${told}.part" && mv "${told}.part" "${told}"\n`, { mode: 0o755 })
  try {
    assert.equal((await post({ zen: "Keep it logically awesome.", repository: delivery().repository, sender: { login: "octocat" } }, { event: "ping" })).status, 200)
    for (let i = 0; i < 100 && !fs.existsSync(told); i++) await new Promise((next) => setTimeout(next, 50))
    assert.equal(fs.readFileSync(told, "utf8"), "0c5e0000-0000-4000-8000-000000000001")
  } finally {
    fs.rmSync(folder, { recursive: true, force: true })
  }
})

test("another event, or an action that is no fact, changes nothing in the door's answer", async () => {
  for (const [body, event] of [[delivery({ action: "labeled" }), "pull_request"], [{ zen: "Keep it logically awesome.", repository: delivery().repository, sender: { login: "octocat" } }, "ping"]]) {
    const answer = await post(body, { event })
    assert.equal(answer.status, 200)
    assert.equal("fact" in answer.body, false)
  }
  assert.deepEqual(lines(), [])
})

test("a fact that cannot be kept is said, and stops none of the door's other reactions", async (t) => {
  const said = t.mock.method(console, "error", () => {})
  fs.writeFileSync(path.join(dir, "events"), "a file where the folder should be")
  const calls = redis.calls
  const answer = await post(delivery())
  assert.equal(answer.status, 200)
  assert.equal(answer.body.fact.state, "failed")
  assert.doesNotMatch(JSON.stringify(answer.body), new RegExp(dir))
  assert.ok(redis.calls > calls)
  assert.match(said.mock.calls.map((call) => call.arguments.join(" ")).join("\n"), /github-facts: /)
})

test("a fact is kept when Redis does not answer", async (t) => {
  t.mock.method(console, "error", () => {})
  seat("mia-1")
  redis.down = true
  assert.equal((await post(delivery())).status, 500)
  assert.equal(waiting("mia-1").length, 1)
})

test("the seats' folder is beside the chronicle unless the host names another", () => {
  const chronicle = path.join(dir, "miadi-chronicle")
  fs.mkdirSync(chronicle)
  assert.equal(facts.seatEventsDir({ MIADI_CHRONICLE_ROOT: chronicle }), path.join(fs.realpathSync(dir), ".companion-events"))
  assert.equal(facts.seatEventsDir({ MIADI_CHRONICLE_ROOT: chronicle, MIADI_SEAT_EVENTS_DIR: "/elsewhere" }), "/elsewhere")
})
