/**
 * Inquiries by id: a connector record opens by its uuid, a shelf folder by the uuid its name ends
 * with or by its name, each joined to what answers it, and nothing a reader may not read is listed
 * or opens.
 *
 * Run:
 *   node --experimental-strip-types --test lib/inquiries.test.ts
 *
 * Ref: jgwill/Miadi#876
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { folderId, inquiryKey, listInquiries, openInquiry } from "./inquiries.ts"

const ME = { id: "node:human:1:me", name: "Guillaume" }
const IRIS = { id: "node:human:2:iris", name: "Iris" }
const actor = (p: { id: string; name: string }) => ({ person_id: p.id, name: p.name, client_id: "c", client_name: "ChatGPT" })
const rec = (over: Record<string, unknown>) => ({ refs: [], evidence_refs: [], body: {}, created_at: "2026-11-14T22:24:17Z", actor: actor(ME), ...over }) as any

const Q = "456c8dfe-4aa6-47af-a86f-520ce187c9a9"
const FOLDER = "mission-usage-report-261114-0e57d336-261b-4c26-9d3a-09e740937a3d"

const LEDGER = [
  rec({ id: `inquiry:${Q}`, kind: "inquiry", state: "pending", circle: "evaluation", intention: "Judge mission resource use", role: "evaluation inquiry coordinator", body: { question: "What minimum usage receipts are needed?" }, refs: ["jgwill/Miadi#1019", "miadi-chronicle://564"] }),
  rec({ id: "handoff:h", kind: "handoff", state: "pending", refs: [`inquiry:${Q}`], body: { desired_contribution: "Audit token_counter" }, created_at: "2026-11-14T22:30:00Z" }),
  rec({ id: "research_artifact:a", kind: "research_artifact", state: "completed", refs: [`inquiry:${Q}`], body: { title: "Usage report", artefact: FOLDER }, created_at: "2026-11-14T23:00:00Z" }),
  rec({ id: "inquiry:shared", kind: "inquiry", state: "pending", body: { question: "Shared with Iris" }, created_at: "2026-11-13T10:00:00Z" }),
  rec({ id: "link:s", kind: "link", body: { from: "inquiry:shared", to: IRIS.id, relation: "shared_with" } }),
  rec({ id: "inquiry:hers", kind: "inquiry", state: "completed", actor: actor(IRIS), body: { question: "Iris's own" }, created_at: "2026-11-12T10:00:00Z" }),
]

const ROOT = mkdtempSync(join(tmpdir(), "inquiries-shelf-"))
mkdirSync(join(ROOT, FOLDER))
writeFileSync(join(ROOT, FOLDER, "report.md"), "# Mission usage\n\nWhat the sessions spent, from their receipts.\n\n## Receipts\n")
mkdirSync(join(ROOT, "untitled-notes"))
writeFileSync(join(ROOT, "untitled-notes", "notes.md"), "# Notes\n\nPrivate notes.\n")

const SHELF = [
  { name: FOLDER, weave: { weave: 1, artefact: FOLDER, episodes: [{ path: "x", number: 564 }], owner: { person_id: ME.id, name: ME.name }, visibility: "private" } },
  { name: "untitled-notes", weave: { weave: 1, artefact: "untitled-notes", episodes: [], owner: { person_id: ME.id, name: ME.name }, visibility: "private" } },
] as any

const options = { ledger: LEDGER, shelf: SHELF, shelfRoot: ROOT }
const guillaume = { id: ME.id, api_tier: "write" }
const irisAsParticipant = { id: IRIS.id, api_tier: null }

test("what a person pastes names the inquiry it means", () => {
  assert.deepEqual(inquiryKey(Q), { uuid: Q })
  assert.deepEqual(inquiryKey(`inquiry:${Q.toUpperCase()}`), { uuid: Q })
  assert.deepEqual(inquiryKey(`  https://miadi.sanctuaireagentique.com/inquiries/inquiry%3A${Q}  `), { uuid: Q })
  assert.deepEqual(inquiryKey(`/inquiry/${Q}`), { uuid: Q }, "the singular address Iris tried")
  assert.deepEqual(inquiryKey(`inquiry-artefact:${FOLDER}`), { folder: FOLDER })
  assert.deepEqual(inquiryKey("untitled-notes"), { folder: "untitled-notes" })
  assert.equal(inquiryKey("../etc"), null)
  assert.equal(inquiryKey(""), null)
  assert.equal(folderId(FOLDER), "0e57d336-261b-4c26-9d3a-09e740937a3d")
  assert.equal(folderId("untitled-notes"), "untitled-notes")
})

test("an inquiry record opens by its uuid, with the folder that answers it and the records that cite it", async () => {
  const d = await openInquiry(Q, guillaume, options)
  assert.ok(d)
  assert.equal(d.entry.ref, `inquiry:${Q}`)
  assert.equal(d.entry.text, "What minimum usage receipts are needed?")
  assert.equal(d.entry.access, "author")
  assert.deepEqual(d.related.map((r) => r.ref), [`inquiry-artefact:${FOLDER}`])
  assert.deepEqual(d.cited_by.map((r) => r.ref), ["research_artifact:a", "handoff:h"])
  assert.deepEqual(d.fields.map((f) => f.label), ["intention", "role"])
})

test("a folder opens by the uuid its name ends with, and by its name, and names the inquiry it answers", async () => {
  const byUuid = await openInquiry("0e57d336-261b-4c26-9d3a-09e740937a3d", guillaume, options)
  const byName = await openInquiry(FOLDER, guillaume, options)
  assert.equal(byUuid?.entry.ref, `inquiry-artefact:${FOLDER}`)
  assert.equal(byName?.entry.ref, byUuid?.entry.ref)
  assert.deepEqual(byUuid?.related.map((r) => r.ref), [`inquiry:${Q}`])
  assert.deepEqual(byUuid?.entry.episodes, [564])
  assert.equal(byUuid?.folder?.main, "report.md")
})

test("the list holds both stores, newest first, and the read tier reads every record", async () => {
  const iris = { id: IRIS.id, api_tier: "write" }
  const { inquiries } = await listInquiries(iris, options)
  assert.deepEqual(inquiries.map((i) => i.ref).sort(), [`inquiry-artefact:${FOLDER}`, "inquiry-artefact:untitled-notes", `inquiry:${Q}`, "inquiry:hers", "inquiry:shared"])
  assert.ok(inquiries.some((i) => i.ref === `inquiry:${Q}` && i.access === "read_tier"))
  const opened = await openInquiry(`inquiry:${Q}`, iris, options)
  assert.equal(opened?.entry.access, "read_tier")
  const at = inquiries.map((i) => i.at)
  assert.deepEqual(at, [...at].sort((a, b) => b.localeCompare(a)))
})

test("a reader without a tier sees their own and what was shared with them, and nothing else opens", async () => {
  const { inquiries } = await listInquiries(irisAsParticipant, options)
  assert.deepEqual(inquiries.map((i) => i.ref).sort(), ["inquiry:hers", "inquiry:shared"])
  assert.equal(inquiries.find((i) => i.ref === "inquiry:shared")?.access, "shared")
  assert.equal(await openInquiry(Q, irisAsParticipant, options), null, "an inquiry they may not read does not open")
  assert.equal(await openInquiry(FOLDER, irisAsParticipant, options), null)
  assert.equal(await openInquiry("00000000-0000-4000-8000-000000000000", guillaume, options), null, "an unknown id is not found")
})
