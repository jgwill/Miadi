// The factory's doors for agents: read a prompt (R1), write and label one (R2), write a trace (R3), inside the caller's own scope (jgwill/Miadi#1336).
// Offline: the writer, the tracing service and the provider's count are stubs.

import test from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { LangfuseWriteError } from "@miadi/tracing-langfuse"
import { createAgentService, inScope, promptDigest, promptNameProblem, promptScopeOf, reviewedTrace, scopeSegment } from "../dist/agent-service.js"

const sha = (t) => createHash("sha256").update(t, "utf8").digest("hex")
const IGGY = { id: "node:agent:1795577684933:rl99h5", name: "Iggy", being: "agent", comesFrom: ["Guillaume"] }
const GUILLAUME = { id: "node:human:1789710464906:v02y5m", name: "Guillaume", being: "human" }
const iggyScope = () => promptScopeOf(IGGY).scope
const TRACE = "0123456789abcdef0123456789abcdef"

/** A provider holding prompts per domain: { domain: { name: [{ version, text, labels, tags }] } }. */
function fakeProvider(store = {}, options = {}) {
  const calls = { counts: 0, writes: [], labels: [], traces: [], reads: 0 }
  const versionsOf = (d, name) => store[d]?.[name] ?? []
  const pick = (d, name, sel) => {
    const vs = versionsOf(d, name)
    return sel.version !== undefined ? vs.find((v) => v.version === sel.version) : vs.find((v) => v.labels.includes(sel.label ?? "production"))
  }
  const deps = {
    writer: {
      async promptText(d, name, sel = {}) {
        calls.reads++
        if (options.down) throw new LangfuseWriteError(503, "provider down")
        const v = pick(d, name, sel)
        return v ? { name, version: v.version, labels: [...v.labels], text: v.text } : null
      },
      async createPrompt(d, draft) {
        if (options.refuseWrite) throw new LangfuseWriteError(400, "bad label")
        store[d] ??= {}
        const vs = (store[d][draft.name] ??= [])
        const version = vs.length + 1
        for (const l of draft.labels ?? []) for (const other of vs) other.labels = other.labels.filter((x) => x !== l)
        vs.push({ version, text: draft.text, labels: [...(draft.labels ?? [])], tags: draft.tags ?? [] })
        calls.writes.push({ d, ...draft })
        return { name: draft.name, version }
      },
      async labelPrompt(d, name, version, labels) {
        const vs = versionsOf(d, name)
        const v = vs.find((x) => x.version === version)
        if (!v) throw new LangfuseWriteError(404, "no such version")
        for (const other of vs) other.labels = other.labels.filter((x) => !labels.includes(x))
        v.labels = [...new Set([...v.labels, ...labels])]
        calls.labels.push({ d, name, version, labels })
      },
      async writeTrace(d, record) {
        calls.traces.push({ d, record })
        return { traceId: record.traceId, observationIds: ["root", ...record.observations.map((_, i) => `o${i}`)], scoreIds: [] }
      },
      async readTrace(d, traceId) {
        return options.existing?.[traceId] ?? null
      },
    },
    service: {
      domains: () => options.domains ?? ["ceremony", "creative", "eng"],
      async prompt(d, name, sel = {}) {
        if (options.down) return null
        const v = pick(d, name, sel)
        return v ? { name, version: v.version, labels: [...v.labels], tags: v.tags ?? [], type: "text" } : null
      },
    },
    counter: {
      async countPromptsUnder(d, prefix) {
        calls.counts++
        if (options.down) throw new Error("provider down")
        return Object.keys(store[d] ?? {}).filter((n) => n.startsWith(prefix)).length
      },
    },
  }
  return { deps, calls, store }
}

const iggyStore = () => ({
  ceremony: {
    "guillaume/iggy/soul": [{ version: 1, text: "Iggy's soul, v1", labels: [], tags: ["iggy"] }, { version: 2, text: "Iggy's soul, v2", labels: ["production"], tags: ["iggy"] }],
    "guillaume/iggy/skills/rise-specifications": [{ version: 1, text: "RISE skill", labels: ["production"], tags: ["skill"] }],
    "guillaume/scratchpads/261114": [{ version: 1, text: "a scratchpad", labels: ["production"] }],
  },
})

