/**
 * Unit test for components/pde-workbench/from-api.ts — the mapper that turns
 * a `PdeDetailResponse` (GET /api/pde/<uuid>) into the workbench's `Pde` /
 * `PdeStore` shapes.
 *
 * The fixture is a real `miaco decompose run` folder from chronicle episode
 * 044 (pde-*.json + meta.json), assembled into the detail-response shape the
 * API returns. The mapper has only `import type` statements, so node's type
 * stripping loads it directly.
 *
 *   node --test tests/pde-workbench-from-api.test.mjs
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"

const FIXTURE_DIR =
  "/srv/miadi/episodes/miadi-chronicle/2026-06-10-episode-044-teaching-academic-foundations-of-miaco/.pde/2606101709--a9a728ee-505f-4ceb-ba49-50a2c3a16e3d"
const UUID = "a9a728ee-505f-4ceb-ba49-50a2c3a16e3d"
const PDE_JSON = `${FIXTURE_DIR}/pde-${UUID}.json`
const META_JSON = `${FIXTURE_DIR}/meta.json`

const fixturePresent = existsSync(PDE_JSON) && existsSync(META_JSON)
const skip = fixturePresent
  ? false
  : `episode-044 fixture not on this host (${PDE_JSON}); nothing to map`

function loadDetail() {
  const stored = JSON.parse(readFileSync(PDE_JSON, "utf8"))
  const meta = JSON.parse(readFileSync(META_JSON, "utf8"))
  /** @type {import("../lib/pde-types").PdeDetailResponse} */
  return {
    eventType: "pde_decomposition",
    eventId: stored.id,
    timestamp: stored.timestamp,
    decomposition: stored,
    workdir: FIXTURE_DIR,
    processedAt: stored.timestamp,
    workflow: "fs",
    validation: null,
    source: "fs",
    folderPath: FIXTURE_DIR,
    meta,
  }
}

const mod = await import(new URL("../components/pde-workbench/from-api.ts", import.meta.url))
const { pdeFromDetail, storeFromDetails } = mod

test("pdeFromDetail maps the episode-044 record onto the workbench Pde shape", { skip }, () => {
  const pde = pdeFromDetail(loadDetail())

  assert.equal(pde.uuid, UUID)
  assert.ok(pde.title.startsWith("teach "), `title starts with "teach ": ${pde.title}`)
  assert.ok(pde.title.length <= 90, `title is at most 90 chars: ${pde.title.length}`)
  assert.equal(pde.kind, "milestone")
  assert.equal(pde.parent, null)
  assert.equal(pde.folder, FIXTURE_DIR)
  assert.equal(pde.meta.schema_version, 6)
  assert.equal(pde.meta.engine, "copilot")
  assert.equal(pde.meta.session_id, "47507c84-cc81-46cf-8dfe-c3b55924f091")
  assert.equal(pde.decomposition.secondary_intents.length, 8)
  assert.ok(pde.decomposition.directions.east.count > 0, "east direction has items")
  assert.equal(pde.decomposition.directions.east.ceremony, "vision_inquiry")
  assert.equal(pde.decomposition.action_stack.length, 8)
  assert.ok(pde.decomposition.action_stack.every((a) => a.id && a.facet), "action items carry id + facet")
  assert.equal(pde.decomposition.ambiguities.length, 5)
  assert.deepEqual(pde.steers, [])
  assert.equal(pde.clarifications, null)
})

test("storeFromDetails keys by uuid and lists the parentless record as the first root", { skip }, () => {
  const detail = loadDetail()
  const store = storeFromDetails([detail])

  assert.deepEqual(Object.keys(store.pdes), [UUID])
  assert.equal(store.rootIds[0], UUID)
})

test("storeFromDetails attaches a child to a present parent and orders roots newest first", { skip }, () => {
  const parent = loadDetail()
  const child = structuredClone(parent)
  child.decomposition.id = "11111111-2222-4333-8444-555555555555"
  child.decomposition.timestamp = "2026-06-11T00:00:00.000Z"
  child.meta = { ...child.meta, parent_pde_id: UUID, child_kind: "issue", children: [] }
  const orphan = structuredClone(parent)
  orphan.decomposition.id = "99999999-2222-4333-8444-555555555555"
  orphan.decomposition.timestamp = "2026-07-01T00:00:00.000Z"
  orphan.meta = { ...orphan.meta, parent_pde_id: "not-in-this-set" }

  const store = storeFromDetails([parent, child, orphan])

  assert.equal(store.pdes[child.decomposition.id].kind, "issue")
  assert.deepEqual(store.pdes[UUID].children, [child.decomposition.id])
  assert.deepEqual(store.rootIds, [orphan.decomposition.id, UUID])
})

test("pdeFromDetail tolerates a record with no meta and empty result arrays", () => {
  const pde = pdeFromDetail({
    eventType: "pde_decomposition",
    eventId: "e1",
    timestamp: "2026-01-01T00:00:00.000Z",
    decomposition: {
      id: "abc",
      timestamp: "2026-01-01T00:00:00.000Z",
      prompt: "p",
      result: { primary: { action: "do", target: "x", urgency: "session", confidence: 1 } },
      options: { extractImplicit: true, mapDependencies: true },
    },
    workdir: "/w",
    processedAt: "2026-01-01T00:00:00.000Z",
    workflow: "redis",
    validation: null,
    source: "redis",
  })
  assert.equal(pde.uuid, "abc")
  assert.equal(pde.folder, "/w")
  assert.equal(pde.kind, "milestone")
  assert.equal(pde.meta.schema_version, 0)
  assert.deepEqual(pde.meta.provenance, {})
  assert.equal(pde.decomposition.directions.north.count, 0)
  assert.deepEqual(pde.decomposition.secondary_intents, [])
})
