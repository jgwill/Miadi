/**
 * A place only for writing (Episode 567, rispecs/writing-subdomain; jgwill/Miadi#780).
 * Pure tests of lib/writing-host.mjs and of next.config.mjs, the rules run through Next's
 * own path matcher, the way its router runs them. The live walk is
 * .mia/authors-desk-mvp-261016/walk-writing-host.mjs.
 *
 *   node tests/writing-host.test.mjs
 */

import { createRequire } from "node:module"
import { readFileSync } from "node:fs"
import assert from "node:assert/strict"
import {
  factoryOrigin,
  isWritingHost,
  lastOpenedDeskIn,
  writingHostName,
  writingHostRedirects,
  writingHostRewrites,
} from "../lib/writing-host.mjs"
import { chapterRewrites } from "../lib/chapter-address.mjs"
import { mediaDoorRewrites } from "../lib/media-door.mjs"

const require = createRequire(import.meta.url)
const { pathToRegexp } = require("next/dist/compiled/path-to-regexp")

let passed = 0
async function test(name, fn) {
  await fn()
  passed++
  console.log(`  ✓ ${name}`)
}

const SET = { MIADI_WRITING_HOST: "write.example.org" }
const UNSET = {}

// As Next compiles a route's source: strict, case-insensitive, `/` as the delimiter.
const matches = (source, path) => pathToRegexp(source, [], { strict: true, sensitive: false, delimiter: "/" }).test(path)

/** Where a path goes on the writing host: "landing", "refused", or "reached". */
function onTheHost(path) {
  const [landing, refusal] = writingHostRewrites(SET)
  if (path === "/" && matches(landing.source, path)) return "landing"
  return matches(refusal.source, path) ? "refused" : "reached"
}

await test("unset: the host does not exist, for any spelling of nothing", () => {
  for (const env of [UNSET, { MIADI_WRITING_HOST: "" }, { MIADI_WRITING_HOST: "   " }]) {
    assert.equal(writingHostName(env), null)
    assert.deepEqual(writingHostRewrites(env), [])
    assert.deepEqual(writingHostRedirects(env), [])
    for (const host of ["write.example.org", "miadi.sanctuaireagentique.com", "127.0.0.1:3335", "", null, undefined]) {
      assert.equal(isWritingHost(host, env), false)
    }
  }
})

await test("unset: next.config.mjs has the site's own rules, and none for a host", async () => {
  const saved = process.env.MIADI_WRITING_HOST
  delete process.env.MIADI_WRITING_HOST
  const config = (await import("../next.config.mjs")).default
  assert.deepEqual(await config.rewrites(), { beforeFiles: mediaDoorRewrites(), afterFiles: chapterRewrites(), fallback: [] })
  assert.deepEqual(await config.redirects(), [
    { source: "/docs/kids/three-universes", destination: "/docs/kids/three-perspectives", permanent: true },
  ])
  // The middleware stays as it was: its matcher skips /api, so no request body is buffered.
  assert.match(readFileSync(new URL("../middleware.ts", import.meta.url), "utf8"), /\(\?!api\|_next\|_static\|_vercel\|favicon\.ico\|robots\.txt\)/)
  if (saved !== undefined) process.env.MIADI_WRITING_HOST = saved
})

await test("unset: the layout reads no header, and the landing is no page", () => {
  const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8")
  assert.match(layout, /process\.env\.MIADI_WRITING_HOST \? isWritingHost\(\(await headers\(\)\)\.get\("host"\)\) : false/)
  const landing = readFileSync(new URL("../app/ncp/desk/page.tsx", import.meta.url), "utf8")
  assert.match(landing, /if \(!isWritingHost\(head\.get\("host"\)\)\) notFound\(\)/)
  // and notFound() comes before anything is read about the caller
  assert.ok(landing.indexOf("notFound()") < landing.indexOf("deskCaller(new Request"))
})