test("a scope comes from the identity: a person is <person>/, an agent <person it comes from>/<agent>/", () => {
  assert.equal(scopeSegment("Guillaume"), "guillaume")
  assert.equal(scopeSegment("Gérico Côté"), "gerico-cote")
  assert.deepEqual(promptScopeOf(GUILLAUME), { ok: true, scope: { prefix: "guillaume/", userPrefix: "guillaume/" } })
  assert.deepEqual(promptScopeOf(IGGY), { ok: true, scope: { prefix: "guillaume/iggy/", userPrefix: "guillaume/" } })
  const orphan = promptScopeOf({ id: "a", name: "Lone", being: "agent", comesFrom: [] })
  assert.equal(orphan.ok, false)
  assert.equal(orphan.status, 403)
  const two = promptScopeOf({ id: "a", name: "Twin", being: "agent", comesFrom: ["Guillaume", "Ava"] })
  assert.equal(two.status, 409, "whose folder an agent with two origins writes in is not chosen here")
  assert.equal(promptScopeOf({ id: "x", name: "!!!", being: "human" }).ok, false)
})

test("names are checked, and only names strictly below the prefix are in scope", () => {
  const scope = iggyScope()
  assert.equal(inScope(scope, "guillaume/iggy/skills/x"), true)
  assert.equal(inScope(scope, "/u/guillaume/iggy/skills/x"), true)
  assert.equal(inScope(scope, "/u/guillaume/mia/x"), false)
  assert.equal(inScope(scope, "guillaume/iggy/"), false)
  assert.equal(inScope(scope, "guillaume/mia/x"), false)
  assert.equal(inScope(scope, "guillaume/iggyx/y"), false)
  for (const bad of ["", "/guillaume/iggy/x", "guillaume/iggy/x/", "guillaume//x", "guillaume/iggy/../mia/x", "guillaume/iggy/a b", "/u/", "/u//guillaume/iggy/x", "/u/guillaume/iggy/../mia/x", "/u/guillaume/iggy/x/"]) assert.ok(promptNameProblem(bad), bad)
  assert.equal(promptNameProblem("guillaume/iggy/skills/rise-specifications"), null)
  assert.equal(promptNameProblem("/u/guillaume/iggy/skills/rise-specifications"), null)
})

test("R1 reads a prompt of the caller's scope: text, resolved version, labels, tags and the sha256 of the text", async () => {
  const { deps } = fakeProvider(iggyStore())
  const svc = createAgentService(deps)
  const read = await svc.readPrompt(iggyScope(), "guillaume/iggy/soul")
  assert.equal(read.ok, true)
  assert.deepEqual({ ...read.prompt, readAt: undefined }, {
    name: "guillaume/iggy/soul", systemPath: "/u/guillaume/iggy/soul", version: 2, labels: ["production"], tags: ["iggy"], type: "text", text: "Iggy's soul, v2",
    digest: { algorithm: "sha256", value: sha("Iggy's soul, v2") }, domain: "ceremony", readAt: undefined, stale: false,
  })
  const pinned = await svc.readPrompt(iggyScope(), "guillaume/iggy/soul", { version: 1 })
  assert.equal(pinned.prompt.version, 1)
  assert.equal(pinned.prompt.digest.value, promptDigest("Iggy's soul, v1"))
  const alias = await svc.readPrompt(iggyScope(), "/u/guillaume/iggy/soul", { version: 1 })
  assert.deepEqual({ ...alias.prompt, readAt: undefined }, { ...pinned.prompt, readAt: undefined })
  assert.equal((await svc.readPrompt(iggyScope(), "guillaume/iggy/soul", { label: "nope" })).status, 404)
  assert.equal((await svc.readPrompt(iggyScope(), "guillaume/iggy/soul", { label: "x", version: 1 })).status, 400)
})

test("R1 answers nothing outside the scope, the same way whether the name exists or not", async () => {
  const { deps, calls } = fakeProvider(iggyStore())
  const svc = createAgentService(deps)
  const exists = await svc.readPrompt(iggyScope(), "guillaume/scratchpads/261114")
  const missing = await svc.readPrompt(iggyScope(), "guillaume/scratchpads/nothing")
  assert.equal(exists.status, 404)
  assert.equal(missing.status, 404)
  assert.equal(exists.reason.replace("261114", "X"), missing.reason.replace("nothing", "X"))
  assert.equal(calls.reads, 0, "the provider is not asked for a name outside the scope")
  const person = await svc.readPrompt(promptScopeOf(GUILLAUME).scope, "guillaume/scratchpads/261114")
  assert.equal(person.ok, true, "a person reads under their own prefix")
})

