import assert from "node:assert/strict"
import test from "node:test"
import { createTracingService } from "@miadi/tracing"
import { LANGFUSE_KEY_SUFFIXES, LangfuseProvider, langfuseDomainKeys, langfuseUiUrl } from "../dist/index.js"

const TRACE = "94e83f1094c14cc1aeaf3d3b2d94e120"
const env = {
  CEREMONY_LANGFUSE_PUBLIC_KEY: "pk-ceremony",
  CEREMONY_LANGFUSE_SECRET_KEY: "sk-ceremony",
  CEREMONY_LANGFUSE_BASE_URL: "https://cloud.langfuse.com/",
  STORY_LANGFUSE_PUBLIC_KEY: "pk-story",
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
        getMany: async (request) =>
          request?.traceId === TRACE || !request?.traceId
            ? {
                data: [
                  { id: "o1", traceId: TRACE, traceName: "Miadi Episode 120 | branching", sessionId: "s1", startTime: "2026-10-10T11:42:00.000Z", parentObservationId: null, isRootObservation: true, type: "SPAN", name: "root" },
                  { id: "o2", traceId: TRACE, startTime: "2026-10-10T11:43:00.000Z", parentObservationId: "o1", type: "GENERATION", name: "voice layer" },
                  { id: "o3", traceId: TRACE, startTime: "2026-10-10T11:44:00.000Z", parentObservationId: "o1", type: "SPAN", name: "jev" },
                ],
                meta: {},
              }
            : { data: [], meta: {} },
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
      sessions: { get: async (id) => ({ id, createdAt: "2026-10-10T00:00:00Z", traces: [{}, {}] }) },
      datasets: { list: async () => ({ data: [{ id: "ds1", name: "miadi-packages-planning-260823", description: "Planning new packages for Miadi" }] }) },
      scoreConfigs: { get: async () => ({ data: [] }) },
    },
  }
}

test("keys are read per domain from <DOMAIN>_LANGFUSE_*, and a domain missing a key is not configured", () => {
  assert.deepEqual([...LANGFUSE_KEY_SUFFIXES], ["LANGFUSE_PUBLIC_KEY", "LANGFUSE_SECRET_KEY", "LANGFUSE_BASE_URL"])
  assert.deepEqual(langfuseDomainKeys("ceremony", env), { publicKey: "pk-ceremony", secretKey: "sk-ceremony", baseUrl: "https://cloud.langfuse.com" })
  assert.equal(langfuseDomainKeys("story", env), null, "story has a public key and no secret key")
  assert.equal(langfuseDomainKeys("eng", env), null)
  const provider = new LangfuseProvider({ env })
  assert.deepEqual(provider.keyNames("eng"), ["ENG_LANGFUSE_PUBLIC_KEY", "ENG_LANGFUSE_SECRET_KEY", "ENG_LANGFUSE_BASE_URL"])
  assert.equal(provider.configured("ceremony"), true)
  assert.equal(provider.configured("story"), false)
})

test("pages are built from the base URL and the project, per resource", () => {
  const ref = (resource, id, version) => ({ domain: "ceremony", resource, id, ...(version ? { version } : {}) })
  assert.equal(langfuseUiUrl("https://cloud.langfuse.com/", "p1", ref("trace", TRACE)), `https://cloud.langfuse.com/project/p1/traces/${TRACE}`)
  assert.equal(langfuseUiUrl("https://cloud.langfuse.com", "p1", ref("prompt", "a-prompt", 2)), "https://cloud.langfuse.com/project/p1/prompts/a-prompt?version=2")
  assert.equal(langfuseUiUrl("https://cloud.langfuse.com", "p1", ref("session", "s 1")), "https://cloud.langfuse.com/project/p1/sessions/s%201")
  assert.equal(langfuseUiUrl("https://cloud.langfuse.com", "p1", ref("score-config", "c")), "https://cloud.langfuse.com/project/p1/settings/scores")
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
  assert.equal((await service.describe("miadi-tracing:ceremony/session/s1")).observations, 2)
  assert.equal((await service.describe("miadi-tracing:ceremony/dataset/miadi-packages-planning-260823")).name, "miadi-packages-planning-260823")
  assert.deepEqual(log, ["pk-ceremony"], "one client, built once, from the ceremony keys")
  assert.equal(JSON.stringify(trace).includes("sk-ceremony"), false)
})
