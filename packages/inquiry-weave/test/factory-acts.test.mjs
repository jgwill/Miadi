import { test } from "node:test"
import assert from "node:assert/strict"
import { circleAct, factoryCaller, personAct, screenwalkAct } from "../dist/factory-acts.js"

const GUILLAUME = { id: "node:human:1:guil", name: "Guillaume", being: "human", role: "admin", status: "active" }
const MIA = { id: "node:human:2:mia", name: "Mia", being: "agent", role: "ceremony_facilitator", status: "active" }
const IGGY = { id: "node:agent:3:iggy", name: "Iggy", being: "agent", role: "admin", status: "active" }
const IGGY_ALLEN = { id: "node:human:4:ia", name: "Iggy Allen", being: "human", role: "participant", status: "active" }

/** The app as these acts meet it: the routes they call, and what was written. */
function app(me = GUILLAUME, { closed = false, visibility = "link" } = {}) {
  const members = [{ person_id: GUILLAUME.id, role: "facilitator", person: GUILLAUME }]
  const people = [GUILLAUME, MIA, IGGY, IGGY_ALLEN]
  const written = []
  const headers = []
  let revision = 3
  const answer = (status, body) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status })
  const fetchImpl = async (url, init) => {
    const { pathname, searchParams } = new URL(url)
    const path = decodeURIComponent(pathname)
    const body = init.body ? JSON.parse(init.body) : undefined
    headers.push(init.headers)
    const dry = body?.dry_run === true
    if (init.method !== "GET" && !dry) written.push([init.method, path + new URL(url).search, body])
    if (path === "/api/identity/me") return answer(200, { person: me, permissions: ["create_beats"], circles: [{ circle_id: "circle:1:a", name: "A", role: "facilitator" }] })
    if (path === "/api/identity/people") {
      const search = searchParams.get("search")?.toLowerCase() ?? ""
      return answer(200, { people: people.filter((p) => p.name.toLowerCase().includes(search)) })
    }
    if (path.startsWith("/api/identity/people/")) return me.role === "admin" ? answer(200, { person: {}, tokens: [{ id: "t" }], circles: [{ name: "A", role: "member" }], kind: { name: "client" } }) : answer(403, { error: "no" })
    if (path === "/api/circles" && init.method === "GET") return answer(200, { circles: [{ id: "circle:1:a", name: "A", intention: "x", episode_path: "2026-12-10-episode-594-x" }, { id: "circle:2:b", name: "B", intention: "y" }] })
    if (path === "/api/circles") return answer(201, { circle: { id: "circle:9:z", ...body } })
    if (path === "/api/chronicle/episodes/594/wheel") return answer(200, { episode: { path: "2026-12-10-episode-594-x" } })
    if (path === "/api/circles/circle:1:a") return answer(200, { circle: { id: "circle:1:a", name: "A", active: true }, members, ceremonies: [], me: { role: "facilitator" }, can: {} })
    if (path === "/api/circles/circle:1:a/members") {
      if (init.method === "POST") members.push({ person_id: body.person_id, role: body.role, person: people.find((p) => p.id === body.person_id) })
      else members.splice(members.findIndex((m) => m.person_id === searchParams.get("person_id")), 1)
      return answer(201, {})
    }
    if (path === "/api/circles/circle:1:a/ceremonies") return answer(201, { ceremony: { id: "c-new" }, owedActions: [] })
    if (path === "/api/ceremony/c-1") return answer(200, { ceremony: { id: "c-1", type: "talking_circle", participants: [GUILLAUME.id] }, circle: { id: "circle:1:a", name: "A", members }, turns: [{ id: "t", speaker_name: "Mia", prose: "whole", description: "wh…" }], diary: [], closed, closing: closed ? { id: "c-2" } : null, names: { [GUILLAUME.id]: "Guillaume" } })
    if (path === "/api/ceremony/c-1/turns") return answer(201, { turn: { id: "t2", speaker_name: me.name } })
    if (path === "/api/ceremony/c-1/diary") return answer(201, { entry: { id: "d1" } })
    if (path === "/api/ceremony/c-1/close") return answer(201, { closing: { id: "c-2" } })
    if (path === "/api/screenwalks/registrations/26/followups" && init.method === "GET") return answer(200, { total: 1, last_seq: 4, groups: [{ label: "Open", items: [{ id: "fu-1", state: "open", text: "x", history: [1], take_up: { standing: { outcome: "agent_now" } } }] }, { label: "Done", items: [] }] })
    if (path === "/api/screenwalks/registrations/26/followups/fu-1") return answer(200, { followup: { id: "fu-1", state: "claimed", claimed_by: { actor: { name: "Lane" } } }, landing: { state: "pushed" } })
    if (path === "/api/screenwalks/registrations/26/followups") return answer(201, { followups: [] })
    if (path === "/api/screenwalks/registrations/26/review" && init.method === "GET") return searchParams.get("format") === "markdown" ? answer(200, "# page") : answer(200, { revision, review: null })
    if (path === "/api/screenwalks/registrations/26/review") return dry ? answer(200, { dry_run: true, url: "https://r/api", request: { body: { title: "Walk", visibility } } }) : answer(200, { published: true })
    return answer(404, { error: `no ${path}` })
  }
  return { caller: { base: "http://app", token: "t-own", fetchImpl }, written, headers, members, moveRevision: () => (revision += 1) }
}

