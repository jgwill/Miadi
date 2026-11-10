/**
 * GET /api/repositories and GET /api/repositories/{owner}/{name}: a repository's
 * mapping rows beside the sessions that worked in it (P4 of the repository
 * mapping, jgwill/medicine-wheel rispecs/developer-suite/repository-mapping/).
 *
 *   node --experimental-transform-types --test tests/repositories-route.test.mjs
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks()

const WRITER = "test-writer-token-jgwill-miadi-repositories-writer"
const READER = "test-reader-token-jgwill-miadi-repositories-reader"
const attribution = { statedBy: "claude-opus-5-5", statedAt: "2026-10-18T22:00:00Z", grounding: ["README.md"], revision: "pending" }

let root
let collection
let one
let lineage
let capabilities
let impact
let capability
let capabilityInfo

before(async () => {
  root = mkdtempSync(join(tmpdir(), "miadi-repositories-route-"))
  // A hub clone holding a meta mapping with one repository.
  const hub = join(root, "jgwill")
  const mapping = join(hub, ".miadi", "repository-mapping")
  mkdirSync(mapping, { recursive: true })
  writeFileSync(join(mapping, "manifest.json"), JSON.stringify({ schema: "medicine-wheel/repository-mapping", version: 1, owner: "jgwill", hub: "jgwill/jgwill", kind: "meta" }))
  writeFileSync(
    join(mapping, "repositories.jsonl"),
    JSON.stringify({ nodeId: "repository:jgwill/Miadi", origin: "own", lifecycle: "maintained", purpose: "The Miadi platform.", status: "clear", fields: [], prototypes: [], ...attribution }) + "\n",
  )
  // Two records naming jgwill/Miadi (one in another case), one naming a repository no hub maps.
  const inventory = join(root, "inventory")
  mkdirSync(inventory)
  const record = (id, body) => writeFileSync(join(inventory, `${id}.json`), JSON.stringify({ session_id: id, ...body }))
  record("s1", {
    tmux_session_name: "review-261019",
    repo: "jgwill/miadi",
    date: "2026-10-19",
    status: "in_progress",
    team_fit: { team: { id: "T6" } },
    disposition: { proposed: "c", decided: null },
    links: { trace: [{ ref: "jgwill/Miadi@b746c9a4" }, { ref: "jgwill/miadi-orchestration-kit@e43b9b0" }] },
    capabilities: [{ capability: "miadi-capability://jgwill/Miadi/package/@miadi/inquiry-weave", relation: "revises", version: "0.18.13", evidence: ["jgwill/Miadi@b746c9a4"] }],
  })
  record("s2", { tmux_session_name: "older", repo: "JGWILL/Miadi", date: "2026-10-01", team: "T3" })
  record("s3", { tmux_session_name: "episodes", repo: "jgwill/episodes", date: "2026-10-18" })

  process.env.MIADI_API_TOKEN_WRITER = WRITER
  process.env.MIADI_API_TOKEN_READER = READER
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  delete process.env.MIADI_TRUST_TAILNET_SERVICE
  process.env.MIADI_REPOSITORY_MAPPING_HUB = hub
  process.env.MIADI_SESSION_INVENTORY_DIR = inventory
  collection = await importRoute("app/api/repositories/route.ts")
  one = await importRoute("app/api/repositories/[owner]/[name]/route.ts")
  lineage = await importRoute("app/api/repositories/lineage/route.ts")
  capabilities = await importRoute("app/api/repositories/capabilities/route.ts")
  impact = await importRoute("app/api/repositories/impact/route.ts")
  capability = await importRoute("app/api/repositories/capability/route.ts")
  capabilityInfo = await importRoute("lib/capability-info.ts")
})

after(() => {
  if (root) rmSync(root, { recursive: true, force: true })
})

const req = (path, token = WRITER) =>
  new Request(`http://localhost:3335${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {} })
const ctx = (owner, name) => ({ params: Promise.resolve({ owner, name }) })

test("a reader who may not write sees no sessions", async () => {
  assert.equal((await collection.GET(req("/api/repositories", null))).status >= 401, true)
  assert.equal((await one.GET(req("/api/repositories/jgwill/Miadi", null), ctx("jgwill", "Miadi"))).status >= 401, true)
})

test("the listing holds the mapped repository and the one only a record names", async () => {
  const res = await collection.GET(req("/api/repositories"))
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.equal(body.hub.state, "read")
  assert.deepEqual(
    body.repositories.map((r) => [`${r.owner}/${r.name}`, r.sessions, r.mapped]),
    [
      ["jgwill/Miadi", 2, true],
      ["jgwill/episodes", 1, false],
      ["jgwill/miadi-orchestration-kit", 1, false],
      ["avadisabelle/coaia-narrative", 0, false],
      ["jgwill/coaiajs", 0, false],
      ["jgwill/medicine-wheel", 0, false],
    ],
  )
})

test("one repository: its row, its git reading, and its sessions newest first, matched case-folded", async () => {
  const res = await one.GET(req("/api/repositories/JGWill/miadi"), ctx("JGWill", "miadi"))
  assert.equal(res.status, 200)
  const { repository } = await res.json()
  assert.equal(repository.nodeId, "repository:jgwill/Miadi")
  assert.equal(repository.repository.lifecycle, "maintained")
  assert.equal(repository.reading.drift, "unobserved")
  assert.deepEqual(repository.sessions.map((s) => [s.session_id, s.team]), [["s1", "T6"], ["s2", "T3"]])
  assert.deepEqual(repository.sessions[0].disposition, { proposed: "c" })
})

test("a repository no hub maps says so, and one nobody names is 404", async () => {
  const episodes = await (await one.GET(req("/api/repositories/jgwill/episodes"), ctx("jgwill", "episodes"))).json()
  assert.equal(episodes.repository.mapped, false)
  assert.equal(episodes.repository.sessions.length, 1)
  const missing = await one.GET(req("/api/repositories/jgwill/nowhere"), ctx("jgwill", "nowhere"))
  assert.equal(missing.status, 404)
  assert.equal((await missing.json()).error, "not_found")
})

test("what did the medicine wheel learn from: the lineage route answers, and the repository view carries it", async () => {
  const res = await lineage.GET(req("/api/repositories/lineage?repository=jgwill/medicine-wheel"))
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.deepEqual(body.lineage.learned_from.map((l) => l.repository), ["repository:avadisabelle/coaia-narrative", "repository:jgwill/coaiajs"])
  const all = await (await lineage.GET(req("/api/repositories/lineage"))).json()
  assert.equal(all.graph.edges.length, 3)
  assert.equal(all.graph.edges.every((e) => e.type === "learned-from"), true)
  const wheel = await (await one.GET(req("/api/repositories/jgwill/medicine-wheel"), ctx("jgwill", "medicine-wheel"))).json()
  assert.equal(wheel.repository.lineage.learned_from.length, 2)
  assert.equal(wheel.repository.mapped, false)
})

test("what does the medicine wheel provide: capability nodes, each with a provides edge, and the repository view lists them", async () => {
  const res = await capabilities.GET(req("/api/repositories/capabilities?repository=jgwill/medicine-wheel"))
  assert.equal(res.status, 200)
  const body = await res.json()
  const ids = body.capabilities.map((c) => c.nodeId)
  assert.ok(ids.includes("capability:package-medicine-wheel-app"))
  assert.ok(ids.includes("capability:cli-mw-repomap"))
  assert.equal(body.provides.length, body.capabilities.length)
  assert.equal(body.provides.every((e) => e.from === "repository:jgwill/medicine-wheel" && e.type === "provides"), true)
  const all = await (await capabilities.GET(req("/api/repositories/capabilities"))).json()
  assert.ok(all.capabilities.length > body.capabilities.length)
  for (const r of ["jgwill/Miadi", "avadisabelle/coaia-narrative", "jgwill/coaiajs"]) {
    const one = await (await capabilities.GET(req(`/api/repositories/capabilities?repository=${r}`))).json()
    assert.ok(one.capabilities.length > 0, r)
  }
  const wheel = await (await one.GET(req("/api/repositories/jgwill/medicine-wheel"), ctx("jgwill", "medicine-wheel"))).json()
  assert.equal(wheel.repository.capabilities.length, body.capabilities.length)
})

test("impact: what a minor bump of hooks-interpreter asks of its consumers; a package the scan never read is 404", async () => {
  const res = await impact.GET(req("/api/repositories/impact?package=@miadi/hooks-interpreter&bump=minor"))
  assert.equal(res.status, 200)
  const { impact: answer } = await res.json()
  assert.equal(answer.bump.level, "minor")
  const mapper = answer.consumers.find((c) => c.name === "@miadi/relational-git-repository-mapper")
  assert.equal(mapper.depth, 1)
  assert.match(mapper.action, /release .* again/)
  assert.equal((await impact.GET(req("/api/repositories/impact?package=@miadi/nobody"))).status, 404)
  assert.equal((await impact.GET(req("/api/repositories/impact?package=@miadi/hooks-interpreter&bump=huge"))).status, 400)
})

test("a repository on this host's git server has no GitHub link, and says where it lives", async () => {
  const body = await (await one.GET(req("/api/repositories/jgwill/episodes"), ctx("jgwill", "episodes"))).json()
  assert.equal(body.repository.url, undefined)
  assert.equal(body.repository.where.host, "host-git")
  const listing = await (await collection.GET(req("/api/repositories"))).json()
  assert.equal(listing.repositories.find((r) => r.name === "episodes").host, "host-git")
  assert.deepEqual(listing.missing, [])
})

test("a capability address answers its record: a skill read from cli/skills.ts, a package with what consumes it (Episode 568)", async () => {
  const skill = "miadi-capability://jgwill/medicine-wheel/skill/fire-keeper-check"
  assert.equal((await capability.GET(req(`/api/repositories/capability?address=${encodeURIComponent(skill)}`, null))).status >= 401, true, "the registry is read tier")
  const res = await capability.GET(req(`/api/repositories/capability?address=${encodeURIComponent(skill)}`))
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.equal(body.capability.address, skill)
  assert.equal(body.page, "/capabilities/jgwill/medicine-wheel/skill/fire-keeper-check")
  assert.match(body.capability.grounding[0], /cli\/skills\.ts$/)

  const pkg = await (await capability.GET(req(`/api/repositories/capability?address=${encodeURIComponent("miadi-capability:jgwill/Miadi/package/@miadi/inquiry-weave")}`))).json()
  assert.equal(pkg.impact.package.name, "@miadi/inquiry-weave")
  assert.ok(pkg.related.some((r) => r.relation === "ships" && r.address === "miadi-capability://jgwill/Miadi/cli/inquiry-weave"))
  assert.ok(pkg.impact.consumers.some((c) => c.name === "@miadi/reference-ui"))

  assert.equal((await capability.GET(req(`/api/repositories/capability?address=${encodeURIComponent("miadi-capability:jgwill/medicine-wheel/skill/no-such-skill")}`))).status, 404)
  assert.equal((await capability.GET(req("/api/repositories/capability?address=miadi-prototype:x"))).status, 400)
})

test("what the resolve and open doors answer for a capability: whether it exists and its page for anyone, its statement and version for a reader", () => {
  const { capabilityInfoOf } = capabilityInfo
  const parse = (uri) => {
    const m = /^miadi-capability:(?:\/\/)?([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/.exec(uri)
    return { owner: m[1], repo: m[2], kind: m[3], name: m[4], id: `${m[1]}/${m[2]}/${m[3]}/${m[4]}` }
  }
  const skill = parse("miadi-capability:jgwill/medicine-wheel/skill/fire-keeper-check")
  const anyone = capabilityInfoOf(skill)
  assert.deepEqual([anyone.kind, anyone.id, anyone.exists, anyone.route], ["capability", "jgwill/medicine-wheel/skill/fire-keeper-check", true, "/capabilities/jgwill/medicine-wheel/skill/fire-keeper-check"])
  assert.equal(anyone.statement, undefined)
  assert.match(capabilityInfoOf(skill, { detail: true }).statement, /Fire Keeper/)
  const pkg = capabilityInfoOf(parse("miadi-capability:jgwill/Miadi/package/@miadi/inquiry-weave"), { detail: true })
  assert.equal(pkg.route, "/capabilities/jgwill/Miadi/package/%40miadi/inquiry-weave")
  assert.match(pkg.release, /^\d+\.\d+\.\d+/)
  assert.deepEqual(capabilityInfoOf(parse("miadi-capability:jgwill/medicine-wheel/cli/nothing")), { kind: "capability", id: "jgwill/medicine-wheel/cli/nothing", exists: false })
})

test("the episodes holding a capability are read from the chronicle's manifests, one per episode and version (Episode 568, P12)", () => {
  const chronicle = join(root, "chronicle")
  const vessel = join(chronicle, "2026-11-01-episode-568-what-each-repository-provides")
  mkdirSync(vessel, { recursive: true })
  writeFileSync(
    join(vessel, "episode.yaml"),
    [
      "episode: 568",
      "capabilities:",
      "  - capability: 'miadi-capability:jgwill/Miadi/package/@miadi/relational-git-repository-mapper'",
      "    relation: 'revises'",
      "    version: '0.5.0'",
      "    evidence:",
      "      - 'jgwill/Miadi#901'",
      "  - capability: 'miadi-capability://jgwill/Miadi/package/@miadi/relational-git-repository-mapper'",
      "    relation: 'revises'",
      "    version: '0.5.1'",
      "",
    ].join("\n"),
  )
  mkdirSync(join(chronicle, "2026-10-01-episode-550-nothing"), { recursive: true })
  writeFileSync(join(chronicle, "2026-10-01-episode-550-nothing", "episode.yaml"), "episode: 550\n")
  const saved = process.env.MIADI_CHRONICLE_ROOT
  process.env.MIADI_CHRONICLE_ROOT = chronicle
  try {
    const held = capabilityInfo.capabilityHoldersOf("miadi-capability:jgwill/Miadi/package/@miadi/relational-git-repository-mapper")
    assert.deepEqual(
      held.map((h) => [h.number, h.relation, h.version, h.evidence ?? null]),
      [
        [568, "revises", "0.5.0", ["jgwill/Miadi#901"]],
        [568, "revises", "0.5.1", null],
      ],
    )
    assert.deepEqual(capabilityInfo.capabilityHoldersOf("miadi-capability:jgwill/medicine-wheel/cli/mw"), [])
  } finally {
    if (saved === undefined) delete process.env.MIADI_CHRONICLE_ROOT
    else process.env.MIADI_CHRONICLE_ROOT = saved
  }
})

test("a session that committed to another repository is listed there too, and a capability names its sessions to the write tier only (jgwill/Miadi#993)", async () => {
  const kit = await (await one.GET(req("/api/repositories/jgwill/miadi-orchestration-kit"), ctx("jgwill", "miadi-orchestration-kit"))).json()
  assert.deepEqual(kit.repository.sessions.map((s) => [s.session_id, s.commits]), [["s1", ["e43b9b0"]]])
  const address = encodeURIComponent("miadi-capability://jgwill/Miadi/package/@miadi/inquiry-weave")
  const writer = await (await capability.GET(req(`/api/repositories/capability?address=${address}`))).json()
  assert.deepEqual(writer.sessions.map((s) => [s.session_id, s.entries]), [["s1", [{ relation: "revises", version: "0.18.13", evidence: ["jgwill/Miadi@b746c9a4"] }]]])
  const reader = await capability.GET(req(`/api/repositories/capability?address=${address}`, READER))
  assert.equal(reader.status, 200)
  assert.equal("sessions" in (await reader.json()), false, "session data stays with the write tier")
})
