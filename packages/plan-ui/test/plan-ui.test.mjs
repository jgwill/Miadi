import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { ActsPanel, httpPlanRoomTransport, PlanListView, PlanRoomError, PlanRoomView } from "../dist/index.js"

const place = { tmux: "work", pane: "%1", session_id: null }
const room = (over = {}) => ({
  id: "s1", mission: null, title: "One page", plan: null, voice: null, answers: [], acts: [],
  reading: { title: null, recommendation: "revise", reason: null, changes: [], withdrawn: [], acts: [{ code: "M1", title: "Ask what C1 costs", body: "I bring the answer here." }], file: "insight-1.md", markdown: "", at: "2026-12-31T10:00:00.000Z", path: "/x/insight-1.md", version: 1, answers_this_plan: true, plan_version: 1 },
  seat: { ...place, tmux: "work-miette-insight", pane: "%2", listening: true },
  planner: { ...place, dialog: null },
  ...over,
})
const asked = (over = {}) => ({ v: 1, id: "a1", at: "2026-12-31T10:05:00.000Z", by: { name: "Ada", person_id: "p" }, plan: "plan-1.md", reading: "insight-1.md", act: "offered", code: "M1", title: "Ask what C1 costs", text: "M1. Ask what C1 costs.", changes: [], words: "", state: "asked", report: "", reported_at: null, ...over })
const draw = (r) => renderToStaticMarkup(createElement(ActsPanel, { room: r, transport: { room: async () => r }, onAsked: async () => {} }))

/** A server that answers one body, and keeps what it was asked. */
const door = (status, body) => {
  const calls = []
  return { calls, fetch: async (url, init) => { calls.push({ url: String(url), method: init?.method ?? "GET", body: init?.body ? JSON.parse(init.body) : undefined }); return new Response(typeof body === "string" ? body : JSON.stringify(body), { status }) } }
}

test("the views draw on a server before anything is read", () => {
  const transport = { room: async () => room(), list: async () => [] }
  assert.match(renderToStaticMarkup(createElement(PlanRoomView, { id: "s1", transport })), /Reading the plan/)
  assert.match(renderToStaticMarkup(createElement(PlanListView, { transport })), /Reading the plans/)
})

test("an act she offers is a row, and one that was asked is not offered again until she says it was not done", () => {
  assert.match(draw(room()), /data-act="M1"/)
  for (const [state, offered] of [["asked", false], ["taken", false], ["done", false], ["not_done", true]]) {
    const html = draw(room({ acts: [asked({ state, report: state === "done" ? "It costs a day." : "" })] }))
    assert.equal(html.includes('data-act="M1"'), offered, state)
    assert.ok(html.includes(`data-state="${state}"`), state)
  }
  assert.match(draw(room({ acts: [asked({ state: "done", report: "It costs a day." })] })), /It costs a day\./)
})

test("the last thing she says in a turn is shown, and not what she says while she works", async () => {
  const d = door(200, { agent: null, entries: [{ role: "human", text: "Why V1?" }, { role: "agent", text: "I am reading it again." }, { role: "tool", text: "Read" }, { role: "agent", text: "It has no name." }, { role: "human", text: "MIETTE WAKE: a new version" }, { role: "agent", text: "I accept version 2." }] })
  const t = httpPlanRoomTransport({ plans: "/api/plans", tide: "/api/tide", fetch: d.fetch })
  assert.deepEqual((await t.conversation({ ...place })).entries.map((e) => e.text), ["Why V1?", "It has no name.", "I accept version 2."])
})

test("what she was given to carry stays readable, with what each code named", () => {
  const html = draw(room({ acts: [asked({ act: "carry", code: null, text: "Revise the plan with V1 from Miette's reading, /x/insight-1.md.", changes: [{ code: "V1", choice: "take", note: "", title: "The cost, in C1" }] })] }))
  assert.ok(html.replaceAll('<span aria-hidden="true">…/</span>', "").replace(/<[^>]+>/g, "").replaceAll("&#x27;", "'").includes("Revise the plan with V1 from Miette's reading, /x/insight-1.md."))
  assert.match(html, /The cost, in C1/)
})

test("nothing is offered by a seat that does not run, nor by a reading of an earlier version", () => {
  assert.equal(draw(room({ seat: { ...place, pane: null, listening: false } })), "")
  assert.equal(draw(room({ reading: { ...room().reading, answers_this_plan: false } })), "")
})

test("the doors are asked by address, with the id as one segment", async () => {
  const d = door(200, { room: room() })
  const t = httpPlanRoomTransport({ plans: "/api/plans", fetch: d.fetch })
  await t.room("a:b c")
  assert.equal(d.calls[0].url, "/api/plans/a%3Ab%20c")
  await t.ask("s1", { act: "offered", code: "M1", reading: "insight-1.md", changes: [], words: "", text: "M1. Ask what C1 costs." })
  assert.deepEqual([d.calls[1].url, d.calls[1].method, d.calls[1].body.code], ["/api/plans/s1/acts", "POST", "M1"])
  assert.equal(t.say, undefined, "no conversation without the doors of live sessions")
})

test("a refusal is the host's own sentence, and a page that is not JSON is said by its number", async () => {
  const refused = httpPlanRoomTransport({ plans: "/p", fetch: door(409, { error: "Nothing was sent: the plan changed.", code: "changed" }).fetch })
  await assert.rejects(refused.answer("s1", {}), (e) => e instanceof PlanRoomError && e.code === "changed" && e.message === "Nothing was sent: the plan changed.")
  await assert.rejects(httpPlanRoomTransport({ plans: "/p", fetch: door(502, "<html>").fetch }).room("s1"), /502/)
  await assert.rejects(httpPlanRoomTransport({ plans: "/p", denied: "Ask an admin.", fetch: door(403, { error: "Forbidden" }).fetch }).room("s1"), /Ask an admin\./)
})

test("her conversation holds what was said, and not what a machine typed", async () => {
  const d = door(200, { agent: { status: "busy" }, entries: [{ role: "human", text: "Why V1?" }, { role: "tool", text: "Read" }, { role: "human", text: "MIETTE WAKE: a new version" }, { role: "human", text: "You are Miette in the plan insight seat zz-miette-insight." }, { role: "agent", at: "t", text: "It has no name." }] })
  const t = httpPlanRoomTransport({ plans: "/p", tide: "/t", fetch: d.fetch })
  assert.deepEqual(await t.conversation({ ...place }), { busy: true, entries: [{ from: "person", at: null, text: "Why V1?" }, { from: "miette", at: "t", text: "It has no name." }] })
  await t.say({ ...place }, "hello")
  assert.deepEqual(d.calls[1].body, { pane: "%1", message: "hello", submit: true, expect_session: "work" })
})

test("every class the views name is in the stylesheet", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8")
  const names = new Set(["plan-list", "plan-room", "acts-panel", "talk-panel", "pieces"].flatMap((f) => [...readFileSync(new URL(`../src/${f}.tsx`, import.meta.url), "utf8").matchAll(/className=(?:"([^"]+)"|\{([^}]+)\})/g)].flatMap((m) => (m[1] ?? m[2]).match(/plan-ui[\w-]*/g) ?? [])))
  assert.ok(names.size > 8)
  for (const n of names) assert.ok(css.includes(`.${n}`), n)
})
