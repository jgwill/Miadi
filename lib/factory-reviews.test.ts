/**
 * The review pages' rules, and the one promise their managing rests on: asking from a review's page records the same
 * request a ChatGPT conversation would, with that person's name, through the connector and never around it.
 *
 * Run (after `pnpm --filter @miadi/connector build`):
 *   node --experimental-strip-types --test lib/factory-reviews.test.ts
 *
 * Ref: jgwill/Miadi#961
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { Server } from "node:http"
import { createConnectorApp, current } from "@miadi/connector"
import { callConnectorTool } from "./connector-tool.ts"
import { episodeNamed, planAsk } from "./factory-review-asks.ts"
import { reviewCapabilities } from "./factory-review-capabilities.ts"
import { filterReviews, filtersFrom, NO_FILTERS, type ReviewRow } from "./factory-reviews-view.ts"
import { diffLines } from "./line-diff.ts"

const REVIEW = "e98004f1-1172-463b-be44-702538bf9aaa"
const reviewed = { id: REVIEW, video_url: "https://youtu.be/orShVbNLMMQ", latest_version: 2 }

test("what changed between two versions: the lines added and removed, with a little around them", () => {
  const before = ["# Title", "", "kept one", "kept two", "kept three", "old line", "kept four", "kept five", "kept six", "end"].join("\n")
  const after = before.replace("old line", "new line\nand another")
  const diff = diffLines(before, after, 1)
  assert.deepEqual([diff.added, diff.removed, diff.hunks.length], [2, 1, 1])
  assert.deepEqual(diff.hunks[0].map((l) => l.op + l.text), [" kept three", "-old line", "+new line", "+and another", " kept four"])
  assert.deepEqual(diffLines("same\ntext", "same\ntext"), { added: 0, removed: 0, hunks: [] })
  assert.equal(diffLines("", "one\ntwo").added, 2)
})

test("two changes far apart are two runs", () => {
  const lines = Array.from({ length: 40 }, (_, i) => `line ${i}`)
  const changed = lines.map((l, i) => (i === 3 || i === 30 ? `${l} changed` : l))
  assert.equal(diffLines(lines.join("\n"), changed.join("\n")).hunks.length, 2)
})

test("the list narrows by kind, transcript, Deep Diver and a waiting decision", () => {
  const row = (over: Partial<ReviewRow>): ReviewRow => ({ id: "1", title: "t", video_id: null, video_url: null, channel: null, latest_version: 1, created_at: "", updated_at: "", kind: null, transcript: "stored", diver_version: null, holders: [], waiting: [], ...over })
  const rows = [row({ id: "a", kind: "ui-screenwalk" }), row({ id: "b", transcript: "absent", diver_version: 2 }), row({ id: "c", waiting: [{ ref: "r", kind: "deep_diver_request", by: "Iris" }] })]
  const ids = (f: Partial<typeof NO_FILTERS>) => filterReviews(rows, { ...NO_FILTERS, ...f }).map((r) => r.id)
  assert.deepEqual(ids({}), ["a", "b", "c"])
  assert.deepEqual(ids({ kind: "ui-screenwalk" }), ["a"])
  assert.deepEqual(ids({ kind: "none" }), ["b", "c"])
  assert.deepEqual(ids({ transcript: "absent" }), ["b"])
  assert.deepEqual(ids({ diver: "ready" }), ["b"])
  assert.deepEqual(ids({ diver: "not_ready" }), ["a", "c"])
  assert.deepEqual(ids({ waits: true }), ["c"])
  assert.deepEqual(filtersFrom(new URLSearchParams("kind=deep-diver&transcript=held&diver=ready&waits=1")), { kind: "deep-diver", transcript: "held", diver: "ready", waits: true })
  assert.deepEqual(filtersFrom(new URLSearchParams("transcript=nonsense&diver=maybe")), NO_FILTERS)
})

test("an episode is named by its number, its address or its folder", () => {
  for (const written of ["564", "0564", "miadi-chronicle://564", "miadi-chronicle:564"]) assert.equal(episodeNamed(written), "564", written)
  assert.equal(episodeNamed("2026-11-12-episode-564-approving"), "2026-11-12-episode-564-approving")
  assert.equal(episodeNamed("the new one"), undefined)
})

test("each ask is one connector tool, and what cannot be asked is refused before any call", () => {
  const tool = (input: Record<string, unknown>) => {
    const plan = planAsk(reviewed, input)
    return plan.ok ? [plan.tool, plan.args] : plan.message
  }
  assert.deepEqual(tool({ action: "new_version" }), ["request_review_operation", { operation: "new_version", review_id: REVIEW, idempotency_key: `factory-reviews:${REVIEW}:new_version` }])
  assert.deepEqual(tool({ action: "transcript", intention: " to read it " }), ["ensure_review_transcript", { review: REVIEW, intention: "to read it" }])
  assert.deepEqual(tool({ action: "deep_diver", version: 2 }), ["request_deep_diver", { review_id: REVIEW, version: 2 }])
  assert.deepEqual(tool({ action: "link_episode", version: 1, episode: "miadi-chronicle://564", relation: "screenwalk review" }), ["link_review_to_episode", { review_id: REVIEW, version: 1, episode: "564", relation: "screenwalk review", idempotency_key: `${REVIEW}:v1:564:screenwalk review` }])
  const imported = planAsk(reviewed, { action: "import_markdown", markdown: "# By hand" })
  assert.ok(imported.ok && imported.args.video === reviewed.video_url && /:import:[0-9a-f]{20}$/.test(String(imported.args.idempotency_key)))
  assert.equal(planAsk(reviewed, { action: "delete" }).ok, false, "deleting is not offered")
  assert.equal(planAsk(reviewed, { action: "import_markdown", markdown: "  " }).ok, false)
  assert.equal(planAsk(reviewed, { action: "deep_diver", version: 3 }).ok, false)
  assert.equal(planAsk(reviewed, { action: "deep_diver", version: 2, episode: "soon" }).ok, false)
  assert.equal(planAsk(reviewed, { action: "link_episode", version: 2 }).ok, false)
})

const SID = "f463c983-becb-416b-b8ee-4c57880492c5"
const record = (over: Record<string, unknown>) => ({ id: "observation:1", kind: "observation", created_at: "2026-11-12T16:00:00.000Z", actor: { person_id: "p", name: "Iris", client_id: "c" }, refs: [] as string[], evidence_refs: [] as string[], body: {}, ...over }) as never
const CONNECTOR = "miadi-capability://jgwill/Miadi/package/@miadi/connector"

test("the capabilities card holds what decisions name and, for the write tier, what the sources' sessions name", () => {
  const named = [
    record({ id: "work_proposal:w", kind: "work_proposal", body: { capabilities: [{ address: CONNECTOR, relation: "revises" }] } }),
    record({ id: "source_intent:s", kind: "source_intent", refs: [`session:${SID}`] }),
    record({ id: "source_intent:t", kind: "source_intent", refs: ["https://youtu.be/x"] }),
  ]
  const options = { held: () => true, sessionRecord: () => ({ capabilities: [{ capability: CONNECTOR, relation: "uses" }, { capability: "not an address" }] }) }
  const writer = reviewCapabilities(named, { api_tier: "write" }, options)
  assert.equal(writer.items.length, 1)
  assert.deepEqual(writer.items[0].named_by, [{ ref: "work_proposal:w", how: "revises" }, { ref: `session:${SID}`, how: "uses" }])
  assert.deepEqual([writer.source_intents, writer.source_intents_with_session], [2, 1])
  assert.deepEqual(writer.sessions, [{ session: SID, recorded: true, capabilities: 1 }])
  const reader = reviewCapabilities(named, { api_tier: "read" }, { held: () => true, sessionRecord: () => assert.fail("session records are for the write tier") })
  assert.deepEqual(reader.items[0].named_by, [{ ref: "work_proposal:w", how: "revises" }])
})

test("with no source naming a session the card holds nothing from sessions", () => {
  const empty = reviewCapabilities([record({ id: "source_intent:t", kind: "source_intent" })], { api_tier: "write" })
  assert.deepEqual([empty.items.length, empty.source_intents, empty.source_intents_with_session, empty.sessions.length], [0, 1, 0, 0])
})

// ── asking, against a real connector ─────────────────────────────────────

const IRIS = "person-token-iris-0123456789abcdefgh"
const GUEST = "person-token-guest-0123456789abcdefg"
const PEOPLE: Record<string, { id: string; name: string; role: string; api_tier: string | null; permissions: string[] }> = {
  [IRIS]: { id: "node:human:iris", name: "Iris", role: "participant", api_tier: "read", permissions: [] },
  [GUEST]: { id: "node:human:guest", name: "A guest", role: "participant", api_tier: null, permissions: [] },
}
let state: string
let server: Server
let url: string

before(async () => {
  state = mkdtempSync(join(tmpdir(), "miadi-factory-reviews-"))
  const config = { publicUrl: "http://127.0.0.1:1", host: "127.0.0.1", port: 0, miadiUrl: "http://miadi.test", miadiPublicUrl: "https://miadi.example", reviewUrl: "http://reviews.test", reviewToken: "review-token", stateDir: state, inquiryRoot: state, inquiryRepo: "owner/shelf" }
  const { app } = createConnectorApp(config, {
    identify: (async (token: string) => (PEOPLE[token] ? { ...PEOPLE[token], token } : null)) as never,
    draftReviewEnv: {} as NodeJS.ProcessEnv,
    log: () => {},
    fetchImpl: (async (input: string | URL) => {
      const path = new URL(String(input)).pathname
      const body = path === `/review/${REVIEW}/json` ? { id: REVIEW, video_id: "orShVbNLMMQ", latest_version: 2, version: { version: 2 }, versions: [{ version: 2 }] } : { error: "not_found" }
      return new Response(JSON.stringify(body), { status: "id" in body ? 200 : 404 })
    }) as typeof fetch,
  })
  server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s))
  })
  url = `http://127.0.0.1:${(server.address() as { port: number }).port}`
})

after(async () => {
  await new Promise((r) => server.close(r))
  rmSync(state, { recursive: true, force: true })
})

const ledger = () => current(readFileSync(join(state, "ledger.jsonl"), "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)))

test("asking records the connector's own request, in the person's name, waiting for a decision", async () => {
  for (const input of [{ action: "new_version" }, { action: "import_markdown", markdown: "# By hand" }, { action: "deep_diver", version: 2 }, { action: "link_episode", version: 2, episode: "564" }]) {
    const plan = planAsk(reviewed, input)
    assert.ok(plan.ok)
    const answer = await callConnectorTool(IRIS, plan.tool, plan.args, { url })
    assert.ok(answer.ok, `${input.action}: ${answer.ok ? "" : answer.message}`)
    assert.equal(answer.data.approval_state, "awaiting_approval", input.action)
  }
  const records = ledger()
  assert.deepEqual(records.map((r) => r.kind), ["review_operation_request", "review_operation_request", "deep_diver_request", "review_episode_link_request"])
  assert.ok(records.every((r) => r.actor.name === "Iris" && r.actor.person_id === "node:human:iris" && r.refs.includes(`miadi-review:${REVIEW}`)))
})

test("asking the same thing twice returns the first request", async () => {
  const before = ledger().length
  const plan = planAsk(reviewed, { action: "new_version" })
  assert.ok(plan.ok)
  await callConnectorTool(IRIS, plan.tool, plan.args, { url })
  assert.equal(ledger().length, before)
})

test("another episode or another relation is a new request, never the waiting one handed back", async () => {
  const ask = async (input: Record<string, unknown>) => {
    const plan = planAsk(reviewed, input)
    assert.ok(plan.ok)
    const answer = await callConnectorTool(IRIS, plan.tool, plan.args, { url })
    assert.ok(answer.ok)
    return answer.data.id as string
  }
  const plain = await ask({ action: "deep_diver", version: 1 })
  const named = await ask({ action: "deep_diver", version: 1, episode: "564" })
  const other = await ask({ action: "deep_diver", version: 1, episode: "568" })
  assert.equal(new Set([plain, named, other]).size, 3)
  assert.equal(await ask({ action: "deep_diver", version: 1, episode: "564", intention: "again, with other words" }), named, "the same request comes back")
  const linked = await ask({ action: "link_episode", version: 1, episode: "564" })
  assert.notEqual(await ask({ action: "link_episode", version: 1, episode: "564", relation: "screenwalk review" }), linked)
})

test("the connector's refusals reach the page as what they are", async () => {
  const plan = planAsk(reviewed, { action: "new_version" })
  assert.ok(plan.ok)
  const guest = await callConnectorTool(GUEST, plan.tool, plan.args, { url })
  assert.deepEqual([guest.ok, !guest.ok && guest.status], [false, 403])
  const stranger = await callConnectorTool("not-a-token-anyone-holds-0123456789", plan.tool, plan.args, { url })
  assert.deepEqual([stranger.ok, !stranger.ok && stranger.status], [false, 401])
  const down = await callConnectorTool(IRIS, plan.tool, plan.args, { url: "http://127.0.0.1:1" })
  assert.deepEqual([down.ok, !down.ok && down.status], [false, 502])
  const invalid = await callConnectorTool(IRIS, "request_deep_diver", { review_id: REVIEW, version: 0 }, { url })
  assert.deepEqual([invalid.ok, !invalid.ok && invalid.status], [false, 400])
})
