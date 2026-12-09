/**
 * My Research's read model: a person sees only their own records and folders,
 * records that cite each other form one thread, each kind keeps its own state
 * words, and decisions list only requests awaiting approval.
 *
 * Run:
 *   node --experimental-strip-types --test lib/research.test.ts
 *
 * Ref: jgwill/Miadi#879
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { runBriefFile } from "@miadi/connector/records"
import { approvalEffect, readResearch, recordStatus, recordsSharedWith, circleEpisodesOf } from "./research.ts"

// The factory queue a request's words are read from: a fixture, never the host's own (/srv/miadi/factory).
const FACTORY = mkdtempSync(join(tmpdir(), "research-factory-"))
mkdirSync(join(FACTORY, "queue"), { recursive: true })
process.env.MIADI_FACTORY_DIR = FACTORY
const queued = (id: string) => (writeFileSync(join(FACTORY, "queue", runBriefFile({ id })), "brief\n"), id)

const ME = { id: "node:human:1:me", name: "Guillaume" }
const OTHER = { id: "node:human:2:other", name: "Someone else" }
const actor = (p: { id: string; name: string }) => ({ person_id: p.id, name: p.name, client_id: "c", client_name: "ChatGPT" })

const rec = (over: Record<string, unknown>) => ({ refs: [], evidence_refs: [], body: {}, created_at: "2026-10-27T10:00:00Z", actor: actor(ME), ...over }) as any

const LEDGER = [
  rec({ id: "inquiry:q", kind: "inquiry", state: "pending", circle: "stewardship", body: { question: "How can Quinless inform the factory?" }, refs: ["https://doi.org/10.3138/9781487530099"] }),
  rec({ id: "handoff:h", kind: "handoff", state: "pending", from_circle: "stewardship", to_circle: "engineering", refs: ["inquiry:q"], body: { desired_contribution: "Audit" }, created_at: "2026-10-27T10:05:00Z" }),
  rec({ id: "run_request:r", kind: "run_request", state: "pending", approval_state: "awaiting_approval", refs: ["handoff:h"], body: { task: "Build the bridge" }, created_at: "2026-10-27T10:06:00Z" }),
  rec({ id: "research_artifact:a", kind: "research_artifact", state: "completed", refs: ["inquiry-artefact:quinless-261027-x", "owner/shelf#9"], body: { title: "Quinless report", artefact: "quinless-261027-x", issue: "owner/shelf#9", issue_url: "https://github.com/owner/shelf/issues/9", visibility: "private" }, created_at: "2026-10-27T11:00:00Z" }),
  rec({ id: "work_proposal:o", kind: "work_proposal", approval_state: "awaiting_approval", actor: actor(OTHER), body: { title: "Someone else's proposal" } }),
  rec({ id: "inquiry:o", kind: "inquiry", state: "pending", actor: actor(OTHER), body: { question: "Not mine" } }),
]

const SHELF = [
  { name: "quinless-261027-x", weave: { weave: 1, artefact: "quinless-261027-x", episodes: [], owner: { person_id: ME.id, name: ME.name }, visibility: "private", issue: "owner/shelf#9", issue_url: "https://github.com/owner/shelf/issues/9", source: { kind: "deep_research_report", file: "report.md", sha256: "0", bytes: 1, saved_at: "2026-10-27T11:00:00Z", refs: ["inquiry:q"] } } },
  { name: "theirs-261027-y", weave: { weave: 1, artefact: "theirs-261027-y", episodes: [], owner: { person_id: OTHER.id }, visibility: "private" } },
  { name: "ep297-old", weave: { weave: 1, artefact: "ep297-old", episodes: [{ path: "x", number: 297 }] } },
] as any

test("a person sees only their own records and folders, joined into one thread", async () => {
  const r = await readResearch(ME, { mayApprove: false, ledger: LEDGER, shelf: SHELF })
  const refs = r.threads.flatMap((t) => t.items.map((i) => i.ref))
  assert.ok(!refs.includes("inquiry:o"))
  assert.ok(!refs.includes("work_proposal:o"))
  assert.ok(!refs.includes("inquiry-artefact:theirs-261027-y"))
  assert.equal(r.threads.length, 1, "the inquiry, its handoff, run, report and folder cite each other")
  assert.equal(r.threads[0].title, "Quinless report")
  assert.equal(r.threads[0].visibility, "private")
  assert.equal(r.threads[0].items.length, 5)
  assert.deepEqual(r.unowned, [], "folders with no owner are listed only for people who may approve")
  const folder = r.threads[0].items.find((i) => i.kind === "inquiry-artefact")!
  assert.equal(folder.artefact, "quinless-261027-x", "a shelf folder carries its name for the episode doors")
  assert.equal(folder.issue, "owner/shelf#9")
  assert.equal(folder.status, "On the shelf, episode not assigned")
})

test("decisions: every awaiting request for an approver, only one's own otherwise", async () => {
  const mine = await readResearch(ME, { mayApprove: false, ledger: LEDGER, shelf: SHELF })
  assert.deepEqual(mine.decisions.map((d) => d.ref), ["run_request:r"])
  assert.ok(mine.decisions[0].approval_url.endsWith("/approve/run_request%3Ar"))
  const approver = await readResearch(ME, { mayApprove: true, ledger: LEDGER, shelf: SHELF })
  assert.deepEqual(approver.decisions.map((d) => d.ref).sort(), ["run_request:r", "work_proposal:o"])
  assert.deepEqual(approver.unowned.map((u) => u.ref), ["inquiry-artefact:ep297-old"])
  const other = await readResearch(OTHER, { mayApprove: false, ledger: LEDGER, shelf: SHELF })
  assert.ok(!other.threads.some((t) => t.items.some((i) => i.ref === "inquiry:q")))
})

test("each kind keeps its own state words", () => {
  assert.equal(recordStatus(LEDGER[0]).status, "Research pending, no approval needed")
  assert.equal(recordStatus(LEDGER[1]).status, "Waiting for engineering to accept")
  // A request's words are the connector's projection, the same the decision card and the approval page show.
  assert.deepEqual(recordStatus(LEDGER[2]), { status: "Awaiting a decision", standing: "waiting" })
  assert.equal(recordStatus(LEDGER[3]).status, "Report saved on the shelf")
  assert.equal(recordStatus(rec({ id: queued("run_request:queued"), kind: "run_request", approval_state: "approved", state: "in_progress", completion_receipt: { decision: "approve", outcome: "queued" } })).status, "Approved, dispatching")
  assert.equal(recordStatus(rec({ id: "inquiry_episode_request:d", kind: "inquiry_episode_request", approval_state: "declined", completion_receipt: { decision: "decline" } })).standing, "stopped")
})

test("a decision says what approving does and carries the request as written", async () => {
  const r = await readResearch(ME, { mayApprove: true, ledger: LEDGER, shelf: SHELF })
  const run = r.decisions.find((d) => d.ref === "run_request:r")!
  assert.match(run.effect, /starts the task: a terminal session receives it/)
  assert.equal(run.summary, "Build the bridge", "the request's main text is its summary")
  assert.deepEqual(run.refs, ["handoff:h"])
  assert.match(approvalEffect(rec({ kind: "inquiry_episode_request", body: { artefact: "x", episode: "560", visibility: "private" } })), /copies the private folder into miadi-chronicle:\/\/560/)
  assert.match(approvalEffect(rec({ kind: "work_proposal", body: {} })), /starts the work/)
  const items = r.threads.flatMap((t) => t.items)
  assert.ok(!items.some((i) => i.links.some((l) => l.href.includes("/approve/"))), "no record links to the connector's approval page")
})

test("a request sent back or approved with changes keeps the approver's words", () => {
  const back = rec({ id: "work_proposal:back", kind: "work_proposal", approval_state: "revision_requested", state: "pending", completion_receipt: { decision: "request_revision", instructions: "Split it" } })
  assert.deepEqual(recordStatus(back), { status: "Sent back for revision", standing: "waiting" })
  const changed = rec({ id: queued("work_proposal:changed"), kind: "work_proposal", approval_state: "approved", state: "in_progress", completion_receipt: { decision: "approve_with_changes", outcome: "queued" } })
  assert.equal(recordStatus(changed).status, "Approved with changes, dispatching")
})

// ── shares (jgwill/Miadi#1005) ──────────────────────────────────────────

const CIRCLE = "circle:1793405508847:qnefki"
const JERRY = { id: "node:human:3:jerry", name: "Jerry (Gerico)" }
const BY = { person_id: ME.id, name: ME.name }
const sharedShelf = (shares: unknown[]) =>
  [{ name: "perplexity-261111-p", weave: { weave: 1, artefact: "perplexity-261111-p", episodes: [], owner: BY, visibility: "private", source: { kind: "deep_research_report", file: "report.md", sha256: "0", bytes: 1, saved_at: "2026-11-11T12:00:00Z" }, shares } }] as any

test("a report shared with a circle reaches each member, named by its circle, read on every reading", async () => {
  const shelf = sharedShelf([{ circle: CIRCLE, name: "Episode 567 Root Circle", by: BY, at: "2026-11-11T20:00:00Z" }])
  let asked = 0
  const member = await readResearch(JERRY, { mayApprove: false, ledger: [], shelf, circles: async () => (asked++, [CIRCLE]) })
  assert.equal(asked, 1)
  assert.equal(member.shared.length, 1)
  assert.deepEqual(member.shared[0].access, { as: "shared", routes: [{ via: "circle", circle: CIRCLE, circle_name: "Episode 567 Root Circle", by: BY, at: "2026-11-11T20:00:00Z" }] })
  assert.equal(member.shared[0].shares, undefined, "a reader is not shown whom else it is shared with")
  assert.equal(member.shelf.length, 0, "it is not on their own shelf")

  // Not seated, or removed: nothing reaches them.
  assert.equal((await readResearch(JERRY, { mayApprove: false, ledger: [], shelf, circles: async () => [] })).shared.length, 0)

  // The owner sees it on their shelf with the share, and it is not listed as shared with them.
  const owner = await readResearch(ME, { mayApprove: false, ledger: [], shelf, circles: async () => [CIRCLE] })
  assert.equal(owner.shared.length, 0)
  assert.deepEqual(owner.shelf[0].shares?.map((s) => s.circle), [CIRCLE])
  assert.equal(owner.shelf[0].access?.as, "owner")
})

test("a report shared with one person reaches them directly, without reading their circles, and a withdrawn share reaches no one", async () => {
  let asked = 0
  const circles = async () => (asked++, [CIRCLE])
  const direct = await readResearch(JERRY, { mayApprove: false, ledger: [], shelf: sharedShelf([{ person_id: JERRY.id, name: JERRY.name, by: BY, at: "2026-11-11T20:00:00Z" }]), circles })
  assert.deepEqual(direct.shared[0].access?.routes.map((r) => r.via), ["person"])
  assert.equal(asked, 0, "no circle share, so the wheel is not read")

  const withdrawn = sharedShelf([{ person_id: JERRY.id, by: BY, at: "2026-11-11T20:00:00Z", withdrawn: { by: BY, at: "2026-11-11T21:00:00Z" } }, { circle: CIRCLE, by: BY, at: "2026-11-11T20:00:00Z", withdrawn: { by: BY, at: "2026-11-11T21:00:00Z" } }])
  assert.equal((await readResearch(JERRY, { mayApprove: false, ledger: [], shelf: withdrawn, circles })).shared.length, 0)

  // Both routes at once: the direct share is named first.
  const both = await readResearch(JERRY, { mayApprove: false, ledger: [], shelf: sharedShelf([{ circle: CIRCLE, by: BY, at: "2026-11-11T20:00:00Z" }, { person_id: JERRY.id, by: BY, at: "2026-11-11T20:05:00Z" }]), circles })
  assert.deepEqual(both.shared[0].access?.routes.map((r) => r.via), ["person", "circle"])
})

test("when the reader's circles cannot be read, the reading says so", async () => {
  const r = await readResearch(JERRY, { mayApprove: false, ledger: [], shelf: sharedShelf([{ circle: CIRCLE, by: BY, at: "2026-11-11T20:00:00Z" }]), circles: async () => { throw new Error("wheel down") } })
  assert.equal(r.shared.length, 0)
  assert.ok(r.notes.some((n) => /circles could not be read/.test(n)))
})

test("a record someone shared with me, directly or through a circle I sit in, is listed; one withdrawn or shared by a non-author is not (jgwill/Miadi#1005)", async () => {
  const ava = { id: "node:human:3:ava", name: "Ava" }
  const link = (id: string, by: { id: string; name: string }, to: string, relation: string, at: string) =>
    rec({ id, kind: "link", actor: actor(by), created_at: at, body: { from: "inquiry:a", to, relation } })
  const ledger = [
    rec({ id: "inquiry:a", kind: "inquiry", actor: actor(ava), body: { question: "Which atelier choices does Jerry keep?" } }),
    rec({ id: "inquiry:b", kind: "inquiry", actor: actor(ava), body: { question: "Withdrawn from me" } }),
    link("link:1", ava, ME.id, "shared_with", "2026-11-13T10:00:00Z"),
    link("link:2", ava, "miadi-circle:circle:1:atelier", "shared_with", "2026-11-13T10:01:00Z"),
    link("link:3", OTHER, "miadi-circle:circle:1:atelier", "shared_with", "2026-11-13T10:02:00Z"),
    rec({ id: "link:4", kind: "link", actor: actor(ava), created_at: "2026-11-13T10:03:00Z", body: { from: "inquiry:b", to: ME.id, relation: "shared_with" } }),
    rec({ id: "link:5", kind: "link", actor: actor(ava), created_at: "2026-11-13T10:04:00Z", body: { from: "inquiry:b", to: ME.id, relation: "share_withdrawn" } }),
  ]
  const notes: string[] = []
  const listed = await recordsSharedWith(ME, ledger, async () => ["circle:1:atelier"], notes, async (id) => (id === "circle:1:atelier" ? "Atelier Jerry" : undefined))
  assert.deepEqual(listed.map((r) => r.ref), ["inquiry:a"])
  assert.deepEqual(listed[0].routes, [{ via: "person", by: "Ava" }, { via: "circle", circle: "circle:1:atelier", circle_name: "Atelier Jerry", by: "Ava" }])
  assert.equal(listed[0].by, "Ava")
  const down: string[] = []
  const without = await recordsSharedWith(ME, ledger, async () => { throw new Error("wheel down") }, down)
  assert.deepEqual(without[0].routes, [{ via: "person", by: "Ava" }], "a circle that cannot be read admits nobody")
  assert.match(down[0], /could not be read/)
  assert.deepEqual(await recordsSharedWith(ava, ledger, undefined, []), [], "an author's own record is not shared with them")
})

// jgwill/Miadi#1237: the Shared tab's filter knows the episode of each circle a report or a record reaches the reader through.
test("circleEpisodesOf: each circle read once, one opened for no episode or unreadable left out", async () => {
  const asked: string[] = []
  const out = await circleEpisodesOf(["circle:root", "circle:plain", "circle:root", "circle:down"], async (id) => {
    asked.push(id)
    if (id === "circle:down") throw new Error("wheel unavailable")
    return id === "circle:root" ? 590 : undefined
  })
  assert.deepEqual(asked, ["circle:root", "circle:plain", "circle:down"])
  assert.deepEqual(out, { "circle:root": 590 })
})

test("readResearch names the episode of each circle a shared report reaches the reader through", async () => {
  const shelf = sharedShelf([{ circle: CIRCLE, name: "Episode 567 Root Circle", by: BY, at: "2026-11-11T20:00:00Z" }])
  const read = await readResearch(JERRY, { mayApprove: false, ledger: [], shelf, circles: async () => [CIRCLE], circleEpisode: async (id) => (id === CIRCLE ? 567 : undefined) })
  assert.deepEqual(read.circle_episodes, { [CIRCLE]: 567 })
  const unread = await readResearch(JERRY, { mayApprove: false, ledger: [], shelf, circles: async () => [CIRCLE] })
  assert.equal(unread.circle_episodes, undefined, "no reader of circles' episodes: no map")
})
