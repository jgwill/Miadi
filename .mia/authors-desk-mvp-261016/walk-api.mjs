// End-to-end walk of the desk API on :3335 under a throwaway agent key; remove its files after.
//   node .mia/authors-desk-mvp-261016/walk-api.mjs   (Ref: jgwill/Miadi#780)
import { readFileSync } from "node:fs"
const D = new URL("../../packages/authors-desk/dist/index.js", import.meta.url).href
const { createDesk, addCard, reviseCard, setCardState, decideSuggestion, stageCard, addToDoorway } = await import(D)
const env = readFileSync(new URL("../../.env", import.meta.url), "utf8")
const token = /^MIADI_API_TOKEN_WRITER=(.*)$/m.exec(env)[1].replace(/^["']|["']$/g, "")
const BASE = "http://127.0.0.1:3335/api/ncp/desk/57"
const KEY = process.env.KEY ?? "agent-authors-desk-seat-api-test"
const AUTHOR = KEY.slice("agent-".length)
const reader = /^MIADI_API_TOKEN_READER=(.*)$/m.exec(env)?.[1]?.replace(/^["']|["']$/g, "")
// A person's token (ADMIN_TOKEN, or EH_TOKEN in /src/.env.miadi-260919 on gaia) is used only to prove a refused write.
let admin = process.env.ADMIN_TOKEN
try { admin ??= /^EH_TOKEN=(.*)$/m.exec(readFileSync("/src/.env.miadi-260919", "utf8"))?.[1]?.replace(/^["']|["']$/g, "") } catch {}
const H = { authorization: `Bearer ${token}`, "content-type": "application/json" }
const q = `?author=${KEY}`
const results = []
const check = (name, ok, detail = "") => { results.push([ok ? "PASS" : "FAIL", name, detail]); }
async function call(method, path, body) {
  const r = await fetch(`${BASE}${path}${q}`, { method, headers: H, body: body ? JSON.stringify(body) : undefined })
  return { status: r.status, body: await r.json().catch(() => null) }
}
const at = () => new Date().toISOString()

let g = await call("GET", "")
check("GET empty desk", g.status === 200 && g.body.desk === null && g.body.revision === null, `${g.status}`)
check("backstage lists ep57 takes and crossing", g.body.backstage.some((b) => b.kind === "take") && g.body.backstage.some((b) => b.kind === "crossing"), String(g.body.backstage.length))

let desk = addCard(createDesk({ author: AUTHOR, episode: "miadi-chronicle:57" }), { id: "c1", surface: "scene", at: at(), text: "First words.", cites: [{ address: "miadi-chronicle:57/captures/261016125614" }] })
let p = await call("PUT", "", { desk, expectedRevision: null })
check("PUT creates the desk", p.status === 200 && /^[0-9a-f]{64}$/.test(p.body.revision), `${p.status} ${JSON.stringify(p.body?.error ?? "")}`)
let rev = p.body.revision

const wrongAuthor = { ...desk, author: "someone-else" }
let w = await call("PUT", "", { desk: wrongAuthor, expectedRevision: rev })
check("PUT refuses replacing the author", w.status === 422, `${w.status} ${w.body?.error}`)

const overwritten = structuredClone(desk); overwritten.cards[0].revisions[0].text = "Tidied."
let o = await call("PUT", "", { desk: overwritten, expectedRevision: rev })
check("PUT refuses an overwritten revision", o.status === 422 && o.body.issues?.some((i) => i.code === "revision_overwritten"), `${o.status}`)

desk = reviseCard(desk, "c1", { text: "First words, again.", at: at() })
let stale = await call("PUT", "", { desk, expectedRevision: "0".repeat(64) })
check("PUT refuses a stale revision with 409", stale.status === 409, `${stale.status}`)
p = await call("PUT", "", { desk, expectedRevision: rev }); rev = p.body.revision
check("PUT saves revision 2", p.status === 200 && p.body.desk.cards[0].revisions.length === 2, `${p.status}`)

let s = await fetch(`http://127.0.0.1:3335/api/ncp/desk/57/suggestions${q}`, { method: "POST", headers: H, body: JSON.stringify({ surface: "question", text: "Whose story is this, read from the belt?", by: "e2e test agent", sources: [{ address: "miadi-foundation:wampum-narrative-engine", claimStatus: "interpreted" }] }) })
const sb = await s.json()
check("POST suggestion", s.status === 201 && sb.id, `${s.status} ${sb.error ?? ""}`)
let bad = await fetch(`http://127.0.0.1:3335/api/ncp/desk/57/suggestions${q}`, { method: "POST", headers: H, body: JSON.stringify({ surface: "scene", text: "x", by: "agent", sources: [{ address: "miadi-chronicle:57" }] }) })
check("POST suggestion on a scene is refused", bad.status === 422, `${bad.status}`)

g = await call("GET", ""); desk = g.body.desk; rev = g.body.revision
desk = decideSuggestion(desk, sb.id, { kind: "accepted", at: at(), newCardId: "c2" })
p = await call("PUT", "", { desk, expectedRevision: rev }); rev = p.body.revision
check("accept makes an empty card, no agent text in revisions", p.status === 200 && p.body.desk.cards.find((c) => c.id === "c2").revisions.length === 0, `${p.status}`)

desk = stageCard(setCardState(desk, "c1", "selected"), { cardId: "c1", act: 2, at: at() })
p = await call("PUT", "", { desk, expectedRevision: rev }); rev = p.body.revision
check("stage a selected revision into act 2", p.status === 200 && p.body.desk.onstage.acts[1].scenes[0].revision === 2, `${p.status} ${p.body?.error ?? ""}`)

let dw = await call("PUT", "", { desk: addToDoorway(desk, { address: "miadi-chronicle:57", at: at() }), expectedRevision: rev })
check("doorway refuses a community episode", dw.status === 422 && /is for the community/.test(dw.body.message), `${dw.status} ${dw.body?.message}`)
desk = addToDoorway(desk, { address: "miadi-review:d7dcde0c-8ab2-4cd7-98d6-a2a937ff28fd", at: at() })
p = await call("PUT", "", { desk, expectedRevision: rev }); rev = p.body.revision
check("doorway takes a public review", p.status === 200, `${p.status} ${p.body?.error ?? ""}`)

let c = await call("POST", "/crossing")
check("crossing runs and reports", c.status === 200 && c.body.belt.anchors.length === 1 && c.body.report.notes.some((n) => n.kind === "no_counterpart"), `${c.status} ${c.body?.error ?? ""}`)
check("crossing anchor carries the author's words", c.body?.belt?.anchors?.[0]?.title === "First words, again.", c.body?.belt?.anchors?.[0]?.title)

const open = await fetch(`http://127.0.0.1:3335/api/chronicle/open?uri=${encodeURIComponent(`miadi-chronicle:57/desk/${KEY}.crossing.json`)}`, { headers: { authorization: `Bearer ${token}` }, redirect: "manual" })
check("door opens the crossing file in the room", open.status === 302 && /file=desk%2F/.test(open.headers.get("location") ?? ""), `${open.status} ${open.headers.get("location")}`)
const take = await fetch(`http://127.0.0.1:3335/api/chronicle/open?uri=${encodeURIComponent("miadi-chronicle:120/threads.yaml#PT8")}`, { redirect: "manual" })
check("door opens a thread for a visitor (public ep120)", take.status === 302 && /file=threads.yaml#PT8/.test(take.headers.get("location") ?? ""), `${take.status} ${take.headers.get("location")}`)
const takeVisitor = await fetch(`http://127.0.0.1:3335/api/chronicle/open?uri=${encodeURIComponent("miadi-chronicle:120/captures/261016115723")}`, { redirect: "manual" })
check("door keeps a take from a visitor", takeVisitor.status === 404, `${takeVisitor.status}`)
const ckpt = await fetch(`http://127.0.0.1:3335/api/chronicle/open?uri=${encodeURIComponent("miadi-chronicle:557/compaction/checkpoint-261015-02")}`, { redirect: "manual" })
check("door opens a checkpoint on its abstract", ckpt.status === 302 && /human-abstract.md/.test(ckpt.headers.get("location") ?? ""), `${ckpt.status} ${ckpt.headers.get("location")}`)

const anon = await fetch(`${BASE}${q}`)
check("desk API refuses an anonymous reader", anon.status === 401 || anon.status === 403, `${anon.status}`)
const no66 = await fetch(`http://127.0.0.1:3335/api/ncp/desk/66${q}`, { headers: H })
check("no desk in an episode without a manifest (66)", no66.status === 404, `${no66.status}`)

// ── the review's findings ──
const withCookie = (cookie) => ({ "content-type": "application/json", cookie: `miadi_ncp_token=${encodeURIComponent(cookie)}` })
g = await call("GET", ""); desk = g.body.desk; rev = g.body.revision
if (admin) {
  const f1 = await fetch(`${BASE}${q}`, { method: "PUT", headers: withCookie(admin), body: JSON.stringify({ desk, expectedRevision: rev }) })
  check("F1 a person's token in the studio cookie does not write an agent desk", f1.status === 403, `${f1.status}`)
  const f1b = await fetch(`${BASE}${q}`, { method: "PUT", headers: { "content-type": "application/json", authorization: `Bearer ${admin}` }, body: JSON.stringify({ desk, expectedRevision: rev }) })
  check("F1 a person's bearer token does not write an agent desk", f1b.status === 403, `${f1b.status}`)
}
const f12 = await fetch(`${BASE}?author=person-someone`, { method: "PUT", headers: H, body: JSON.stringify({ desk: createDesk({ author: "Someone" }), expectedRevision: null }) })
check("F3/F12 the shared writer does not write a person's desk", f12.status === 403, `${f12.status}`)
const f4 = await fetch(`http://127.0.0.1:3335/api/ncp/desk/57/suggestions${q}`, { method: "POST", headers: H, body: JSON.stringify({ surface: "spark", text: "A spark from the walk.", by: "walk agent", sources: [{ address: "miadi-chronicle:120" }] }) })
check("F4 the shared writer names the agent", f4.status === 201, `${f4.status}`)
if (reader) {
  const f2 = await fetch(`${BASE}${q}`, { headers: { authorization: `Bearer ${reader}` } })
  const f2b = await f2.json()
  const take = f2b.backstage?.find((b) => b.kind === "take")
  check("F2 a reader sees takes by address, not their transcripts", f2.status === 200 && take && /opens to those who can write/.test(take.excerpt), `${f2.status} ${take?.excerpt?.slice(0, 50)}`)
  const f7 = await fetch(`http://127.0.0.1:3335/api/chronicle/open?uri=${encodeURIComponent("miadi-chronicle:57/captures/261016125614")}`, { headers: { authorization: `Bearer ${reader}` }, redirect: "manual" })
  check("F7 the door names a take only to a writer", f7.status === 404, `${f7.status}`)
}
g = await call("GET", ""); desk = g.body.desk; rev = g.body.revision
for (const [address, want] of [["miadi-chronicle:120/captures", 422], ["miadi-chronicle:120/desk/x.desk.json", 422], ["miadi-chronicle:120/threads.yaml#PT8", 200]]) {
  const r = await call("PUT", "", { desk: addToDoorway(desk, { address, at: at() }), expectedRevision: rev })
  check(`F9 doorway ${want === 200 ? "takes" : "refuses"} ${address}`, r.status === want, `${r.status} ${r.body?.message ?? ""}`)
  if (r.status === 200) { desk = r.body.desk; rev = r.body.revision }
}
const broken = structuredClone(desk); broken.onstage.doorway = "not a list"
const f10 = await call("PUT", "", { desk: broken, expectedRevision: rev })
check("F10 a malformed doorway is a 422 with error and message", f10.status === 422 && f10.body.error && f10.body.message, `${f10.status} ${JSON.stringify(f10.body).slice(0, 80)}`)
const f10b = await fetch(`http://127.0.0.1:3335/api/ncp/desk/%25zz${q}`, { headers: H })
check("F10 a malformed episode ref is not a 500", f10b.status === 404 || f10b.status === 400, `${f10b.status}`)

for (const r of results) console.log(r.join("  "))
console.log(results.every((r) => r[0] === "PASS") ? "ALL PASS" : "SOME FAILED")