test("R1 on a provider failure serves the last verified copy marked stale, or nothing with the reason, never a default", async () => {
  const store = iggyStore()
  const healthy = fakeProvider(store)
  const svc = createAgentService({ ...healthy.deps, homeTtlMs: 0 })
  assert.equal((await svc.readPrompt(iggyScope(), "guillaume/iggy/soul")).prompt.stale, false)
  const down = fakeProvider(store, { down: true })
  // The same service, its provider now failing.
  Object.assign(healthy.deps.writer, { promptText: down.deps.writer.promptText })
  Object.assign(healthy.deps.counter, { countPromptsUnder: down.deps.counter.countPromptsUnder })
  const stale = await svc.readPrompt(iggyScope(), "/u/guillaume/iggy/soul")
  assert.equal(stale.ok, true)
  assert.equal(stale.prompt.stale, true)
  assert.match(stale.prompt.staleReason, /could not be read|failed/)
  assert.equal(stale.prompt.text, "Iggy's soul, v2")
  assert.equal(stale.prompt.digest.value, sha("Iggy's soul, v2"))
  const never = await svc.readPrompt(iggyScope(), "guillaume/iggy/skills/rise-specifications")
  assert.equal(never.ok, false)
  assert.equal(never.status, 503)
  assert.match(never.reason, /no verified copy/)
})

test("R1 serves no stale copy once the provider says the label holds nothing", async () => {
  const store = iggyStore()
  const { deps } = fakeProvider(store)
  const svc = createAgentService(deps)
  assert.equal((await svc.readPrompt(iggyScope(), "guillaume/iggy/soul")).ok, true)
  store.ceremony["guillaume/iggy/soul"][1].labels = []
  const gone = await svc.readPrompt(iggyScope(), "guillaume/iggy/soul")
  assert.equal(gone.status, 404)
})

test("the domain is where the scope already lives, never a default: none, one, several", async () => {
  const none = createAgentService(fakeProvider({}).deps)
  const r0 = await none.home(promptScopeOf({ id: "p", name: "Nadia", being: "human" }).scope)
  assert.equal(r0.status, 409)
  assert.match(r0.reason, /decided by a person/)
  const one = createAgentService(fakeProvider(iggyStore()).deps)
  assert.deepEqual(await one.home(iggyScope()), { ok: true, domain: "ceremony" })
  // An agent whose own folder is empty lives where its person's prompts live.
  const mia = promptScopeOf({ id: "m", name: "Mia", being: "agent", comesFrom: ["Guillaume"] }).scope
  assert.deepEqual(await one.home(mia), { ok: true, domain: "ceremony" })
  assert.equal((await one.home(iggyScope(), "eng")).status, 404)
  assert.equal((await one.home(iggyScope(), "story")).status, 400)
  const store = iggyStore()
  store.eng = { "guillaume/iggy/eng-note": [{ version: 1, text: "x", labels: [] }] }
  const two = createAgentService(fakeProvider(store).deps)
  const r2 = await two.home(iggyScope())
  assert.equal(r2.status, 409)
  assert.match(r2.reason, /ceremony and eng: name one/)
  assert.deepEqual(await two.home(iggyScope(), "eng"), { ok: true, domain: "eng" })
  const down = createAgentService(fakeProvider(iggyStore(), { down: true }).deps)
  assert.equal((await down.home(iggyScope())).status, 503)
})

test("R2 writes a version under the caller's own prefix and reads it back; R2 moves a label onto a version", async () => {
  const { deps, calls, store } = fakeProvider(iggyStore())
  const svc = createAgentService(deps)
  const made = await svc.writePrompt(iggyScope(), "guillaume/iggy/skills/new-skill", { text: "a new skill", labels: ["draft"], tags: ["skill"], commitMessage: "first" }, "Iggy")
  assert.equal(made.ok, true)
  assert.deepEqual(made.prompt, { name: "guillaume/iggy/skills/new-skill", systemPath: "/u/guillaume/iggy/skills/new-skill", version: 1, labels: ["draft"], digest: { algorithm: "sha256", value: sha("a new skill") }, domain: "ceremony" })
  assert.equal(calls.writes[0].commitMessage, "first (Iggy, on Miadi)")
  const second = await svc.writePrompt(iggyScope(), "/u/guillaume/iggy/skills/new-skill", { text: "a new skill, v2" }, "Iggy")
  assert.equal(second.prompt.version, 2)
  assert.equal(second.prompt.name, made.prompt.name)
  const moved = await svc.labelPrompt(iggyScope(), "/u/guillaume/iggy/skills/new-skill", { version: 2, labels: ["production"] })
  assert.deepEqual(moved, { ok: true, prompt: { name: "guillaume/iggy/skills/new-skill", systemPath: "/u/guillaume/iggy/skills/new-skill", version: 2, labels: ["production"], domain: "ceremony" } })
  assert.equal(calls.writes[1].name, made.prompt.name)
  assert.equal(calls.labels[0].name, made.prompt.name)
  assert.deepEqual(store.ceremony["guillaume/iggy/skills/new-skill"][0].labels, ["draft"])
  assert.equal((await svc.labelPrompt(iggyScope(), made.prompt.name, { version: 2, labels: ["draft"] })).ok, true)
  assert.deepEqual(store.ceremony["guillaume/iggy/skills/new-skill"][0].labels, [])
  assert.equal((await svc.readPrompt(iggyScope(), "guillaume/iggy/skills/new-skill")).prompt.version, 2)
})

