import assert from "node:assert/strict"
import test from "node:test"
import { createTracingService } from "@miadi/tracing"
import { LANGFUSE_KEY_SUFFIXES, LangfuseProvider, langfuseDomainKeys, langfuseUiUrl } from "../dist/index.js"

const TRACE = "94e83f1094c14cc1aeaf3d3b2d94e120"
const env = {
  CEREMONY_LANGFUSE_PUBLIC_KEY: "pk-ceremony",
  CEREMONY_LANGFUSE_SECRET_KEY: "sk-ceremony",
  CEREMONY_LANGFUSE_BASE_URL: "https://cloud.langfuse.com/",
  CREATIVE_LANGFUSE_PUBLIC_KEY: "pk-creative",
}

/** A fake SDK client shaped like `client.api.<resource>`, recording which keys built it. */
function fakeClient(keys, log) {
  log.push(keys.publicKey)
  const notFound = () => Object.assign(new Error("Not Found"), { statusCode: 404 })
  return {
    api: {
      projects: { get: async () => ({ data: [{ id: "proj-ceremony", name: "Ceremony" }] }) },
      // Langfuse v4: traces are read through their observations, never GET /traces/{id}.
      observations: {
        // The fake honours `fields` (F26): traceName is answered only with the trace_context group, as Langfuse does.
        getMany: async (request) => {
          const fields = String(request?.fields ?? "").split(",")
          const strip = (o) => (fields.includes("trace_context") ? o : Object.fromEntries(Object.entries(o).filter(([k]) => k !== "traceName")))
          const all = [
            { id: "o1", traceId: TRACE, traceName: "Miadi Episode 120 | branching", sessionId: "s1", startTime: "2026-10-10T11:42:00.000Z", parentObservationId: null, isRootObservation: true, type: "SPAN", name: "handle-turn" },
            { id: "o2", traceId: TRACE, startTime: "2026-10-10T11:43:00.000Z", parentObservationId: "o1", type: "GENERATION", name: "voice layer" },
            { id: "o3", traceId: TRACE, startTime: "2026-10-10T11:44:00.000Z", parentObservationId: "o1", type: "SPAN", name: "jev" },
            { id: "o4", traceId: "other", traceName: "Other trace", startTime: "2026-10-09T11:44:00.000Z", parentObservationId: null, isRootObservation: true, type: "SPAN", name: "root" },
          ]
          let items = all
          if (request?.traceId) items = items.filter((o) => o.traceId === request.traceId)
          if (request?.sessionId) items = items.filter((o) => o.sessionId === request.sessionId)
          const filter = request?.filter ? JSON.parse(request.filter) : []
          for (const c of filter) {
            if (c.column === "isRootObservation") items = items.filter((o) => o.isRootObservation === c.value)
            if (c.column === "traceName") items = items.filter((o) => o.traceName === c.value)
            if (c.column === "tags") items = items.filter((o) => (o.traceName ?? "").includes("120") === c.value.includes("ep120"))
          }
          return { data: items.map(strip), meta: {} }
        },
      },
      trace: {
        get: async () => {
          throw new Error("GET /api/public/traces/{id} is deprecated and must not be called")
        },
        list: async () => {
          throw new Error("GET /api/public/traces is deprecated and must not be called")
        },
      },
      prompts: {
        get: async (name, request) =>
          request?.version === 2
            ? { name, version: 2, type: "text", labels: ["draft"], tags: [] }
            : request?.label === "latest" && name === "miadi-ep120-fork-voice-layer-ingestion-261009"
              ? { name, version: 2, type: "text", labels: ["draft", "latest"], tags: [] }
              : Promise.reject(notFound()),
        list: async () => ({ data: [{ name: "miadi-ep120-fork-voice-layer-ingestion-261009", versions: [1, 2], labels: ["draft", "latest"], type: "text", lastUpdatedAt: "2026-10-09T00:00:00Z" }] }),
      },
      datasets: { list: async () => ({ data: [{ id: "ds1", name: "miadi-packages-planning-260823", description: "Planning new packages for Miadi" }] }) },
      scoreConfigs: { get: async () => ({ data: [] }) },
    },
  }
}

