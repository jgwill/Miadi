/**
 * The handoff card's targets (app/chronicle/lib/handoff.ts): the cockpit's pane and the
 * episode's phone page, each with a QR code. Nothing here leaves the host: the phone-capture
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
import { cockpitBase, cockpitHref, companionHandoff, phoneHref, qrDataUrl, seatSession } from "../app/chronicle/lib/handoff.ts"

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

test("the handoff offers the cockpit and the phone page in that order, live while a seat listens", async () => {
  const phone = await phoneService({ success: true, episode: EPISODE, phone: { label: "Phone page", href: `https://gaia.example:8443/?episode=${EPISODE}` } })
  try {
    const env = { ...TAILNET, MIADI_PHONE_CAPTURE_URL: phone.url }
    const thread = { sessions: [SESSION] }
    // No tmux session runs in this test: the seat is the one that replied.
    const view = await companionHandoff(EPISODE, 339, thread, "listening", env, () => false)
    assert.deepEqual(view.targets.map((t) => t.key), ["cockpit", "phone"])
    assert.equal(view.targets[0].href, `https://miadi.tail3b11eb.ts.net/tide?mux=tmux&session=${SESSION}`)
    assert.equal(view.targets[1].href, `https://gaia.example:8443/?episode=${EPISODE}`)
    assert.equal(view.live, true)
    assert.ok(view.targets.every((t) => t.qr.startsWith("data:image/svg+xml;charset=utf-8,")))
    assert.equal(view.targets[0].label, "Cockpit")
    assert.equal(view.targets[1].label, "Phone page")
  } finally {
    phone.close()
  }
})

test("the session falls back to the seat's name for the episode, and an away seat is not live", async () => {
  const phone = await phoneService({ success: true, episode: EPISODE, phone: null })
  try {
    const view = await companionHandoff(EPISODE, 339, { sessions: [] }, "away", { ...TAILNET, MIADI_PHONE_CAPTURE_URL: phone.url }, () => false)
    assert.equal(view.targets.length, 1)
    assert.match(view.targets[0].href, /session=episode-339-mia/)
    assert.equal(view.live, false)
  } finally {
    phone.close()
  }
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

test("the handoff's cockpit names the episode's running seat", async () => {
  const phone = await phoneService({ success: true, episode: EPISODE, phone: null })
  try {
    const env = { ...TAILNET, MIADI_PHONE_CAPTURE_URL: phone.url }
    const view = await companionHandoff(EPISODE, 339, { sessions: ["episode-1-mia-companion"] }, "listening", env, (n) => n === "episode-339-mia-companion")
    assert.match(view.targets[0].href, /session=episode-339-mia-companion$/)
  } finally {
    phone.close()
  }
})

test("with neither a cockpit nor a phone page there is no handoff", async () => {
  const phone = await phoneService({ success: true, episode: EPISODE, phone: null })
  try {
    assert.equal(await companionHandoff(EPISODE, undefined, { sessions: [] }, "away", { MIADI_PHONE_CAPTURE_URL: phone.url }, () => false), null)
  } finally {
    phone.close()
  }
})
