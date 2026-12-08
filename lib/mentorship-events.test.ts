/**
 * The mentorship ingress: a mentor seat's CloudEvent becomes one fact in the event ledger, a second
 * delivery of it is a duplicate, the mentorship inbox receives it once, a dry run writes nothing, and a
 * body that is not a mentorship event is refused with its reason. The normalization itself is tested in
 * packages/hooks-core/test/mentorship-events.test.ts.
 *
 * Run:
 *   node --experimental-strip-types --test lib/mentorship-events.test.ts
 *
 * Ref: rispecs/events/02-mentorship-events.spec.md
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, mkdtempSync, readFileSync, readdirSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { receiveMentorshipEvent } from "./mentorship-events.ts"

const NOW = Date.parse("2026-11-16T23:30:00.000Z")
const MENTEE = "3545c4b9-0ef4-4cf8-86de-8e38cf50701a"

const said = (over: Record<string, unknown> = {}) => ({
  specversion: "1.0",
  id: "62661654-4fee-41ef-9696-d4ae03803c57",
  type: "miadi.mentee.said",
  source: "eury/mia/b7b4d16c-3fde-4338-8d41-56315aacc5dc",
  subject: `session:${MENTEE}`,
  time: "2026-11-16T23:09:51.174Z",
  datacontenttype: "application/json",
  data: { session_id: MENTEE, mentee_user: "gmusic", index: 7, count: 7, origin: "pane", chars: 94 },
  ...over,
})

test("the ledger records a fact once, the mentorship inbox receives it once, a dry run writes nothing", async () => {
  const dir = mkdtempSync(join(tmpdir(), "mentorship-events-"))
  const env = { MIADI_EVENTS_DIR: dir } as NodeJS.ProcessEnv

  const dry = await receiveMentorshipEvent(said(), { dryRun: true, env, now: NOW })
  assert.ok(!("error" in dry))
  assert.equal(dry.status, "accepted")
  assert.equal(dry.dryRun, true)
  assert.equal(existsSync(join(dir, "inbox", "mentorship")), false)

  const first = await receiveMentorshipEvent(said(), { env, now: NOW })
  assert.ok(!("error" in first))
  assert.equal(first.status, "accepted")
  assert.equal(first.attempts, 1)
  assert.equal(first.trace_id, `mentorship:session:${MENTEE}`)

  const again = await receiveMentorshipEvent(said({ data: { resent: true } }), { env, now: NOW + 60_000 })
  assert.ok(!("error" in again))
  assert.equal(again.status, "duplicate")
  assert.equal(again.id, first.id)

  const dryAgain = await receiveMentorshipEvent(said(), { dryRun: true, env, now: NOW })
  assert.ok(!("error" in dryAgain))
  assert.equal(dryAgain.status, "duplicate")

  // One file per fact; `.handed/` is the inbox's own record of what it handed over.
  const inbox = readdirSync(join(dir, "inbox", "mentorship")).filter((f) => f.endsWith(".json"))
  assert.equal(inbox.length, 1)
  assert.equal(inbox[0], `${first.idempotency_key}.json`)
  assert.ok(readFileSync(join(dir, "inbox", "mentorship", inbox[0]), "utf8").includes('"mentee.said"'))
  assert.ok(readFileSync(join(dir, "ledger", "ledger.jsonl"), "utf8").includes(first.idempotency_key))
})

test("a body that is not a mentorship event is refused and nothing is written", async () => {
  const dir = mkdtempSync(join(tmpdir(), "mentorship-events-"))
  const env = { MIADI_EVENTS_DIR: dir } as NodeJS.ProcessEnv
  const refused = await receiveMentorshipEvent(said({ type: "miadi.mentee.shouted" }), { env, now: NOW })
  assert.ok("error" in refused)
  assert.match(refused.error, /one of/)
  assert.equal(existsSync(join(dir, "ledger", "ledger.jsonl")), false)
})
