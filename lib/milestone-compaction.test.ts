/**
 * A milestone holds a compaction checkpoint: the rules of
 * jgwill/mia-code rispecs/miaco/epistemological-compaction/04, S5.
 *
 * Run:
 *   node --experimental-transform-types --test lib/milestone-compaction.test.ts
 *
 * Ref: jgwill/Miadi#239
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import {
  applyCheckpoint,
  beatForTurn,
  checkHandoff,
  checkTurns,
  continuationFor,
  countTurns,
  isPdeOpeningCeremony,
  postUnpostedTurns,
  proposeFromLeaves,
  readTurns,
  recordTurns,
  turnsKey,
  type TurnStore,
} from "./milestone-compaction.ts"
import type { CircleTurn, CompactionHandoff, MilestoneChain } from "./pde-types.ts"

const NOW = "2026-10-16T15:00:00.000Z"
const ROOT = "a9a728ee-0000-4000-8000-000000000001"

function chain(): MilestoneChain {
  return {
    milestoneNumber: 9,
    repository: "jgwill/Miadi",
    status: "active",
    rootPdeId: ROOT,
    chartName: "milestone-9-jgwill-Miadi",
    childCount: 0,
    createdAt: NOW,
    updatedAt: NOW,
  }
}

function turn(id: string, ts: string, over: Partial<CircleTurn> = {}): CircleTurn {
  return {
    schema: "miaco.circle-turn/1",
    id,
    exchange: "e1",
    step: "MQ4",
    role: "question",
    ts,
    speaker: { id: "node:agent:mia", kind: "agent", name: "Mia" },
    said: `Has ${id} been answered?`,
    story: "retold",
    spoken_in: "terminal",
    relayed_from: null,
    ...over,
  }
}

function handoff(id: string, version: number, supersedes: string | null, over: Partial<CompactionHandoff> = {}): CompactionHandoff {
  return {
    schema: "miaco.compaction-handoff/1",
    checkpoint: {
      id,
      address: `miadi-chronicle://558/compaction/${id.split("/")[1]}`,
      version,
      supersedes,
      verdict: { status: "pass", kept: 9, n: 10 },
      abstract: `Abstract of ${id}.`,
    },
    leaves: [
      { ref: "open[0]", what: "an episode for the review", owner: "Guillaume", memory: { status: "open" }, becomes: "issue" },
      {
        ref: "open[1]",
        what: "the story field enters the schema",
        owner: "Guillaume",
        memory: { status: "inferred", sources: [{ wheel_id: "beat-7", wheel_kind: "beat" }] },
        becomes: "confirm",
      },
      {
        ref: "open[2]",
        what: "a token for Ava",
        memory: { status: "answered", sources: [{ wheel_id: "beat-9", wheel_kind: "beat" }] },
        becomes: "settled",
      },
    ],
    turns: [],
    ...over,
  }
}

function memoryStore(): TurnStore & { data: Map<string, Map<string, string>> } {
  const data = new Map<string, Map<string, string>>()
  const hash = (k: string) => data.get(k) ?? data.set(k, new Map()).get(k)!
  return {
    data,
    async hgetall(key) {
      const h = data.get(key)
      return h ? Object.fromEntries(h) : null
    },
    async hsetnx(key, field, value) {
      const h = hash(key)
      if (h.has(field)) return 0
      h.set(field, value)
      return 1
    },
    async hset(key, values) {
      const h = hash(key)
      for (const [f, v] of Object.entries(values)) h.set(f, v)
      return Object.keys(values).length
    },
  }
}

test("checkHandoff takes the S4 payload and refuses another schema", () => {
  assert.equal(checkHandoff(handoff("558/checkpoint-261016-01", 1, null)).ok, true)
  const wrong = checkHandoff({ ...handoff("558/checkpoint-261016-01", 1, null), schema: "other" })
  assert.equal(wrong.ok, false)
  const twice = handoff("558/checkpoint-261016-01", 1, null)
  twice.leaves.push({ ...twice.leaves[0] })
  assert.equal(checkHandoff(twice).ok, false)
})

test("checkTurns refuses a turn without a speaker kind", () => {
  const bad = { ...turn("t1", NOW), speaker: { id: "node:x" } }
  const r = checkTurns([bad])
  assert.equal(r.ok, false)
  if (!r.ok) assert.match(r.message, /speaker/)
})

test("attach-checkpoint stores the abstract as the description, with the settled leaves and their sources", () => {
  const r = applyCheckpoint(chain(), handoff("558/checkpoint-261016-01", 1, null), NOW)
  assert.equal(r.kind, "attached")
  if (r.kind !== "attached") return
  assert.equal(r.chain.checkpoints!.length, 1)
  assert.match(r.chain.description!, /^Abstract of 558\/checkpoint-261016-01\./)
  assert.match(r.chain.description!, /Settled by memory:\n- a token for Ava \(open\[2\]; beat-9\)/)
  assert.equal(r.chain.leaves!["open[2]"].status, "settled")
  assert.equal(r.chain.ceremonyId, undefined, "checkpoint.circle never names where turns land")
})

test("attach-checkpoint is idempotent on checkpoint.id and refuses a fork", () => {
  const first = applyCheckpoint(chain(), handoff("558/checkpoint-261016-01", 1, null), NOW)
  assert.equal(first.kind, "attached")
  if (first.kind !== "attached") return
  const again = applyCheckpoint(first.chain, handoff("558/checkpoint-261016-01", 1, null), NOW)
  assert.equal(again.kind, "already-attached")
  const fork = applyCheckpoint(first.chain, handoff("558/checkpoint-261016-02", 2, "558/checkpoint-261015-09"), NOW)
  assert.equal(fork.kind, "conflict")
  if (fork.kind === "conflict") assert.equal(fork.latest, "558/checkpoint-261016-01")
  const orphan = applyCheckpoint(first.chain, handoff("558/checkpoint-261016-02", 2, null), NOW)
  assert.equal(orphan.kind, "conflict")
})

test("proposals: an issue per open leaf, Confirm: for an inferred one, none for a settled one; each body ends with Checkpoint and Ref", () => {
  const r = applyCheckpoint(chain(), handoff("558/checkpoint-261016-01", 1, null), NOW)
  if (r.kind !== "attached") throw new Error(r.kind)
  const p = proposeFromLeaves(r.chain)
  assert.deepEqual(p.issues.map((i) => i.ref).sort(), ["open[0]", "open[1]"])
  const confirm = p.issues.find((i) => i.ref === "open[1]")!
  assert.equal(confirm.title, "Confirm: the story field enters the schema")
  assert.match(confirm.body, /Memory: inferred \(beat-7\)/)
  for (const i of p.issues) assert.match(i.body, /\nCheckpoint: 558\/checkpoint-261016-01\nRef: open\[\d\]$/)
  assert.deepEqual(p.settled, [{ ref: "open[2]", what: "a token for Ava", sources: ["beat-9"] }])
  assert.equal(p.comments.length, 0)
})

test("recompaction: a kept leaf keeps its issue, a dropped or settled one gets a comment, a new one is proposed", () => {
  const v1 = applyCheckpoint(chain(), handoff("558/checkpoint-261016-01", 1, null), NOW)
  if (v1.kind !== "attached") throw new Error(v1.kind)
  const joined = structuredClone(v1.chain)
  joined.leaves!["open[0]"].issueNumber = 801
  joined.leaves!["open[1]"].issueNumber = 802

  const next = handoff("558/checkpoint-261016-02", 2, "558/checkpoint-261016-01", {
    leaves: [
      { ref: "open[0]", what: "an episode for the review", owner: "Guillaume", memory: { status: "open" }, becomes: "issue" },
      { ref: "open[3]", what: "a checksum with new questions", memory: { status: "unasked" }, becomes: "issue" },
    ],
  })
  next.checkpoint.delta = { removed: [{ id: "open[1]", why: "Guillaume confirmed it in the circle" }] }
  const v2 = applyCheckpoint(joined, next, NOW)
  if (v2.kind !== "attached") throw new Error(v2.kind)

  assert.equal(v2.chain.leaves!["open[0]"].issueNumber, 801)
  assert.equal(v2.chain.leaves!["open[0]"].checkpointId, "558/checkpoint-261016-02")
  assert.equal(v2.chain.leaves!["open[1]"].status, "removed")
  assert.equal(v2.chain.leaves!["open[1]"].why, "Guillaume confirmed it in the circle")

  const p = proposeFromLeaves(v2.chain)
  assert.deepEqual(p.issues.map((i) => i.ref), ["open[3]"])
  assert.equal(p.comments.length, 1)
  assert.equal(p.comments[0].issueNumber, 802)
  assert.match(p.comments[0].body, /Checkpoint 558\/checkpoint-261016-02 removes open\[1\]: Guillaume confirmed it in the circle/)

  // A leaf that memory settles later keeps its issue number and is proposed a comment.
  const v3h = handoff("558/checkpoint-261016-03", 3, "558/checkpoint-261016-02", {
    leaves: [
      {
        ref: "open[0]",
        what: "an episode for the review",
        memory: { status: "answered", sources: [{ wheel_id: "beat-12", wheel_kind: "beat" }] },
        becomes: "settled",
      },
    ],
  })
  const v3 = applyCheckpoint(v2.chain, v3h, NOW)
  if (v3.kind !== "attached") throw new Error(v3.kind)
  const p3 = proposeFromLeaves(v3.chain)
  const c = p3.comments.find((x) => x.ref === "open[0]")!
  assert.equal(c.issueNumber, 801)
  assert.match(c.body, /settles open\[0\]: memory settled it \(beat-12\)/)
})

test("continuation resumes from a checkpoint that passed, else reopens the engine session", () => {
  const r = applyCheckpoint(chain(), handoff("558/checkpoint-261016-01", 1, null), NOW)
  if (r.kind !== "attached") throw new Error(r.kind)
  assert.equal(continuationFor(r.chain, "jgwill/Miadi", 9).command, "miaco resume --checkpoint miadi-chronicle://558/compaction/checkpoint-261016-01")
  r.chain.checkpoints![0].verdict = { status: "repair" }
  const c = continuationFor(r.chain, "jgwill/Miadi", 9)
  assert.equal(c.command, `miaco continue --pde ${ROOT} --workdir <workdir>`)
  assert.match(c.note, /verdict repair, not pass/)
  assert.match(continuationFor({ ...chain(), rootPdeId: "milestone-root-jgwill-Miadi-9" }, "jgwill/Miadi", 9).command, /^miaco decompose run/)
})

test("the PDE's own opening ceremony is recognised (W11)", () => {
  assert.equal(isPdeOpeningCeremony({ type: "opening", subject_id: `pde:${ROOT}` }, ROOT), true)
  assert.equal(isPdeOpeningCeremony({ type: "talking_circle", subject_id: `pde:${ROOT}` }, ROOT), false)
  assert.equal(isPdeOpeningCeremony({ type: "opening", subject_id: "pde:other" }, ROOT), false)
})

test("a posted turn is a beat from miaco:compaction; a relayed turn honours the person and says so", () => {
  const plain = beatForTurn(turn("t1", NOW), "cer-1", "east")
  assert.deepEqual(plain.origin, { producer: "miaco:compaction", source_ref: "t1", method: "MQ4 in terminal" })
  assert.deepEqual(plain.ceremonies, ["cer-1"])
  assert.equal(plain.speaker, "node:agent:mia")
  const relayed = beatForTurn(turn("t2", NOW, { relayed_from: "node:person:guillaume", story: "verbatim" }), "cer-1", "east")
  assert.equal(relayed.origin.method, "relayed from node:person:guillaume")
  assert.deepEqual(relayed.relations_honored, ["node:agent:mia", "node:person:guillaume"])
  assert.equal(relayed.speaker, "node:agent:mia", "a relayed turn stays the seat's turn")
})

test("turns are recorded once by id and counted unposted; a turn spoken in the circle is already posted", async () => {
  const store = memoryStore()
  const key = turnsKey("jgwill/Miadi", 9)
  const turns = [
    turn("t1", "2026-10-16T14:00:00.000Z"),
    turn("t2", "2026-10-16T14:01:00.000Z", {
      role: "answer",
      speaker: { id: "node:person:guillaume", kind: "person" },
      spoken_in: "circle",
      story: "verbatim",
      sources: [{ wheel_id: "beat-42", wheel_kind: "beat" }],
    }),
  ]
  assert.deepEqual(await recordTurns(store, key, turns), { recorded: 2, duplicates: 0 })
  assert.deepEqual(await recordTurns(store, key, turns), { recorded: 0, duplicates: 2 })
  const stored = await readTurns(store, key)
  assert.equal(stored.find((t) => t.turn.id === "t2")!.beatId, "beat-42")
  assert.deepEqual(countTurns(stored), { posted: 1, unposted: 1 })
})

test("posting goes in ts order; a refused turn stays unposted with its reason; an error stops the run", async () => {
  const store = memoryStore()
  const key = turnsKey("jgwill/Miadi", 9)
  await recordTurns(store, key, [
    turn("late", "2026-10-16T14:03:00.000Z"),
    turn("early", "2026-10-16T14:00:00.000Z"),
    turn("wheel", "2026-10-16T14:01:00.000Z", { role: "answer", speaker: { id: "wheel", kind: "wheel" } }),
  ])
  const order: string[] = []
  const run = await postUnpostedTurns(
    store,
    key,
    async (t) => {
      order.push(t.id)
      if (t.speaker.kind === "wheel") return { refused: "wheel is not seated" }
      return { beatId: `beat-${t.id}` }
    },
    () => NOW
  )
  assert.deepEqual(order, ["early", "wheel", "late"])
  assert.deepEqual(run.posted, ["early", "late"])
  assert.deepEqual(run.refused, [{ id: "wheel", reason: "wheel is not seated" }])
  assert.deepEqual(run.counts, { posted: 2, unposted: 1 })

  // Posting again posts nothing twice.
  const seen: string[] = []
  await postUnpostedTurns(store, key, async (t) => (seen.push(t.id), { refused: "still not seated" }), () => NOW)
  assert.deepEqual(seen, ["wheel"])

  const store2 = memoryStore()
  await recordTurns(store2, key, [turn("a", "2026-10-16T14:00:00.000Z"), turn("b", "2026-10-16T14:01:00.000Z")])
  const stopped = await postUnpostedTurns(store2, key, async () => { throw new Error("wheel unreachable") }, () => NOW)
  assert.equal(stopped.stoppedBy, "Error: wheel unreachable")
  assert.deepEqual(stopped.counts, { posted: 0, unposted: 2 })
  assert.equal((await readTurns(store2, key)).find((t) => t.turn.id === "b")!.unposted, undefined, "the run stopped before b")
})

test("a malformed source does not hide the beat of a turn spoken in the circle", async () => {
  const store = memoryStore()
  const key = turnsKey("jgwill/Miadi", 9)
  const spoken = turn("c1", NOW, {
    spoken_in: "circle",
    sources: [null as never, { wheel_id: "beat-5", wheel_kind: "beat" }],
  })
  await recordTurns(store, key, [spoken])
  assert.equal((await readTurns(store, key))[0].beatId, "beat-5")
})
