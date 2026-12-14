// readTrace reads every page of a trace (jgwill/Miadi#1290). Offline: the provider is a fake fetch that
// pages with `meta.cursor` and returns only the field groups requested (`updatedAt` only with
// `fields=time`, as the v2 docs say). Written by Nyro (A4) as finding F9 and reviewed twice by the
// Salix 590 seat; carried here from ~gmusic/.agents/briefs/a4-nairobi-miadi-llmops-261214/tools/.

import test from "node:test"
import assert from "node:assert/strict"
import { LangfuseWriter } from "../dist/writer.js"

const TRACE = "0123456789abcdef0123456789abcdef"
const env = { CEREMONY_LANGFUSE_PUBLIC_KEY: "public-test", CEREMONY_LANGFUSE_SECRET_KEY: "secret-test", CEREMONY_LANGFUSE_BASE_URL: "https://langfuse.invalid" }

const at = (m, s = 0) => new Date(Date.UTC(2026, 11, 14, 18, m, s)).toISOString()
// 60 children written twice (newer write listed first for odd ones), a root written twice on the
// last page, and two ids whose duplicates cannot be ordered: one without updatedAt on either row,
// one with the same updatedAt on both rows but different names.
function rows() {
  const out = []
  for (let i = 59; i >= 0; i--) {
    const writes = [1, 2].map((w) => ({ id: `obs${i}`, traceId: TRACE, name: `obs ${i} write ${w}`, type: "SPAN", parentObservationId: "root",
      startTime: new Date(Date.UTC(2026, 11, 14, 17, 0, i + 1)).toISOString(), updatedAt: at(w) }))
    out.push(...(i % 2 ? writes.reverse() : writes))
  }
  out.push({ id: "untimed", traceId: TRACE, name: "untimed write A", type: "EVENT", parentObservationId: "root", startTime: at(0, 30) },
           { id: "untimed", traceId: TRACE, name: "untimed write B", type: "EVENT", parentObservationId: "root", startTime: at(0, 30) },
           { id: "tied", traceId: TRACE, name: "tied write A", type: "EVENT", parentObservationId: "root", startTime: at(0, 31), updatedAt: at(5) },
           { id: "tied", traceId: TRACE, name: "tied write B", type: "EVENT", parentObservationId: "root", startTime: at(0, 31), updatedAt: at(5) })
  for (const w of [1, 2]) out.push({ id: "root", traceId: TRACE, name: `root write ${w}`, type: "AGENT", parentObservationId: null, startTime: "2026-12-14T17:00:00.000Z", updatedAt: at(w) })
  return out
}
const TIME_FIELDS = ["updatedAt", "createdAt", "completionStartTime"]

function fakeFetch({ failOnPage, pageSize } = {}) {
  const all = rows()
  const pages = []
  const fields = []
  const fetch = async (url) => {
    const u = new URL(url)
    if (u.pathname.endsWith("/v2/observations")) {
      const limit = pageSize ?? Number(u.searchParams.get("limit") ?? 50)
      const start = Number(u.searchParams.get("cursor") ?? 0)
      const groups = (u.searchParams.get("fields") ?? "core").split(",")
      pages.push(start / limit); fields.push(groups.join(","))
      if (failOnPage === start / limit) return new Response("upstream unavailable", { status: 503 })
      const data = all.slice(start, start + limit).map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => groups.includes("time") || !TIME_FIELDS.includes(k))))
      const next = start + limit < all.length ? String(start + limit) : undefined
      return Response.json({ data, meta: next ? { cursor: next } : {} })
    }
    if (u.pathname.endsWith("/scores")) return Response.json({ data: [] })
    return new Response("{}", { status: 404 })
  }
  return { fetch, pages, fields }
}
const read = (opts) => new LangfuseWriter({ env, ...opts }).readTrace("ceremony", TRACE)

test("readTrace reads every page, asks for `time`, and finds the root on the last page", async () => {
  const f = fakeFetch()
  const r = await read(f)
  assert.deepEqual(f.pages, [0, 1])
  assert.ok(f.fields.every((x) => x.split(",").includes("time")))
  assert.equal(r.observations.length, 63)
  assert.equal(r.observations.find((o) => o.id === "root")?.parentObservationId, null)
})

test("readTrace keeps the latest write by updatedAt, whatever the list order", async () => {
  const r = await read(fakeFetch())
  const timed = r.observations.filter((o) => o.id.startsWith("obs") || o.id === "root")
  assert.equal(new Set(r.observations.map((o) => o.id)).size, r.observations.length)
  assert.ok(timed.every((o) => o.name.endsWith("write 2")), timed.filter((o) => !o.name.endsWith("write 2")).map((o) => o.name).join(", "))
})

test("readTrace names the duplicates it cannot order instead of choosing one by list order", async () => {
  const r = await read(fakeFetch())
  assert.deepEqual(r.ambiguousObservationIds, ["tied", "untimed"])
})

test("an interrupted page is reported as an incomplete read, never a partial result", async () => {
  await assert.rejects(read(fakeFetch({ failOnPage: 1 })), /page 2 answered 503, the read is incomplete/)
})

test("a trace that fits one page is read in one request, with the same ids", async () => {
  const f = fakeFetch({ pageSize: 1000 })
  const r = await read(f)
  assert.deepEqual(f.pages, [0])
  assert.equal(r.observations.length, 63)
  assert.equal(r.ambiguousObservationIds?.length, 2)
})

test("a trace the provider does not hold reads as null, and has no ambiguous ids field when there are none", async () => {
  const none = { fetch: async (url) => (new URL(url).pathname.endsWith("/v2/observations") ? Response.json({ data: [], meta: {} }) : Response.json({ data: [] })) }
  assert.equal(await read(none), null)
  const one = { fetch: async (url) => (new URL(url).pathname.endsWith("/v2/observations")
    ? Response.json({ data: [{ id: "root", traceId: TRACE, name: "root", type: "AGENT", parentObservationId: null, updatedAt: at(1) }], meta: {} })
    : Response.json({ data: [] })) }
  const r = await read(one)
  assert.equal(r.observations.length, 1)
  assert.equal("ambiguousObservationIds" in r, false)
})