test("the account's own token is sent, and never the writer's", async () => {
  assert.equal(factoryCaller({ MIADI_ACCOUNT_TOKEN: "own", MIADI_PERSON_TOKEN: "p", MIADI_API_TOKEN_WRITER: "w" }, "http://app").token, "own")
  assert.equal(factoryCaller({ MIADI_PERSON_TOKEN: "seat" }, "http://app").token, "seat")
  assert.equal(factoryCaller({ MIADI_SEAT_TOKEN: "mino", MIADI_ACCOUNT_TOKEN: "own" }, "http://app").token, "mino")
  assert.throws(() => factoryCaller({ MIADI_API_TOKEN_WRITER: "w" }, "http://app"), /no token of its own/)
  const site = app()
  await personAct(site.caller, {})
  assert.equal(site.headers[0].authorization, "Bearer t-own")
})

test("a person: who the token answers for, and one person without their tokens", async () => {
  const me = await personAct(app().caller, {})
  assert.equal(me.you.name, "Guillaume")
  assert.deepEqual(me.circles, ["A (facilitator) circle:1:a"])
  const found = await personAct(app().caller, { find: "guillaume" })
  assert.equal(found.count, 1)
  assert.ok(!JSON.stringify(found).includes("tokens"))
  assert.equal((await personAct(app(MIA).caller, { find: "miadi-person://node:agent:3:iggy" })).people[0].name, "Iggy")
  assert.equal((await personAct(app().caller, { find: "iggy" })).count, 2)
})

test("seating takes two calls: the first writes nothing and says who, where and under whose name", async () => {
  const site = app()
  const shown = await circleAct(site.caller, { act: "seat", circle: "miadi-circle://circle:1:a", person: "Iggy" })
  assert.equal(shown.state, "confirm")
  assert.match(shown.will, /Seat Iggy \(agent\) as member in "A"/)
  assert.match(shown.next, /under the name of Guillaume/)
  assert.deepEqual(site.written, [])
  const done = await circleAct(site.caller, { act: "seat", circle: "circle:1:a", person: "Iggy", confirm: shown.confirm })
  assert.equal(done.state, "done")
  assert.deepEqual(site.written, [["POST", "/api/circles/circle:1:a/members", { person_id: IGGY.id, role: "member" }]])
  assert.equal((await circleAct(site.caller, { act: "seat", circle: "circle:1:a", person: "Iggy" })).state, "unchanged")
})

test("a code stands for what was shown: another role, or a circle that changed, shows again", async () => {
  const site = app()
  const { confirm } = await circleAct(site.caller, { act: "seat", circle: "circle:1:a", person: "Mia" })
  assert.equal((await circleAct(site.caller, { act: "seat", circle: "circle:1:a", person: "Mia", role: "facilitator", confirm })).state, "confirm")
  site.members.push({ person_id: IGGY.id, role: "member", person: IGGY })
  const again = await circleAct(site.caller, { act: "seat", circle: "circle:1:a", person: "Mia", confirm })
  assert.equal(again.state, "confirm")
  assert.match(again.next, /has changed since/)
  assert.deepEqual(site.written, [])
})

test("a name two people answer to is not chosen", async () => {
  await assert.rejects(circleAct(app().caller, { act: "seat", circle: "circle:1:a", person: "igg" }), /names 2 people.*node:agent:3:iggy/)
})

