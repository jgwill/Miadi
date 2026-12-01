import assert from "node:assert/strict"
import test from "node:test"
import { createTracingService, decisionTraceTag, domainEnvName, parseTracingRef, readDomainEnv, tracingReference } from "../dist/index.js"

const TRACE = "94e83f1094c14cc1aeaf3d3b2d94e120"

function fakeProvider(overrides = {}) {
  const calls = []
  const provider = {
    name: "fake",
    keyNames: (domain) => [`${domain.toUpperCase()}_FAKE_KEY`],
    configured: (domain) => domain === "ceremony",
    project: async (domain) => {
      calls.push(["project", domain])
      return { id: "proj-1", name: "Ceremony" }
    },
    getTrace: async (domain, id) => (id === TRACE ? { id, name: "Episode 120 trace", sessionId: "s1", timestamp: "2026-10-10T11:42:00Z", observations: 4 } : null),
    listTraces: async () => [{ id: TRACE, name: "Episode 120 trace" }],
    getPrompt: async (domain, name, options) => ({ name, version: options?.version ?? 3, type: "text", labels: ["draft"], updatedAt: "2026-10-10T22:24:08Z" }),
    listPrompts: async () => [],
    getSession: async (domain, id) => ({ id, createdAt: "2026-10-10T00:00:00Z", traces: 2 }),
    listDatasets: async () => [{ id: "ds-1", name: "miadi-packages-planning-260823" }],
    listScoreConfigs: async () => {
      throw new Error("provider down")
    },
    uiUrl: (domain, ref, project) => `https://provider.example/project/${project.id}/${ref.resource}/${ref.id}`,
    ...overrides,
  }
  return { provider, calls }
}

test("env names are <DOMAIN>_<SUFFIX>, and values are read without being echoed", () => {
  assert.equal(domainEnvName("ceremony", "LANGFUSE_PUBLIC_KEY"), "CEREMONY_LANGFUSE_PUBLIC_KEY")
  const read = readDomainEnv("creative", ["LANGFUSE_PUBLIC_KEY", "LANGFUSE_BASE_URL"], { CREATIVE_LANGFUSE_PUBLIC_KEY: " pk ", CREATIVE_LANGFUSE_BASE_URL: "" })
  assert.deepEqual(read, { LANGFUSE_PUBLIC_KEY: "pk", LANGFUSE_BASE_URL: undefined })
})

test("the service answers only for configured domains, describes by reference, and caches the project", async () => {
  const { provider, calls } = fakeProvider()
  const service = createTracingService(provider)
  assert.equal(service.provider, "fake")
  assert.deepEqual(service.domains(), ["ceremony"])

  const trace = await service.describe(`miadi-tracing:ceremony/trace/${TRACE}`)
  assert.deepEqual(trace, {
    ref: { domain: "ceremony", resource: "trace", id: TRACE },
    reference: `miadi-tracing:ceremony/trace/${TRACE}`,
    name: "Episode 120 trace",
    session: "s1",
    timestamp: "2026-10-10T11:42:00Z",
    observations: 4,
  })
  const prompt = await service.describe({ domain: "ceremony", resource: "prompt", id: "miadiPrototype-authors-desk-storytelling-pipeline-261010", version: 3 })
  assert.equal(prompt.version, 3)
  assert.deepEqual(prompt.labels, ["draft"])
  assert.equal(prompt.reference, tracingReference("ceremony", "prompt", "miadiPrototype-authors-desk-storytelling-pipeline-261010", 3))
  assert.equal(await service.describe(`miadi-tracing:creative/trace/${TRACE}`), null, "creative is not configured")
  assert.equal(await service.describe("miadi-tracing:ceremony/trace/missing"), null)
  assert.equal(await service.describe("not a reference"), null)

  assert.equal(await service.uiUrl(`miadi-tracing:ceremony/trace/${TRACE}`), `https://provider.example/project/proj-1/trace/${TRACE}`)
  await service.uiUrl(`miadi-tracing:ceremony/prompt/x`)
  assert.equal(calls.filter((c) => c[0] === "project").length, 1, "the project is read once per domain")
  assert.equal(await service.uiUrl(`miadi-tracing:creative/trace/${TRACE}`), null)
})

test("a provider failure answers empty or null, never a throw", async () => {
  const { provider } = fakeProvider()
  const service = createTracingService(provider)
  assert.deepEqual(await service.listScoreConfigs("ceremony"), [])
  assert.equal(await service.describe("miadi-tracing:ceremony/score-config/cfg_1"), null)
  assert.deepEqual(await service.listDatasets("creative"), [])
  const ds = await service.describe("miadi-tracing:ceremony/dataset/miadi-packages-planning-260823")
  assert.equal(ds.name, "miadi-packages-planning-260823")
  assert.deepEqual(parseTracingRef(ds.reference), { domain: "ceremony", resource: "dataset", id: "miadi-packages-planning-260823" })
})

test("a prompt label resolves to the version the provider answers; an unconfigured domain or a failing provider answers null", async () => {
  const asked = []
  const { provider } = fakeProvider({
    getPrompt: async (domain, name, options) => {
      asked.push(options)
      if (name === "down") throw new Error("provider down")
      return { name, version: options?.label === "production" ? 2 : 3, labels: [options?.label ?? "latest"] }
    },
  })
  const service = createTracingService(provider)
  assert.equal((await service.prompt("ceremony", "miadiRun-x", { label: "production" })).version, 2)
  assert.deepEqual(asked, [{ label: "production" }])
  assert.equal(await service.prompt("creative", "miadiRun-x", { label: "production" }), null)
  assert.equal(await service.prompt("ceremony", "down", { label: "production" }), null)
})

test("a decision instance is described and opened through its trace, found by its tag, and answers null when none was sent", async () => {
  const asked = []
  const { provider } = fakeProvider({
    listTraces: async (domain, options) => {
      asked.push([domain, options])
      return options?.tags?.includes("decision:isd-20261130134149626") ? [{ id: TRACE, name: "decision:issue-decision", sessionId: "s1", timestamp: "2026-11-30T13:41:49.626Z", observations: 4 }] : []
    },
  })
  const service = createTracingService(provider)
  assert.equal(decisionTraceTag("isd-1"), "decision:isd-1")
  const sent = await service.describe("miadi-tracing://ceremony/decision/isd-20261130134149626")
  assert.deepEqual(sent, {
    ref: { domain: "ceremony", resource: "decision", id: "isd-20261130134149626" },
    reference: "miadi-tracing:ceremony/decision/isd-20261130134149626",
    name: "decision:issue-decision",
    session: "s1",
    timestamp: "2026-11-30T13:41:49.626Z",
    observations: 4,
  })
  assert.deepEqual(asked[0], ["ceremony", { tags: ["decision:isd-20261130134149626"], limit: 1 }])
  assert.equal(await service.uiUrl("miadi-tracing:ceremony/decision/isd-20261130134149626"), `https://provider.example/project/proj-1/trace/${TRACE}`, "it opens at its trace's page")
  assert.equal(await service.describe("miadi-tracing:ceremony/decision/isd-never-sent"), null)
  assert.equal(await service.uiUrl("miadi-tracing:ceremony/decision/isd-never-sent"), null)
  assert.equal(await service.describe("miadi-tracing:eng/decision/isd-20261130134149626"), null, "eng is not configured here")
})
