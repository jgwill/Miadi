// The teachings' server code against an in-memory wheel: a person who asks is seated where the request is heard,
// a steward chooses where a request is held, a reviewer writes notes, and nobody does what their rights do not carry.
//
// Run, from the repository root:
//   node --import ./app/teachings/lib/test/register.mjs --test app/teachings/lib/test/stewardship.test.mjs
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { after, beforeEach, test } from "node:test"
import { circleNode, NewCircleSchema, membershipEdge } from "@medicine-wheel/community-identity"

const root = mkdtempSync(join(tmpdir(), "teachings-steward-"))
process.env.TEST_CHRONICLE = root
const HOME = "2026-11-07-episode-573-closing-a-cycle-the-person-answers-the-agents-continue"
const EP44 = "2026-06-10-episode-044-teaching-academic-foundations-of-miaco"
mkdirSync(join(root, HOME), { recursive: true })
mkdirSync(join(root, EP44), { recursive: true })
after(() => rmSync(root, { recursive: true, force: true }))

const wheelStub = await import("./stub-wheel.mjs")
const identityStub = await import("./stub-identity.mjs")
const { speakRequest, keepLine, readRequests, teachingsCeremony } = await import("../teachings.ts")
const { steward, stewardship } = await import("../stewardship.ts")
const { teachingRequest, requestStates } = await import("../../../../packages/teachings/src/index.ts")
const { state } = wheelStub

const person = (id, name, role, grants = []) => ({ person: { id, name, role, being: "human", status: "active", api_access: true, created_at: "", updated_at: "" }, grants })
const tushell = person("node:human:tushell", "Tushell", "story_keeper")
const admin = person("node:human:guillaume", "Guillaume", "admin")
const steward1 = person("node:human:steward", "Stella", "participant", ["teaching_steward"])
const reviewer = person("node:human:reviewer", "Rey", "participant", ["teaching_review"])
const nobody = person("node:human:nobody", "Nobody", "participant")
const FACTORY = "node:agent:factory"

function circle(id, name, extra = {}) {
  const node = circleNode(NewCircleSchema.parse({ name, intention: `Talk in ${name}`, facilitator_id: FACTORY, ...extra }))
  state.nodes.set(id, { ...node, id, created_at: "2026-11-07T00:00:00Z", updated_at: "2026-11-07T00:00:00Z" })
  const edge = membershipEdge(FACTORY, id, "facilitator")
  state.edges.push({ ...edge, id: `e-${id}` })
}

beforeEach(() => {
  delete process.env.MIADI_TEACHINGS_SEATING
  wheelStub.reset()
  identityStub.auditLog.length = 0
  rmSync(join(root, HOME, "teachings"), { recursive: true, force: true })
  circle("circle:573", "Episode 573 Root Circle")
  state.ceremonies.set(teachingsCeremony(), { id: teachingsCeremony(), type: "talking_circle", circle_id: "circle:573", participants: [], intentions: ["How a cycle closes"], timestamp: "2026-11-07T23:09:25Z" })
})

const seated = (personId, circleId) => state.edges.some((e) => e.relationship_type === "member_of" && e.from_id === personId && e.to_id === circleId)

function ask(who, question = "What is a draft?") {
  const made = teachingRequest({ question }, { id: who.person.id, name: who.person.name })
  keepLine(made.request)
  return made.request
}

test("a story keeper with no seat in the root circle asks for a teaching: they take the seat and the circle hears them", async () => {
  const request = ask(tushell)
  const heard = await speakRequest(tushell, request)
  assert.equal(heard.state, "spoken")
  assert.ok(seated("node:human:tushell", "circle:573"))
  assert.equal(state.diary.length, 1)
  assert.equal(state.diary[0].participant, "node:human:tushell")
  assert.deepEqual(state.diary[0].metadata.tags, ["teaching-request"])
  assert.ok(identityStub.auditLog.some((a) => a.action === "circle.joined" && a.meta.as === "asking for a teaching"))
})