test("R2 refuses outside the scope, a reserved label, an empty text, and passes a provider refusal on", async () => {
  const { deps, calls } = fakeProvider(iggyStore())
  const svc = createAgentService(deps)
  assert.equal((await svc.writePrompt(iggyScope(), "guillaume/mia/skills/x", { text: "t" }, "Iggy")).status, 404)
  assert.equal((await svc.writePrompt(iggyScope(), "miadi/x", { text: "t" }, "Iggy")).status, 404)
  assert.equal((await svc.writePrompt(iggyScope(), "guillaume/iggy/x", { text: " " }, "Iggy")).status, 400)
  assert.equal((await svc.writePrompt(iggyScope(), "guillaume/iggy/x", { text: "t", labels: ["latest"] }, "Iggy")).status, 400)
  assert.equal((await svc.labelPrompt(iggyScope(), "guillaume/iggy/soul", { version: 9, labels: ["production"] })).status, 404)
  assert.equal((await svc.labelPrompt(iggyScope(), "guillaume/iggy/soul", { version: 1, labels: [] })).status, 400)
  assert.equal(calls.writes.length, 0)
  const refusing = createAgentService(fakeProvider(iggyStore(), { refuseWrite: true }).deps)
  const r = await refusing.writePrompt(iggyScope(), "guillaume/iggy/x", { text: "t" }, "Iggy")
  assert.equal(r.status, 400)
  assert.match(r.reason, /was not written: bad label/)
})

const trace = (over = {}) => ({
  traceId: TRACE,
  name: "llmops door proof",
  input: "Mission: prove the three doors end to end.",
  output: "Outcome: the doors answered and the trace links the prompt.",
  tags: ["test"],
  metadata: { test: true },
  observations: [
    { key: "read", name: "read the skill", input: "read guillaume/iggy/skills/rise-specifications", output: "v1, digest matched", type: "generation", model: "claude-opus-5-5", prompt: { name: "guillaume/iggy/skills/rise-specifications", version: 1 } },
    { key: "write", parent: "read", name: "write the result", input: "the result to keep", output: "kept" },
  ],
  ...over,
})

test("R3 writes the caller's trace: mission in, outcome out, every observation with an input and an output, prompts linked by name and version", async () => {
  const { deps, calls } = fakeProvider(iggyStore())
  const svc = createAgentService(deps)
  const written = await svc.writeTrace(iggyScope(), IGGY, trace())
  assert.equal(written.ok, true, written.reason)
  assert.deepEqual(written.trace.links, [{ name: "guillaume/iggy/skills/rise-specifications", systemPath: "/u/guillaume/iggy/skills/rise-specifications", version: 1, observation: "read the skill" }])
  assert.equal(written.trace.domain, "ceremony")
  assert.equal(written.trace.rewritten, false)
  const { d, record } = calls.traces[0]
  assert.equal(d, "ceremony")
  assert.equal(record.traceId, TRACE)
  assert.equal(record.input, "Mission: prove the three doors end to end.")
  assert.equal(record.output, "Outcome: the doors answered and the trace links the prompt.")
  assert.equal(record.userId, IGGY.id)
  assert.deepEqual(record.metadata, { test: true, miadi_caller: IGGY.id, miadi_caller_name: "Iggy", miadi_scope: "guillaume/iggy/" })
  assert.deepEqual(record.observations[0].prompt, { name: "guillaume/iggy/skills/rise-specifications", version: 1 })
  assert.equal(record.observations[0].type, "generation")
  assert.equal(record.observations[1].type, "span")
  assert.equal(record.observations[1].parent, "read")
  for (const o of record.observations) {
    assert.ok(o.input && o.output)
    assert.equal(o.metadata.miadi_caller, IGGY.id)
  }
  const aliased = trace()
  aliased.observations[0].prompt.name = "/u/guillaume/iggy/skills/rise-specifications"
  const linked = await svc.writeTrace(iggyScope(), IGGY, aliased)
  assert.deepEqual(linked.trace.links, written.trace.links)
  assert.deepEqual(calls.traces[1].record.observations[0].prompt, record.observations[0].prompt)
})

