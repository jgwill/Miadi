// The tide.draft.* catalog against lines shaped as tide writes them
// (runtime/tide-runtime/tide_runtime/pane_drafts.py, jgwill/Miadi#691), and the
// committed JSON Schema against the catalog it is derived from.
//
// Run:  cd packages/tide-contract && npm test

import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  TIDE_DRAFT_EVENT_CATALOG,
  checkTideDraftEvent,
  tideDraftEventName,
  tideDraftEventTravels,
  tideDraftEventsJsonSchema,
  type TideDraftEvent,
} from "../src/index"

const schemaPath = join(process.cwd(), "schema", "tide-draft-events.schema.json")

function line(eventType: string, payload: Record<string, unknown>, extra: Partial<TideDraftEvent> = {}): TideDraftEvent {
  return {
    id: "tdev:1793370000000:1a2b3c4d",
    schema_version: "0.1.0",
    event_type: eventType as TideDraftEvent["event_type"],
    source: { kind: "terminal", system: "tide", instance: "gaia" },
    subject: { kind: "draft", id: "draft:815c1c5433c0" },
    occurred_at: "2026-10-30T12:50:00+00:00",
    observed_at: "2026-10-30T12:50:00+00:00",
    actor: { kind: "local-user", id: "mia@gaia" },
    correlation_id: "draft:815c1c5433c0",
    idempotency_key: "tdev:1793370000000:1a2b3c4d",
    privacy: { classification: "internal", content_included: false },
    payload,
    ...extra,
  }
}

const base = { pane: "mctgo-2610300833:0.0", chars: 42, lines: 1, digest: "0123456789abcdef", kind: "mctgo", in_view: true }
const target = { target_team: "T1", target_session: "t1-x-2610300900" }

test("lines shaped as tide 0.9.51 writes them conform", () => {
  const lines = [
    line("tide.draft.opened", { ...base, ...target }),
    line("tide.draft.parked", { ...base, ...target, in_view: false, reason: "out of view" }),
    line("tide.draft.sent", { ...base, kind: "shell", reason: "the pane runs vim" }),
    line("tide.draft.restored", { ...base, ...target, restores: 1 }),
    line("tide.draft.started", { ...base, ...target, session_id: "8485453b-697e-4fbc-b108-8652c453f4b5", agent_kind: "claude" },
      { causation_id: "tdev:1793369990000:99aa88bb" }),
    line("tide.draft.expired", { ...base, reason: "never restored" }),
    line("tide.draft.withdrawn", { ...base, ...target, reason: "withdrawn by the person" }),
    line("tide.draft.readied", { ...base, ...target, send_at: "2026-10-31T15:00:00+00:00", window_seconds: 3600 }),
    line("tide.draft.readied", { ...base, ...target, scheduler: "judged", window_seconds: 3600 }),
    line("tide.draft.unreadied", { ...base, ...target, reason: "the text changed" }),
    line("tide.draft.due", { ...base, ...target, sent: false, send_at: "2026-10-31T15:00:00+00:00", flagged_by: "node:human:1789710466321:95nnhl", reason: "a focused terminal shows the pane: the person sends it themselves" }),
    line("tide.draft.restored", { ...base, ...target, restores: 2, ready: true }),
    line("tide.draft.unstarted", { ...base, ...target, reason: "no session started within 600 s of the send" }, { causation_id: "tdev:1793369990000:99aa88bb" }),
    line("tide.draft.opened", { ...base, kind: "agent", agent_session_id: "8485453b-697e-4fbc-b108-8652c453f4b5" }),
    line("tide.draft.dismissed", { ...base, kind: "shell", reason: "a line tide typed itself, not a person's draft" }),
    line("tide.draft.reopened", { ...base, ...target, closed_as: "sent", closed_reason: "the pane runs npm", attached: true }),
    line("tide.draft.readied", { ...base, ...target, scheduler: "judged", window_seconds: 3600, completion: ["a pasted copy of the prompt removed"] }),
    line("tide.draft.due", { ...base, ...target, sent: true, send_at: "2026-10-31T15:00:00+00:00", completion: ["a single quote closed"] }),
    line("tide.draft.run", { ...base, ...target, sent: true, scheduler: "judged", flagged_by: "node:human:1789710464906:v02y5m", completion: ["a single quote closed"] },
      { actor: { kind: "agent", id: "node:agent:1793203576790:qed8et" } }),
    line("tide.draft.run", { ...base, ...target, sent: false, reason: "the pane does not show the draft's text" },
      { actor: { kind: "person", id: "node:human:1789710464906:v02y5m" } }),
  ]
  for (const event of lines) assert.deepEqual(checkTideDraftEvent(event), [], event.event_type)
})