test("a person already seated is not seated twice", async () => {
  state.edges.push({ ...membershipEdge("node:human:tushell", "circle:573", "member"), id: "e-t" })
  const before = state.edges.length
  assert.equal((await speakRequest(tushell, ask(tushell))).state, "spoken")
  assert.equal(state.edges.length, before)
})

test("with seating off, the refusal says why and nobody is seated", async () => {
  process.env.MIADI_TEACHINGS_SEATING = "off"
  const heard = await speakRequest(tushell, ask(tushell))
  assert.equal(heard.state, "owed")
  assert.match(heard.reason, /seating on speaking is off/)
  assert.ok(!seated("node:human:tushell", "circle:573"))
  assert.equal(state.diary.length, 0)
})

test("an inactive or full circle seats nobody, and says which", async () => {
  state.nodes.get("circle:573").metadata.active = false
  assert.match((await speakRequest(tushell, ask(tushell))).reason, /inactive/)
  state.nodes.get("circle:573").metadata.active = true
  state.nodes.get("circle:573").metadata.capacity = 1
  assert.match((await speakRequest(tushell, ask(tushell))).reason, /full/)
  assert.equal(state.diary.length, 0)
})

test("a ceremony with no circle can be spoken in only by its participants", async () => {
  state.ceremonies.set("bare", { id: "bare", type: "talking_circle", participants: ["node:human:guillaume"], intentions: [], timestamp: "2026-11-07T00:00:00Z" })
  const request = ask(tushell)
  assert.match((await speakRequest(tushell, request, { ceremony: "bare" })).reason, /no circle/)
  assert.equal((await speakRequest(admin, request, { ceremony: "bare" })).state, "spoken")
})

test("who may steward and who may review", async () => {
  assert.deepEqual(await stewardship(admin), { steward: true, reviewer: true })
  assert.deepEqual(await stewardship(steward1), { steward: true, reviewer: true })
  assert.deepEqual(await stewardship(reviewer), { steward: false, reviewer: true })
  assert.deepEqual(await stewardship(nobody), { steward: false, reviewer: false })
})

test("a steward opens a new circle and its first ceremony for a request, seats the asker and says their words as theirs", async () => {
  const request = ask(tushell, "Un enseignement qui explique le brouillon")
  const result = await steward(steward1, { action: "hold", request: request.at, where: { mode: "new-circle", name: "Miette's teachings" }, seat: true })
  assert.equal(result.ok, true, result.message)
  assert.equal(result.circle.state, "spoken")
  const [circleId] = [...state.nodes.keys()].filter((id) => id !== "circle:573")
  assert.equal(state.nodes.get(circleId).name, "Miette's teachings")
  assert.ok(seated("node:human:steward", circleId), "the steward facilitates the new circle")
  assert.ok(seated("node:human:tushell", circleId), "the asker is seated in it")
  const ceremony = [...state.ceremonies.values()].find((c) => c.circle_id === circleId)
  assert.ok(ceremony && ceremony.type === "talking_circle")
  assert.equal(result.held.ceremony, ceremony.id)
  const turn = state.diary.at(-1)
  assert.equal(turn.participant, "node:human:tushell")
  assert.equal(turn.content, "Un enseignement qui explique le brouillon")
  assert.deepEqual(turn.metadata.said_by, { id: "node:human:steward", name: "Stella" })
  const [kept] = readRequests()
  assert.deepEqual(kept.held, { circle: circleId, ceremony: ceremony.id })
  assert.equal(kept.circle.state, "spoken")
  assert.equal(requestStates([kept], [])[0].state, "heard")
  assert.equal(result.landing.state, "landed")
})