await test("set: only that host counts, whatever its port or case", () => {
  assert.equal(isWritingHost("write.example.org", SET), true)
  assert.equal(isWritingHost("WRITE.example.ORG:443", SET), true)
  assert.equal(isWritingHost("miadi.sanctuaireagentique.com", SET), false)
  assert.equal(isWritingHost("xwrite.example.org", SET), false)
  assert.equal(isWritingHost("write.example.org.evil.test", SET), false)
  assert.equal(isWritingHost(null, SET), false)
})

await test("set: every rule asks for that host, its dots read as dots", () => {
  for (const rule of [...writingHostRewrites(SET), ...writingHostRedirects(SET)]) {
    assert.deepEqual(rule.has, [{ type: "host", value: "write\\.example\\.org" }])
    // Next anchors the value (matchHas): ^value$
    const anchored = new RegExp(`^${rule.has[0].value}$`)
    assert.ok(anchored.test("write.example.org"))
    assert.ok(!anchored.test("writeXexample.org"))
    assert.ok(!anchored.test("write.example.org.evil.test"))
  }
})

await test("S1: / goes to the landing", () => {
  const [landing] = writingHostRewrites(SET)
  assert.equal(landing.source, "/")
  assert.equal(landing.destination, "/ncp/desk")
  assert.equal(onTheHost("/"), "landing")
})

await test("S1: the desk's pages, sign-in and the doors they call are reached", () => {
  for (const path of [
    "/ncp/desk",
    "/ncp/desk/560",
    "/ncp/desk/2026-10-20-episode-560-the-author-s-desk-receives-what-the-ceremonies-made",
    "/me",
    "/api/ncp/desk/560",
    "/api/ncp/desk/560/latest",
    "/api/ncp/desk/560/proposals",
    "/api/ncp/desk/560/proposals/revise",
    "/api/ncp/desk/560/threads",
    "/api/ncp/desk/560/pages/abc",
    "/api/ncp/session",
    "/api/identity/me",
    "/api/identity/login",
    "/api/identity/tokens",
    "/_next/static/chunks/main.js",
    "/_next/image",
    "/icon.svg",
    "/icon-dark-32x32.png",
    "/apple-icon.png",
    "/favicon.ico",
    "/robots.txt",
  ]) {
    assert.equal(onTheHost(path), "reached", path)
  }
})

await test("S1 and S6: every other page and door answers 404 there", () => {
  for (const path of [
    "/ncp",
    "/ncp/abc",
    "/ncp/deskish",
    "/chronicle",
    "/chronicle/2026-10-20-episode-560-the-author-s-desk-receives-what-the-ceremonies-made",
    "/chronicle/120/threads/PT3",
    "/ceremony/2391ad4f-6dbb-4823-bcda-a784c3dae857",
    "/circles",
    "/admin",
    "/tide",
    "/missions",
    "/docs",
    "/me/anything",
    "/register",
    // what waits on a person
    "/api/ncp/desk/560/pinned",
    "/api/chronicle/episodes/567/attention",
    "/api/chronicle/attention",
    "/api/tide/agents",
    "/api/tide/drafts",
    "/api/identity/people",
    "/api/circles",
    // Leaving a circle is the factory's act, not the writing host's (U28).
    "/api/circles/circle%3A1791110394383%3Ajj1ql8/members",
    "/api/ncp/desks",
    "/api/ncp/agent",
    "/api/voice/transcribe",
    "/apple-icon.png.exe",
  ]) {
    assert.equal(onTheHost(path), "refused", path)
  }
  const [, refusal] = writingHostRewrites(SET)
  assert.equal(refusal.destination, "/writing-host/not-on-this-host")
})

await test("S1: no page answers the path a refusal rewrites to", () => {
  assert.throws(() => readFileSync(new URL("../app/writing-host/not-on-this-host/page.tsx", import.meta.url)))
  assert.throws(() => readFileSync(new URL("../app/writing-host/page.tsx", import.meta.url)))
})

