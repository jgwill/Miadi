// Read-only verification on :3335 after the deploy (jgwill/Miadi#1102): nothing is written.
import fs from "node:fs"
const B = process.argv[2]; const payloadFile = process.argv[3]
const H = { "content-type": "application/json", authorization: "Bearer " + process.env.MIADI_PERSON_TOKEN }
const j = async (p, o) => { const r = await fetch(B + p, o); return { s: r.status, b: await r.json().catch(() => ({})) } }
const door = await j("/api/screenwalks/registrations?format=entry")
console.log("door describes amend_by_entry:", !!door.b.operations?.amend_by_entry)
const rel = await j("/api/chronicle/episodes/257/relations", { headers: H })
console.log("Episode 257 relations:", rel.s, rel.b.count, "| SharedSpark:", (rel.b.relations ?? []).filter((x) => x.group === "SharedSpark possibility").length)
const visitor = await j("/api/chronicle/episodes/257/relations")
console.log("visitor:", visitor.s, "relations", (visitor.b.relations ?? []).length)
const p = JSON.parse(fs.readFileSync(payloadFile, "utf8"))
const dry = await j("/api/screenwalks/registrations", { method: "POST", headers: H, body: JSON.stringify({ ...p, note: "check only, nothing written: the prepared amendment of 2611260648", dry_run: true }) })
console.log("Iggy's prepared amendment, checked:", dry.s, dry.b.mode, "parts", JSON.stringify(dry.b.parts), "revision", dry.b.revision_from, "->", dry.b.revision, "| written", dry.b.written)
console.log("changes:", JSON.stringify((dry.b.changes ?? []).map((c) => ({ part: c.part, removed: c.removed, changed: c.changed }))))
const rec = await j("/api/screenwalks/registrations/2611260648", { headers: H })
console.log("2611260648 still at revision", rec.b.registration?.revision)
const title = await j("/api/screenwalks/registrations", { method: "POST", headers: H, body: JSON.stringify({ screenwalk: "2611261930-door-test", episode: "miadi-chronicle://257", test: true, video: { url: "https://example.invalid/v" }, proposal: { title: "x".repeat(112) }, dry_run: true }) })
console.log("112-character title:", title.s, JSON.stringify(title.b.problems))
