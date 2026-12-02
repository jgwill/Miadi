/**
 * Where the open door sends a `miadi-tmux:` address, and what the resolve door
 * says of it (jgwill/Miadi#968). The decision is one function; the route's import
 * chain holds .tsx modules node's type stripping cannot load.
 *
 *   node --experimental-transform-types --test tests/tmux-address-doors.test.mjs
 */

import { before, test } from "node:test"
import assert from "node:assert/strict"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks()

/** What the cockpit shows a signed-in reader nobody resolved another account for: the factory's own (jgwill/Miadi#1165). */
const SHOWN = { factory: { user: "mia", host: "gaia.example.net" }, others: [] }

let info
let dsl

before(async () => {
  info = await importRoute("lib/tmux-info.ts")
  dsl = await importRoute("app/chronicle/lib/dsl.ts")
})

const answer = (uri, signedIn = true) => info.tmuxDoorAnswer(dsl.parseTmuxUri(uri), uri, signedIn, SHOWN)

test("a person signed in reaches the session in this host's cockpit, by short or full host name", () => {
  for (const uri of ["miadi-tmux://mia@gaia:t8-a", "miadi-tmux:mia@gaia.example.net:t8-a", "miadi-tmux://mia@gaia/t8-a"]) {
    assert.deepEqual(answer(uri), { location: "/tide?mux=tmux&session=t8-a&full=1" }, uri)
  }
})

test("another host or another account is said in words, and sends nobody to a pane of the same name here", () => {
  for (const [uri, says] of [["miadi-tmux:mia@ilex:t8-a", "on ilex"], ["miadi-tmux:jgi@gaia:t8-a", "account jgi"]]) {
    const out = answer(uri)
    assert.equal(out.location, undefined, uri)
    assert.match(out.elsewhere, new RegExp(says))
    assert.doesNotMatch(out.elsewhere, /example\.net/, "the page names the address, not this host")
  }
})

test("a visitor is asked to sign in the same way for any address, so a guess learns nothing about this host", () => {
  const mine = answer("miadi-tmux:mia@gaia:t8-a", false)
  const other = answer("miadi-tmux:jgi@ilex:t8-a", false)
  for (const out of [mine, other]) assert.match(out.location, /^\/me\?next=/)
  assert.equal(new URLSearchParams(mine.location.split("?")[1]).get("next"), `/api/chronicle/open?uri=${encodeURIComponent("miadi-tmux:mia@gaia:t8-a")}`)
})

test("a visitor's chip is the address read back, with nothing about this host", () => {
  assert.deepEqual(info.tmuxInfoOf(dsl.parseTmuxUri("miadi-tmux://jgi@ilex:t8-a")), { kind: "tmux", id: "jgi@ilex:t8-a", exists: true, title: "t8-a" })
})

test("a person signed in gets no link for a session this front's cockpit does not show", async () => {
  const { hostname, userInfo } = await import("node:os")
  const here = `miadi-tmux:${userInfo().username}@${hostname()}:t8-a`
  const there = `miadi-tmux:${userInfo().username}x@${hostname()}:t8-a`
  assert.equal(info.tmuxInfoOf(dsl.parseTmuxUri(here), { signedIn: true }).exists, true)
  assert.equal(info.tmuxInfoOf(dsl.parseTmuxUri(there), { signedIn: true }).exists, false)
})
