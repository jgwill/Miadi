// The model beside the code: models/draft-to-session/ against the catalog it names and the
// runtime that writes it (jgwill/Miadi#1080). The machine's events are the tide.draft.* events,
// its states are the states tide gives a draft, and the ERD's Draft is what `tide drafts list
// --json` prints. When one of the three moves, this test names what the others no longer say.
//
// Run:  cd packages/tide-contract && npm test

import { test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { TIDE_DRAFT_EVENT_CATALOG } from "../src/index"

const models = join(process.cwd(), "models", "draft-to-session")
const runtime = join(process.cwd(), "..", "..", "runtime", "tide-runtime", "tide_runtime", "pane_drafts.py")
const read = (name: string) => JSON.parse(readFileSync(join(models, name), "utf8"))

interface Transition { event: string; nextState?: string }
interface State { name: string; kind?: string; states?: State[]; transitions?: Transition[] }

const machine = read("draft-lifecycle.smdf.json").stateMachine as {
  events: { name: string; events: { id: string }[] }[]
  state: State
}
const allStates = (s: State): State[] => [s, ...(s.states ?? []).flatMap(allStates)]
const leaves = allStates(machine.state).filter((s) => !s.states?.length)
/** States of the drawing that tide does not hold: the prompt before a draft, and the composite of the open ones. */
const DRAWN_ONLY = new Set(["EmptyPrompt"])
/** A state tide holds that no event enters: the restore claims a draft before it types it back. */
const UNDRAWN = new Set(["restoring"])

const eventName = (name: string) => `Draft${name[0].toUpperCase()}${name.slice(1)}`

/** A Python set literal `NAME = {"a", "b"}` in pane_drafts.py. */
function pythonSet(source: string, name: string): string[] {
  const m = new RegExp(`^${name} = \\{([^}]*)\\}`, "m").exec(source)
  assert.ok(m, `${name} is no longer a set literal in pane_drafts.py`)
  return [...m[1].matchAll(/"([a-z]+)"/g)].map((x) => x[1])
}

test("each machine event is one catalog event, and each catalog event is in the machine", () => {
  const drawn = machine.events.flatMap((source) => source.events.map((e) => e.id)).sort()
  const catalog = Object.keys(TIDE_DRAFT_EVENT_CATALOG).map(eventName).sort()
  assert.deepEqual(drawn, catalog)
})

test("each state tide gives a draft is a state of the machine, and the machine draws no other", () => {
  if (!existsSync(runtime)) return // outside the repository, the runtime is not beside the package
  const source = readFileSync(runtime, "utf8")
  const held = new Set([...pythonSet(source, "OPEN_STATES"), ...pythonSet(source, "REOPENABLE"), "started"])
  const drawn = new Set(leaves.filter((s) => !DRAWN_ONLY.has(s.name)).map((s) => s.name.toLowerCase()))
  for (const state of held) if (!UNDRAWN.has(state)) assert.ok(drawn.has(state), `tide holds "${state}", the machine does not draw it`)
  for (const state of drawn) assert.ok(held.has(state), `the machine draws "${state}", tide holds no such state`)
})

test("the machine ends only where a draft became its session", () => {
  const finals = leaves.filter((s) => s.kind === "final").map((s) => s.name)
  assert.deepEqual(finals, ["Started"])
  const into = allStates(machine.state).flatMap((s) => (s.transitions ?? []).filter((t) => t.nextState === "Started").map((t) => `${s.name}:${t.event}`))
  assert.deepEqual(into, ["Launching:DraftStarted"])
})

test("the ERD's Draft is what tide drafts list --json prints", () => {
  if (!existsSync(runtime)) return
  const erd = read("draft-to-session.erdf.json") as { entities: { name: string; attributes: { name: string; stateOf?: string }[] }[] }
  const draft = erd.entities.find((e) => e.name === "Draft")
  assert.ok(draft, "the ERD has no Draft")
  const source = readFileSync(runtime, "utf8")
  const body = /^def public\(draft: Draft\) -> dict:\n([\s\S]*?)\n\n\n/m.exec(source)
  assert.ok(body, "pane_drafts.public() is not where this test reads it")
  const printed = new Set([...body[1].matchAll(/^\s+"(\w+)":/gm)].map((m) => m[1]))
  for (const a of draft.attributes) assert.ok(printed.has(a.name), `Draft.${a.name} is in the ERD, public() does not print it`)
  for (const key of ["sent_at", "started_at", "started_session", "started_session_id"]) {
    assert.ok(draft.attributes.some((a) => a.name === key), `public() prints ${key} for the cockpit, the ERD's Draft lacks it`)
  }
  assert.equal(draft.attributes.find((a) => a.name === "state")?.stateOf, "DraftLifecycle")
})

test("the system lists the three drawings, and each is there", () => {
  const system = read("draft-to-session.sysdf.json") as { members: { path: string }[] }
  const paths = system.members.map((m) => m.path).sort()
  assert.deepEqual(paths, ["draft-lifecycle.smdf.json", "draft-to-session.erdf.json", "send-a-draft.sqdf.json"])
  for (const p of paths) assert.ok(existsSync(join(models, p)), `${p} is listed and missing`)
})