test("an existing ceremony, with the asker not seated: the steward says that they asked, as their own turn", async () => {
  circle("circle:other", "The reading circle")
  state.ceremonies.set("other-ceremony", { id: "other-ceremony", type: "talking_circle", circle_id: "circle:other", participants: [], intentions: ["Reading"], timestamp: "2026-11-08T00:00:00Z" })
  const request = ask(tushell)
  const result = await steward(admin, { action: "hold", request: request.at, where: { mode: "ceremony", ceremony: "other-ceremony" }, seat: false })
  assert.equal(result.ok, true, result.message)
  assert.ok(!seated("node:human:tushell", "circle:other"))
  const turn = state.diary.at(-1)
  assert.equal(turn.participant, "node:human:guillaume")
  assert.match(turn.content, /^Tushell asked for a teaching \(.+\): What is a draft\?$/)
  assert.equal(turn.ceremony_id, "other-ceremony")
})

test("a new ceremony in an existing circle holds the circle's members; an unknown circle is refused", async () => {
  const request = ask(tushell)
  assert.equal((await steward(steward1, { action: "hold", request: request.at, where: { mode: "new-ceremony", circle: "circle:none" }, seat: true })).ok, false)
  // The Factory holds the circle and does not speak in it: it is no participant of the ceremony.
  process.env.MIADI_FACTORY_PERSON = FACTORY
  after(() => delete process.env.MIADI_FACTORY_PERSON)
  const result = await steward(steward1, { action: "hold", request: request.at, where: { mode: "new-ceremony", circle: "circle:573", intention: "Draft, shared" }, seat: true })
  assert.equal(result.ok, true, result.message)
  const made = [...state.ceremonies.values()].find((c) => c.intentions[0] === "Draft, shared")
  assert.deepEqual(made.participants, [])
  assert.equal(made.circle_id, "circle:573")
})

test("saying it again for the asker works once, then the circle has heard it", async () => {
  const request = ask(tushell)
  keepLine({ said: request.at, at: new Date().toISOString(), circle: { state: "owed", reason: "x" } })
  const first = await steward(steward1, { action: "say", request: request.at })
  assert.equal(first.ok, true, first.message)
  assert.ok(seated("node:human:tushell", "circle:573"))
  const second = await steward(steward1, { action: "say", request: request.at })
  assert.equal(second.ok, false)
  assert.equal(second.status, 409)
})

test("rights are enforced: nobody holds, a reviewer does not hold or open a stage that is not theirs, an unknown request is not found", async () => {
  const request = ask(tushell)
  const hold = { action: "hold", request: request.at, where: { mode: "teachings" }, seat: true }
  assert.equal((await steward(nobody, hold)).status, 403)
  assert.equal((await steward(reviewer, hold)).status, 403)
  assert.equal((await steward(reviewer, { action: "say", request: request.at })).status, 403)
  assert.equal((await steward(reviewer, { action: "stage", request: request.at, stage: "evaluating" })).status, 403)
  assert.equal((await steward(nobody, { action: "note", request: request.at, note: "x" })).status, 403)
  assert.equal((await steward(admin, { action: "say", request: "2020-01-01T00:00:00.000Z" })).status, 404)
})

test("a reviewer writes a note and moves a request between review and revision; both are heard and kept", async () => {
  const request = ask(tushell)
  assert.equal((await steward(reviewer, { action: "note", request: request.at, note: "Paragraph 2 names two ideas." })).ok, true)
  assert.equal((await steward(reviewer, { action: "stage", request: request.at, stage: "in-review", note: "Read against C1 to C9." })).ok, true)
  assert.equal((await steward(reviewer, { action: "stage", request: request.at, stage: "revising" })).ok, true)
  const [kept] = readRequests()
  assert.equal(kept.stage, "revising")
  assert.deepEqual(kept.notes.map((n) => [n.by.name, n.stage ?? null]), [["Rey", null], ["Rey", "in-review"]])
  assert.equal(state.diary.length, 3)
  assert.deepEqual(state.diary[0].metadata.tags, ["teaching-editorial"])
  assert.ok(state.diary.every((d) => d.participant === "node:human:reviewer"))
  assert.ok(seated("node:human:reviewer", "circle:573"), "a reviewer who speaks in the circle is seated there")
})