test("an agent that says who it is speaks at once, and never as another", async () => {
  const mia = app(MIA)
  await assert.rejects(circleAct(mia.caller, { act: "speak", ceremony: "c-1", said: "hello", as: "Mino" }), /recorded as Mia's, not Mino's/)
  assert.equal((await circleAct(mia.caller, { act: "speak", ceremony: "c-1", said: "hello" })).state, "confirm")
  assert.deepEqual(mia.written, [])
  assert.equal((await circleAct(mia.caller, { act: "speak", ceremony: "c-1", said: "hello", as: "mia" })).state, "done")
  assert.deepEqual(mia.written, [["POST", "/api/ceremony/c-1/turns", { said: "hello" }]])
})

test("a human's words are shown first, whatever the caller says", async () => {
  const human = app()
  const shown = await circleAct(human.caller, { act: "diary", ceremony: "c-1", content: "one two", as: "Guillaume" })
  assert.equal(shown.state, "confirm")
  assert.match(shown.then, /Guillaume is a human/)
  assert.deepEqual(human.written, [])
  await circleAct(human.caller, { act: "diary", ceremony: "c-1", content: "one two", as: "Guillaume", confirm: shown.confirm })
  assert.equal(human.written.length, 1)
})

test("a ceremony is read whole, opened with the members named, and closed once", async () => {
  const site = app()
  const read = await circleAct(site.caller, { ceremony: "miadi-ceremony://c-1" })
  assert.equal(read.turns[0].said, "whole")
  assert.deepEqual(read.participants, ["Guillaume"])
  const opening = { act: "open_ceremony", circle: "circle:1:a", intention: "we meet", episode: "594" }
  const shown = await circleAct(site.caller, opening)
  assert.match(shown.then, /1 members now: Guillaume/)
  const opened = await circleAct(site.caller, { ...opening, confirm: shown.confirm })
  assert.equal(opened.address, "miadi-ceremony://c-new")
  assert.equal(site.written[0][2].episode_path, "2026-12-10-episode-594-x")
  assert.equal((await circleAct(app(GUILLAUME, { closed: true }).caller, { act: "close", ceremony: "c-1" })).state, "unchanged")
})

test("circles are listed by words and by episode", async () => {
  assert.equal((await circleAct(app().caller, {})).count, 2)
  const one = await circleAct(app().caller, { episode: "594" })
  assert.deepEqual(one.circles.map((c) => c.address), ["miadi-circle://circle:1:a"])
})

test("a follow-up: read in short lines, moved under the agent's name", async () => {
  const site = app()
  const read = await screenwalkAct(site.caller, { screenwalk: "miadi-screenwalk://26", read: "followups" })
  assert.deepEqual(read.groups, [{ label: "Open", items: [{ id: "fu-1", state: "open", text: "x", take_up: "agent_now" }] }])
  await assert.rejects(screenwalkAct(site.caller, { screenwalk: "26", followup: "fu-1", act: "claim" }), /answers for Guillaume, a human/)
  await assert.rejects(screenwalkAct(site.caller, { screenwalk: "26", followup: "fu-1", act: "rule" }), /a person's word/)
  assert.deepEqual(site.written, [])
  const moved = await screenwalkAct(site.caller, { screenwalk: "26", followup: "fu-1", act: "claim", note: "mine", agent: { name: "Lane" } })
  assert.equal(moved.followup.claimed_by, "Lane")
  assert.deepEqual(site.written, [["POST", "/api/screenwalks/registrations/26/followups/fu-1", { act: "claim", note: "mine", agent: { name: "Lane" } }]])
})

test("a review is published in two calls, and says who can read it", async () => {
  const site = app(MIA)
  const shown = await screenwalkAct(site.caller, { screenwalk: "26", act: "publish_review" })
  assert.equal(shown.state, "confirm")
  assert.match(shown.then, /Anyone who has its link/)
  assert.deepEqual(site.written, [])
  site.moveRevision()
  assert.equal((await screenwalkAct(site.caller, { screenwalk: "26", act: "publish_review", confirm: shown.confirm })).state, "confirm")
  const { confirm } = await screenwalkAct(site.caller, { screenwalk: "26", act: "publish_review" })
  assert.equal((await screenwalkAct(site.caller, { screenwalk: "26", act: "publish_review", confirm })).published, true)
  assert.match((await screenwalkAct(app(MIA).caller, { screenwalk: "26", act: "publish_review" })).then, /without signing in.*may also list/)
  assert.match((await screenwalkAct(app(MIA, { visibility: "private" }).caller, { screenwalk: "26", act: "publish_review" })).then, /signed in/)
})

test("the app's refusal is said in its own words", async () => {
  await assert.rejects(circleAct(app().caller, { circle: "circle:8:none" }), /404: no \/api\/circles\/circle:8:none/)
})
