/**
 * A connector record id opens on My Research; anything else is not one.
 *
 * Run:
 *   node --experimental-strip-types --test lib/connector-record-ref.test.ts
 *
 * Ref: jgwill/Miadi#879
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { connectorRecordLocation, connectorRecordRoute, parseConnectorRecordRef } from "./connector-record-ref.ts"

const CLICKED = "inquiry:f6938a49-d7d5-4d64-bd47-fd2004f38865"

test("the inquiry Guillaume clicked opens the thread that holds it", () => {
  assert.equal(parseConnectorRecordRef(CLICKED), CLICKED)
  assert.equal(parseConnectorRecordRef(` Handoff:F6938A49-D7D5-4D64-BD47-FD2004F38865 `), "handoff:f6938a49-d7d5-4d64-bd47-fd2004f38865")
  assert.equal(connectorRecordRoute(CLICKED), "/research?ref=inquiry%3Af6938a49-d7d5-4d64-bd47-fd2004f38865")
})

test("only the connector's kinds with a whole UUID are records", () => {
  for (const bad of [
    "inquiry:",
    "inquiry:f6938a49",
    "inquiry:f6938a49-d7d5-4d64-bd47-fd2004f38865x",
    "session:f6938a49-d7d5-4d64-bd47-fd2004f38865",
    "miadi-chronicle:564",
    "inquiry:f6938a49-d7d5-4d64-bd47-fd2004f38865#x",
  ]) {
    assert.equal(parseConnectorRecordRef(bad), null, bad)
  }
})

test("a host whose ledger holds the record opens it here; any other sends it to the public front", () => {
  const route = connectorRecordRoute(CLICKED)
  assert.equal(connectorRecordLocation(CLICKED, () => true, "https://miadi.sanctuaireagentique.com"), route)
  assert.equal(connectorRecordLocation(CLICKED, () => false, "https://miadi.sanctuaireagentique.com/"), `https://miadi.sanctuaireagentique.com${route}`)
  assert.equal(connectorRecordLocation(CLICKED, () => false, undefined), route, "with no public front, the page here says it holds no such record")
})