test("keys are read per domain from <DOMAIN>_LANGFUSE_*, and a domain missing a key is not configured", () => {
  assert.deepEqual([...LANGFUSE_KEY_SUFFIXES], ["LANGFUSE_PUBLIC_KEY", "LANGFUSE_SECRET_KEY", "LANGFUSE_BASE_URL"])
  assert.deepEqual(langfuseDomainKeys("ceremony", env), { publicKey: "pk-ceremony", secretKey: "sk-ceremony", baseUrl: "https://cloud.langfuse.com" })
  assert.equal(langfuseDomainKeys("creative", env), null, "creative has a public key and no secret key")
  assert.equal(langfuseDomainKeys("eng", env), null)
  const provider = new LangfuseProvider({ env })
  assert.deepEqual(provider.keyNames("eng"), ["ENG_LANGFUSE_PUBLIC_KEY", "ENG_LANGFUSE_SECRET_KEY", "ENG_LANGFUSE_BASE_URL"])
  assert.equal(provider.configured("ceremony"), true)
  assert.equal(provider.configured("creative"), false)
})

test("pages are built from the base URL and the project, per resource", () => {
  const ref = (resource, id, version) => ({ domain: "ceremony", resource, id, ...(version ? { version } : {}) })
  assert.equal(langfuseUiUrl("https://cloud.langfuse.com/", "p1", ref("trace", TRACE)), `https://cloud.langfuse.com/project/p1/traces/${TRACE}`)
  assert.equal(langfuseUiUrl("https://cloud.langfuse.com", "p1", ref("prompt", "a-prompt", 2)), "https://cloud.langfuse.com/project/p1/prompts/a-prompt?version=2")
  assert.equal(langfuseUiUrl("https://cloud.langfuse.com", "p1", ref("session", "s 1")), "https://cloud.langfuse.com/project/p1/sessions/s%201")
  assert.equal(langfuseUiUrl("https://cloud.langfuse.com", "p1", ref("score-config", "c")), "https://cloud.langfuse.com/project/p1/settings/scores")
  assert.equal(langfuseUiUrl("https://cloud.langfuse.com", "p1", ref("decision", "isd-1")), null, "a decision instance has no page of its own")
})

test("the provider answers metadata only, through one client per domain, and the service wraps it", async () => {
  const log = []
  const provider = new LangfuseProvider({ env, clientFactory: (keys) => fakeClient(keys, log) })
  const service = createTracingService(provider)
  assert.deepEqual(service.domains(), ["ceremony"])

  const trace = await service.describe(`miadi-tracing:ceremony/trace/${TRACE}`)
  assert.deepEqual(trace, {
    ref: { domain: "ceremony", resource: "trace", id: TRACE },
    reference: `miadi-tracing:ceremony/trace/${TRACE}`,
    name: "Miadi Episode 120 | branching",
    session: "s1",
    timestamp: "2026-10-10T11:42:00.000Z",
    observations: 3,
  })
  assert.equal(await service.describe("miadi-tracing:ceremony/trace/missing"), null, "a 404 is null, not a throw")

  const pinned = await service.describe("miadi-tracing:ceremony/prompt/miadi-ep120-fork-voice-layer-ingestion-261009@2")
  assert.deepEqual([pinned.version, pinned.labels], [2, ["draft"]])
  const unpinned = await service.describe("miadi-tracing:ceremony/prompt/miadi-ep120-fork-voice-layer-ingestion-261009")
  assert.deepEqual([unpinned.version, unpinned.labels], [2, ["draft", "latest"]], "a draft-only prompt is found through the latest label")
  assert.equal(await service.describe("miadi-tracing:ceremony/prompt/nope"), null)

  assert.equal(await service.uiUrl(`miadi-tracing:ceremony/trace/${TRACE}`), `https://cloud.langfuse.com/project/proj-ceremony/traces/${TRACE}`)
  assert.equal((await service.describe("miadi-tracing:ceremony/session/s1")).observations, 1, "a session counts its distinct traces, read from its observations")
  assert.equal((await service.describe("miadi-tracing:ceremony/dataset/miadi-packages-planning-260823")).name, "miadi-packages-planning-260823")
  assert.deepEqual(log, ["pk-ceremony"], "one client, built once, from the ceremony keys")
  assert.equal(JSON.stringify(trace).includes("sk-ceremony"), false)
})