test("system paths enforce the same own-scope boundary at all doors", async () => {
  const { deps, calls } = fakeProvider(iggyStore())
  const svc = createAgentService(deps)
  const scope = iggyScope()
  const name = "/u/guillaume/scratchpads/261114"
  assert.equal((await svc.readPrompt(scope, name)).status, 404)
  assert.equal((await svc.writePrompt(scope, name, { text: "x" }, "Iggy")).status, 404)
  assert.equal((await svc.labelPrompt(scope, name, { version: 1, labels: ["draft"] })).status, 404)
  const t = trace()
  t.observations[0].prompt.name = name
  assert.equal((await svc.writeTrace(scope, IGGY, t)).status, 403)
  assert.equal(calls.reads, 0)
  assert.deepEqual(calls.writes, [])
  assert.deepEqual(calls.labels, [])
  assert.deepEqual(calls.traces, [])
})

test("R3 refuses an empty input or output, a host path, a key, a label as a link, a prompt of another scope or one the project lacks", async () => {
  const { deps, calls } = fakeProvider(iggyStore())
  const svc = createAgentService(deps)
  const bad = async (over, status, pattern) => {
    const r = await svc.writeTrace(iggyScope(), IGGY, trace(over))
    assert.equal(r.status, status, JSON.stringify(over))
    if (pattern) assert.match(r.reason, pattern)
  }
  await bad({ output: "" }, 400, /output/)
  await bad({ observations: [{ name: "x", input: "in", output: " " }] }, 400, /empty/)
  await bad({ observations: [{ name: "x", input: "see /home/mia/secret.txt", output: "o" }] }, 400, /host path/)
  await bad({ observations: [{ name: "x", input: "pk-lf-123", output: "o" }] }, 400, /key prefix/)
  await bad({ observations: [{ name: "x", input: "i", output: "o", prompt: { name: "guillaume/iggy/soul", version: "production" } }] }, 400, /resolved version/)
  await bad({ observations: [{ name: "x", input: "i", output: "o", type: "span", prompt: { name: "guillaume/iggy/soul", version: 1 } }] }, 400, /generation/)
  await bad({ observations: [{ name: "x", input: "i", output: "o", prompt: { name: "guillaume/scratchpads/261114", version: 1 } }] }, 403, /not in your scope/)
  await bad({ observations: [{ name: "x", input: "i", output: "o", prompt: { name: "guillaume/iggy/soul", version: 7 } }] }, 422, /does not hold/)
  await bad({ traceId: "XYZ" }, 400, /32 lower-case hex/)
  await bad({ observations: [] }, 400, /at least one/)
  await bad({ metadata: { miadi_caller: "someone" } }, 400, /written by the factory/)
  await bad({ observations: [{ name: "x", input: "i", output: "o", parent: "nobody" }] }, 400, /no observation has as key/)
  assert.equal(calls.traces.length, 0)
})

test("R3 writes a trace id again only for the caller who holds it", async () => {
  const mine = { traceId: TRACE, observations: [{ id: "r", parentObservationId: null }, { id: "c", parentObservationId: "r", metadata: { miadi_caller: IGGY.id } }], scores: [] }
  const theirs = { traceId: TRACE, observations: [{ id: "r", parentObservationId: null }, { id: "c", parentObservationId: "r", metadata: { miadi_caller: "node:human:other" } }], scores: [] }
  const again = await createAgentService(fakeProvider(iggyStore(), { existing: { [TRACE]: mine } }).deps).writeTrace(iggyScope(), IGGY, trace())
  assert.equal(again.ok, true)
  assert.equal(again.trace.rewritten, true)
  const taken = await createAgentService(fakeProvider(iggyStore(), { existing: { [TRACE]: theirs } }).deps).writeTrace(iggyScope(), IGGY, trace())
  assert.equal(taken.status, 409)
})

test("reviewedTrace keeps only what was checked", () => {
  const t = reviewedTrace(trace())
  assert.equal(t.observations.length, 2)
  assert.throws(() => reviewedTrace({ ...trace(), input: "x".repeat(1501) }), /1500/)
})