test("a judgment says what was decided, the score and the bar, and never what Jev read", () => {
  const factory = { actor: { kind: "agent", id: "node:agent:1793203576790:qed8et" } }
  const judged = { ...base, ...target, scheduler: "judged", flagged_by: "node:human:1789710464906:v02y5m", bar: 0.8, decision_id: "dj-20261115115500123-67b359" }
  const lines = [
    line("tide.draft.scheduled", { ...judged, decision: "run", asked: true, score: 0.86, reasons: { same_work_running: 0.05 }, model: "jev-1.14.0", questions_version: "0.2.0",
      reason: "now 0.86 is at or above the bar 0.8 and no reason to wait read true" }, factory),
    line("tide.draft.scheduled", { ...judged, decision: "wait", asked: true, score: 0.42, reasons: { same_work_running: 0.61 }, model: "jev-1.14.0", questions_version: "0.2.0", dry_run: true,
      next_look_at: "2026-11-15T12:55:00+00:00", reason: "now 0.42 is under the bar 0.8; same_work_running 0.61 is a reason to wait" }, factory),
    line("tide.draft.scheduled", { ...judged, decision: "wait", asked: false, reason: "a focused terminal shows the pane: the person sends it themselves" }, factory),
  ]
  for (const event of lines) assert.deepEqual(checkTideDraftEvent(event), [], String(event.payload.reason))
  const { decision_id: _id, ...unnamed } = judged
  assert.deepEqual(checkTideDraftEvent(line("tide.draft.scheduled", { ...unnamed, decision: "wait", asked: false }, factory)), ["payload.decision_id is required"])
  const read = line("tide.draft.scheduled", { ...judged, decision: "wait", asked: true, state: { running: [] } }, factory)
  assert.deepEqual(checkTideDraftEvent(read), ["payload.state is not in the catalog"])
})

test("a version carries the words and says so", () => {
  const versioned = line("tide.draft.versioned", { ...base, ...target, text: "mctgo T1 t1-x-2610300900 '…", version: 2,
    labels: { paths: ["app/tide/"], issues: ["jgwill/Miadi#691"], team: "T1" } },
    { privacy: { classification: "internal", content_included: true } })
  assert.deepEqual(checkTideDraftEvent(versioned), [])
  const unmarked = { ...versioned, privacy: { classification: "internal", content_included: false } }
  assert.deepEqual(checkTideDraftEvent(unmarked), ["privacy.content_included must be true for versioned"])
  assert.equal(TIDE_DRAFT_EVENT_CATALOG.versioned.contentIncluded, true)
})

test("labels hold the keys tide 0.9.53 writes, as lists, and the team", () => {
  const labelled = line("tide.draft.opened", { ...base, ...target,
    labels: { paths: ["app/tide/"], packages: ["@miadi/tide-contract"], repositories: ["jgwill/Miadi"], addresses: ["miadi-chronicle://548"], issues: ["jgwill/Miadi#691"], team: "T1" } })
  assert.deepEqual(checkTideDraftEvent(labelled), [])
  const odd = line("tide.draft.opened", { ...base, labels: { paths: "app/tide/", topic: ["x"] } })
  assert.deepEqual(checkTideDraftEvent(odd), ["payload.labels.paths is not string[]", "payload.labels.topic is not a label"])
})

test("labels name the capabilities a draft touches, as a list of addresses", () => {
  const capable = line("tide.draft.readied", { ...base, ...target, scheduler: "judged", window_seconds: 3600,
    labels: { paths: ["/a/src/Miadi/packages/episode-ui"], capabilities: ["miadi-capability://jgwill/Miadi/package/@miadi/episode-ui"], team: "T8" } })
  assert.deepEqual(checkTideDraftEvent(capable), [])
  const sentence = line("tide.draft.opened", { ...base, ...target, labels: { capabilities: "the episode packages" } })
  assert.deepEqual(checkTideDraftEvent(sentence), ["payload.labels.capabilities is not string[]"])
})

test("only versioned carries words", () => {
  const carrying = Object.entries(TIDE_DRAFT_EVENT_CATALOG).filter(([, def]) => "contentIncluded" in def).map(([name]) => name)
  assert.deepEqual(carrying, ["versioned"])
  const words = line("tide.draft.parked", { ...base, text: "the words" })
  assert.deepEqual(checkTideDraftEvent(words), ["payload.text is not in the catalog"])
})

test("a missing field, a wrong type and a foreign event are named", () => {
  const { digest: _digest, ...noDigest } = base
  assert.deepEqual(checkTideDraftEvent(line("tide.draft.opened", noDigest)), ["payload.digest is required"])
  assert.deepEqual(checkTideDraftEvent(line("tide.draft.opened", { ...base, chars: "42" })), ["payload.chars is not number"])
  assert.deepEqual(checkTideDraftEvent(line("medicine-wheel.cycle.opened", base)), ['unknown event_type "medicine-wheel.cycle.opened"'])
  assert.equal(tideDraftEventName("tide.draft.toString"), null)
})

test("only a mctgo draft leaves the host", () => {
  assert.equal(tideDraftEventTravels(line("tide.draft.opened", base)), true)
  assert.equal(tideDraftEventTravels(line("tide.draft.opened", { ...base, kind: "shell" })), false)
})

test("schema/tide-draft-events.schema.json is the catalog's schema", () => {
  const committed = JSON.parse(readFileSync(schemaPath, "utf8"))
  assert.deepEqual(committed, tideDraftEventsJsonSchema(),
    "regenerate: node -e 'console.log(JSON.stringify(require(\"<compiled src/index.js>\").tideDraftEventsJsonSchema(), null, 2))'")
})