test("listTraces answers one summary per trace, filtered on the trace's name and tags (F4)", async () => {
  const provider = new LangfuseProvider({ env, clientFactory: (keys) => fakeClient(keys, []) })
  const all = await provider.listTraces("ceremony", { limit: 10 })
  assert.deepEqual(all.map((t) => [t.id, t.name]), [[TRACE, "Miadi Episode 120 | branching"], ["other", "Other trace"]])
  const named = await provider.listTraces("ceremony", { name: "Other trace" })
  assert.deepEqual(named.map((t) => t.id), ["other"])
  const tagged = await provider.listTraces("ceremony", { tags: ["ep120"] })
  assert.deepEqual(tagged.map((t) => t.id), [TRACE])
  assert.equal("observations" in tagged[0], false, "a listing does not claim a count it did not read")
})

test("a session is read through its observations, never sessions.get (removed in SDK v6)", async () => {
  const provider = new LangfuseProvider({ env, clientFactory: (keys) => fakeClient(keys, []) })
  assert.deepEqual(await provider.getSession("ceremony", "s1"), { id: "s1", createdAt: "2026-10-10T11:42:00.000Z", traces: 1 })
  assert.equal(await provider.getSession("ceremony", "nobody"), null)
})

test("countPromptsUnder asks the provider to count names starting with a prefix, and never reads a failure as zero (#1336)", async () => {
  const asked = []
  const names = ["guillaume/iggy/soul", "guillaume/iggy/skills/a", "guillaume/scratchpads/261114", "miadi/x"]
  const provider = new LangfuseProvider({
    env,
    clientFactory: () => ({
      api: {
        prompts: {
          list: async (request) => {
            asked.push(request)
            const [c] = JSON.parse(request.filter)
            const hits = names.filter((n) => c.operator === "starts with" && n.startsWith(c.value))
            return { data: hits.slice(0, request.limit), meta: { page: 1, limit: request.limit, totalItems: hits.length, totalPages: Math.ceil(hits.length / request.limit) } }
          },
        },
      },
    }),
  })
  assert.equal(await provider.countPromptsUnder("ceremony", "guillaume/"), 3)
  assert.equal(await provider.countPromptsUnder("ceremony", "guillaume/iggy/"), 2)
  assert.equal(await provider.countPromptsUnder("ceremony", "guillaume/mia/"), 0)
  assert.deepEqual(asked[0], { filter: JSON.stringify([{ type: "string", column: "name", operator: "starts with", value: "guillaume/" }]), limit: 1 })
  await assert.rejects(() => provider.countPromptsUnder("ceremony", ""), /prefix/)

  const silent = new LangfuseProvider({ env, clientFactory: () => ({ api: { prompts: { list: async () => ({ data: [] }) } } }) })
  await assert.rejects(() => silent.countPromptsUnder("ceremony", "guillaume/"), /did not say/)
  const down = new LangfuseProvider({ env, clientFactory: () => ({ api: { prompts: { list: async () => { throw new Error("503") } } } }) })
  await assert.rejects(() => down.countPromptsUnder("ceremony", "guillaume/"), /503/)
  await assert.rejects(() => provider.countPromptsUnder("eng", "guillaume/"), /no Langfuse keys/)
})