await test("a citation's door answers at the factory, on that host only", () => {
  const [door] = writingHostRedirects(SET)
  assert.equal(door.source, "/api/chronicle/open")
  assert.equal(door.destination, "https://miadi.sanctuaireagentique.com/api/chronicle/open?from=writing-host")
  assert.equal(door.permanent, false)
  assert.equal(writingHostRedirects({ ...SET, MIADI_PUBLIC_URL: "https://factory.example.org/" })[0].destination, "https://factory.example.org/api/chronicle/open?from=writing-host")
})

await test("the factory's origin never is the writing host", () => {
  assert.equal(factoryOrigin(UNSET), "https://miadi.sanctuaireagentique.com")
  assert.equal(factoryOrigin({ ...SET, MIADI_PUBLIC_URL: "https://write.example.org" }), "https://miadi.sanctuaireagentique.com")
  assert.equal(factoryOrigin({ ...SET, MIADI_PUBLIC_URL: "not a url" }), "https://miadi.sanctuaireagentique.com")
})

await test("S2: the desk opened last, read from the state the Latest panel keeps", () => {
  const key = "person-node-human-1"
  const seen = {
    [`ep-560|${key}`]: { last: "2026-11-01T10:00:00.000Z", before: "2026-10-31T10:00:00.000Z" },
    [`ep-57|${key}`]: { last: "2026-11-05T10:00:00.000Z", before: null },
    [`ep-120|${key}`]: "2026-10-21T18:31:19.471Z", // an older entry, a bare time
    "ep-999|person-node-human-2": { last: "2026-12-01T10:00:00.000Z", before: null }, // another author
    [`ep-888|x${key}`]: { last: "2026-12-02T10:00:00.000Z", before: null }, // a key that ends the same way
    [`ep-777|${key}`]: { last: "not a time", before: null },
  }
  assert.equal(lastOpenedDeskIn(seen, key), "ep-57")
  assert.equal(lastOpenedDeskIn({ [`ep-120|${key}`]: "2026-10-21T18:31:19.471Z" }, key), "ep-120")
  assert.equal(lastOpenedDeskIn({}, key), null)
  assert.equal(lastOpenedDeskIn(seen, "person-nobody"), null)
})

await test("S2: a folder holding the separator still names its episode", () => {
  assert.equal(lastOpenedDeskIn({ "a|b|person-1": { last: "2026-11-05T10:00:00.000Z" } }, "person-1"), "a|b")
})

await test("unset: the 404 page reads no header, and the door's new page needs its marker", () => {
  const notFound = readFileSync(new URL("../app/not-found.tsx", import.meta.url), "utf8")
  assert.match(notFound, /process\.env\.MIADI_WRITING_HOST \? isWritingHost\(\(await headers\(\)\)\.get\('host'\)\) : false/)
  const door = readFileSync(new URL("../app/api/chronicle/open/route.ts", import.meta.url), "utf8")
  assert.match(door, /searchParams\.get\("from"\) !== FROM_WRITING_HOST \|\| \(await requestIsSignedIn\(request\)\)\) return null/)
})

await test("S4 and S6: on that host the desk has no portal link and no Pinned panel", () => {
  const client = readFileSync(new URL("../app/ncp/desk/[episode]/desk-client.tsx", import.meta.url), "utf8")
  assert.match(client, /\{!onWritingHost && <PinnedPanel /)
  assert.match(client, /\{!onWritingHost && \(\s*<Link href="\/ncp"/)
  const chrome = readFileSync(new URL("../components/site-chrome.tsx", import.meta.url), "utf8")
  assert.match(chrome, /factoryOrigin === null && <SiteNav/)
  // Nothing at the desk reads what waits on a person.
  for (const file of ["desk-client.tsx", "memory-panel.tsx", "story-threads.tsx", "pinned-panel.tsx", "works.tsx", "translated.tsx", "desk-voice.tsx"]) {
    const source = readFileSync(new URL(`../app/ncp/desk/[episode]/${file}`, import.meta.url), "utf8")
    assert.doesNotMatch(source, /ChronicleAttention|EpisodeAttention|\/attention|\/api\/tide|Rulings/, file)
  }
})

console.log(`\n${passed} tests passed`)
