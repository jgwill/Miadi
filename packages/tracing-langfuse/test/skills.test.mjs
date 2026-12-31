// The skill an observation followed: how it is sent, and how it reads back (jgwill/Miadi#1206).
import assert from "node:assert/strict"
import test from "node:test"
import { LangfuseProvider, LangfuseWriter } from "../dist/index.js"

const env = { CEREMONY_LANGFUSE_PUBLIC_KEY: "pk-c", CEREMONY_LANGFUSE_SECRET_KEY: "sk-c", CEREMONY_LANGFUSE_BASE_URL: "https://lf.test" }
const TRACE = "0123456789abcdef0123456789abcdef"
const SHARED = { name: "talking-circle", version: 3, digest: "a".repeat(64), home: "commons" }
const OWN = { name: "/u/guillaume/iggy/skills/x", version: 1, digest: "b".repeat(64), home: "workshop" }

function recorder(answers = {}) {
  const calls = []
  const fetch = async (url, init) => {
    const u = new URL(url)
    calls.push({ path: u.pathname, url: u, body: init.body ? JSON.parse(init.body) : undefined })
    const [status, body] = answers[u.pathname] ?? [200, {}]
    return new Response(JSON.stringify(body), { status })
  }
  return { calls, writer: new LangfuseWriter({ env, fetch }) }
}
const attrsOf = (span) => Object.fromEntries(span.attributes.map((a) => [a.key, a.value.stringValue ?? a.value.intValue ?? a.value.arrayValue?.values.map((v) => v.stringValue)]))

test("a skill is sent as the provider's own link, as keys that keep the digest, and as a tag", async () => {
  const { calls, writer } = recorder()
  await writer.writeTrace("ceremony", { traceId: TRACE, name: "t", tags: ["test"], skill: SHARED, observations: [{ name: "a", skill: OWN }, { name: "b" }] })
  const [root, a, b] = calls[0].body.resourceSpans[0].scopeSpans[0].spans.map(attrsOf)
  assert.equal(root["langfuse.observation.skills_available"], '[{"name":"talking-circle","version":3}]')
  assert.equal(root["langfuse.observation.metadata.miadi_skill_name"], "talking-circle")
  assert.equal(root["langfuse.observation.metadata.miadi_skill_version"], "3")
  assert.equal(root["langfuse.observation.metadata.miadi_skill_digest"], SHARED.digest)
  assert.equal("langfuse.observation.skills_available" in a, false, "a workshop skill is no skill at the provider")
  assert.equal(a["langfuse.observation.metadata.miadi_skill_home"], "workshop")
  assert.equal("langfuse.observation.metadata.miadi_skill_name" in b, false)
  for (const span of [root, a, b]) assert.deepEqual(span["langfuse.trace.tags"], ["test", "skill:talking-circle@3", "skill:/u/guillaume/iggy/skills/x@1"])
})

test("a single call says its skill too, and a record that names none is sent as before", async () => {
  const { calls, writer } = recorder()
  await writer.recordTrace("ceremony", { name: "t", skill: SHARED })
  await writer.recordTrace("ceremony", { name: "t" })
  const [one, two] = calls.map((c) => attrsOf(c.body.resourceSpans[0].scopeSpans[0].spans[0]))
  assert.deepEqual(one["langfuse.trace.tags"], ["skill:talking-circle@3"])
  assert.equal(Object.keys(two).some((k) => /skill|tags/.test(k)), false)
})

test("readTrace gives the skill back as a field, on the trace and on its observations", async () => {
  const keys = (s) => ({ miadi_skill_name: s.name, miadi_skill_version: String(s.version), miadi_skill_digest: s.digest, miadi_skill_home: s.home })
  const { calls, writer } = recorder({
    "/api/public/v2/observations": [200, { data: [{ id: "r", traceId: TRACE, parentObservationId: null, metadata: keys(SHARED) }, { id: "a", traceId: TRACE, parentObservationId: "r", metadata: keys(OWN) }, { id: "b", traceId: TRACE, parentObservationId: "r", metadata: { miadi_skill_name: "x", miadi_skill_version: "soon" } }], meta: {} }],
    "/api/public/v3/scores": [200, { data: [] }],
  })
  const read = await writer.readTrace("ceremony", TRACE)
  assert.deepEqual(read.skill, SHARED)
  assert.deepEqual(read.observations.map((o) => o.skill), [SHARED, OWN, undefined])
  assert.equal(calls[0].url.searchParams.get("expandMetadata"), "miadi_skill_name", "a long name is not cut at 200 characters")
})

test("promptText says a prompt's type and tags when the provider does", async () => {
  const { writer } = recorder({ "/api/public/v2/prompts/p": [200, { name: "p", version: 1, prompt: "x", labels: [], type: "text", tags: ["a"] }] })
  const p = await writer.promptText("ceremony", "p")
  assert.equal(p.type, "text")
  assert.deepEqual(p.tags, ["a"])
})

test("promptsUnder lists every page, keeps to the prefix, and never reads a failure as an empty folder", async () => {
  const asked = []
  const pages = [{ data: [{ name: "u/g/b", versions: [2, 1], labels: ["production"], tags: [], type: "text" }, { name: "elsewhere", versions: [1] }], meta: { totalPages: 2 } }, { data: [{ name: "u/g/a", versions: [1], labels: [], tags: ["t"], type: "text" }], meta: { totalPages: 2 } }]
  const provider = (list) => new LangfuseProvider({ env, clientFactory: () => ({ api: { prompts: { list } } }) })
  const found = await provider(async (r) => (asked.push(r), pages[r.page - 1])).promptsUnder("ceremony", "u/g/")
  assert.deepEqual(found, [{ name: "u/g/a", versions: [1], labels: [], tags: ["t"], type: "text" }, { name: "u/g/b", versions: [1, 2], labels: ["production"], tags: [], type: "text" }])
  assert.match(asked[0].filter, /starts with/)
  await assert.rejects(provider(async () => { throw new Error("down") }).promptsUnder("ceremony", "u/g/"), /down/)
  await assert.rejects(provider(async () => ({ data: [] })).promptsUnder("ceremony", "u/g/"), /how many pages/)
  await assert.rejects(provider(async () => ({})).promptsUnder("ceremony", ""), /prefix/)
})