test("a host episode must be in the chronicle; a proposed one may be described in words", async () => {
  const request = ask(tushell)
  assert.equal((await steward(steward1, { action: "stage", request: request.at, stage: "host-found" })).status, 400)
  assert.equal((await steward(steward1, { action: "stage", request: request.at, stage: "host-found", host: "9999" })).status, 404)
  assert.equal((await steward(steward1, { action: "stage", request: request.at, stage: "host-found", host: "miadi-chronicle://44" })).ok, true)
  assert.equal(readRequests()[0].host, EP44)
  assert.equal((await steward(steward1, { action: "stage", request: request.at, stage: "episode-proposed", host: "A new episode on the circle of reading" })).ok, true)
  assert.equal(readRequests()[0].host, "A new episode on the circle of reading")
})

test("every steward act is one line in the request's file and one commit by path", async () => {
  const request = ask(tushell)
  await steward(steward1, { action: "stage", request: request.at, stage: "evaluating" })
  const lines = readFileSync(join(root, HOME, "teachings", "requests.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l))
  assert.equal(lines.length, 2)
  assert.equal(lines[1].stage, "evaluating")
  assert.deepEqual(lines[1].by, { id: "node:human:steward", name: "Stella" })
  const { landed } = await import("./stub-chronicle.mjs")
  assert.match(landed.at(-1).subject, /Stella moved a request/)
  assert.deepEqual(landed.at(-1).paths, [`${HOME}/teachings/requests.jsonl`])
})

// jgwill/Miadi#1152, T14: a request kept for a person who asked somewhere else.
test("a steward keeps a request a person asked elsewhere: it is theirs, marked relayed, said as the steward's turn, and the person is not seated", async () => {
  state.nodes.set("node:human:guillaume", { id: "node:human:guillaume", name: "Guillaume", type: "human" })
  const words = "adjustments to existing one as well as new ones that might be required"
  const result = await steward(steward1, { action: "ask", person: "node:human:guillaume", question: words, from: "session c06e9b53, 2026-11-30T16:46:24Z" })
  assert.equal(result.ok, true, result.message)
  const [kept] = readRequests()
  assert.equal(kept.question, words)
  assert.deepEqual(kept.person, { id: "node:human:guillaume", name: "Guillaume" })
  assert.equal(kept.how, "relayed")
  assert.deepEqual(kept.relayed, { by: { id: "node:human:steward", name: "Stella" }, from: "session c06e9b53, 2026-11-30T16:46:24Z" })
  assert.equal(kept.circle.state, "spoken")
  assert.equal(state.diary.at(-1).participant, "node:human:steward")
  assert.ok(state.diary.at(-1).content.includes(words))
  assert.deepEqual(state.diary.at(-1).metadata.tags, ["teaching-request", "teaching-request-relayed"])
  assert.equal(seated("node:human:guillaume", "circle:573"), false)
})

test("the ask act is the steward's: a reviewer and a person without the right are refused, and so are an unknown person and a missing address", async () => {
  state.nodes.set("node:human:guillaume", { id: "node:human:guillaume", name: "Guillaume", type: "human" })
  const act = { action: "ask", person: "node:human:guillaume", question: "What is a draft?", from: "factory mail uid 1" }
  assert.equal((await steward(reviewer, act)).status, 403)
  assert.equal((await steward(nobody, act)).status, 403)
  assert.equal((await steward(steward1, { ...act, person: "node:human:absent" })).status, 404)
  assert.equal((await steward(steward1, { ...act, person: "circle:573" })).status, 404)
  assert.equal((await steward(steward1, { ...act, from: " " })).status, 400)
  assert.equal((await steward(steward1, { ...act, question: " " })).status, 400)
  assert.equal((await steward(steward1, { ...act, revises: "573/no-such-teaching" })).status, 404)
  assert.equal(readRequests().length, 0)
})
