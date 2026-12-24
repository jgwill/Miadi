/**
 * Where a companion's conversation can be carried (app/chronicle/lib/handoff.ts): the cockpit's pane
 * and the phone page, each with a QR code. Which companions run is tests/running-companions.test.mjs. Nothing here leaves the host: the phone-capture
 * service is a local stub.
 *
 * Node 24 strips the types of the imported .ts file; nothing is compiled.
 *
 *   node --test tests/chronicle-handoff.test.mjs
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { once } from "node:events"
import { cockpitBase, cockpitHref, phoneHref, qrDataUrl, seatSession } from "../app/chronicle/lib/handoff.ts"

const EPISODE = "2026-09-20-episode-339-handoff-fixture"
const SESSION = "episode-339-mia"
const TAILNET = { MIADI_TRUST_TAILNET_SERVICE: "miadi.tail3b11eb.ts.net" }

/** A phone-capture stub that answers `/api/handoff` with `body`. */
async function phoneService(body, status = 200) {
  const server = createServer((req, res) => {
    res.writeHead(status, { "content-type": "application/json" })
    res.end(JSON.stringify(body))
  })
  server.listen(0, "127.0.0.1")
  await once(server, "listening")
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() }
}

test("the cockpit is reached on the tailnet, else at the public base, else not at all", () => {
  assert.equal(cockpitBase(TAILNET), "https://miadi.tail3b11eb.ts.net")
  assert.equal(cockpitBase({ MIADI_URL_BASE: "https://miadi.example.com/" }), "https://miadi.example.com")
  assert.equal(cockpitBase({}), null)
  assert.equal(cockpitHref(SESSION, {}), null)
})

test("the cockpit link opens the seat's pane the way /tide does", () => {
  assert.equal(cockpitHref(SESSION, TAILNET), `https://miadi.tail3b11eb.ts.net/tide?mux=tmux&session=${SESSION}`)
})

test("the phone page is the plugin's address, and nothing when the plugin names none", async () => {
  const named = await phoneService({ success: true, episode: EPISODE, phone: { label: "Phone page", href: `https://gaia.example:8443/?episode=${EPISODE}` } })
  const loopback = await phoneService({ success: true, episode: EPISODE, phone: null, reason: "not https" })
  const refused = await phoneService({ success: false, error: "no such episode" }, 404)
  try {
    assert.equal(await phoneHref(EPISODE, { MIADI_PHONE_CAPTURE_URL: named.url }), `https://gaia.example:8443/?episode=${EPISODE}`)
    assert.equal(await phoneHref(EPISODE, { MIADI_PHONE_CAPTURE_URL: loopback.url }), null)
    assert.equal(await phoneHref(EPISODE, { MIADI_PHONE_CAPTURE_URL: refused.url }), null)
  } finally {
    named.close()
    loopback.close()
    refused.close()
  }
})

test("a phone-capture service that does not answer names no phone page", async () => {
  assert.equal(await phoneHref(EPISODE, { MIADI_PHONE_CAPTURE_URL: "http://127.0.0.1:9" }), null)
})

test("a QR code is an SVG image of the link, dark on white", async () => {
  const href = `https://miadi.tail3b11eb.ts.net/tide?mux=tmux&session=${SESSION}`
  const qr = await qrDataUrl(href)
  assert.match(qr, /^data:image\/svg\+xml;charset=utf-8,/)
  const svg = decodeURIComponent(qr.slice(qr.indexOf(",") + 1))
  assert.match(svg, /<svg[\s>]/)
  assert.match(svg, /#111111/)
  assert.match(svg, /#ffffff/)
})

test("the episode's own seat wins over another episode's seat that replied here once, when it runs", () => {
  // Episode 558: its only voice came from episode-1-mia-companion; episode-558-mia-companion was opened later.
  const thread = { sessions: ["episode-1-mia-companion"] }
  const runs = (name) => name === "episode-558-mia-companion"
  assert.equal(seatSession(558, thread, "mia", runs), "episode-558-mia-companion")
  assert.equal(seatSession(558, thread, "mia", () => false), "episode-1-mia-companion")
  assert.equal(seatSession(558, { sessions: [] }, "mia", () => false), "episode-558-mia-companion")
  assert.equal(seatSession(undefined, thread, "mia", () => true), "episode-1-mia-companion")
})
