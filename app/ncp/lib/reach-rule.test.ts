/**
 * What a person reaches in the story studio, from their API tier and what they hold.
 *
 * Run:
 *   node --experimental-strip-types --test app/ncp/lib/reach-rule.test.ts
 *
 * Ref: jgwill/Miadi#755
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { NO_REACH, READER_REACH, WRITER_REACH, furthest, studioReach } from "./reach-rule.ts"

test("a companion holding nothing studio-shaped stays out, as Ava did on 2026-10-10", () => {
  assert.deepEqual(studioReach(null, ["read_personal_data", "analyze_narrative"]), NO_REACH)
})

test("ncp_read opens reading without the rest of the API", () => {
  assert.deepEqual(studioReach(null, ["analyze_narrative", "ncp_read"]), READER_REACH)
})

test("each studio permission opens reading, and only ncp_write writes", () => {
  for (const id of ["ncp_comment", "ncp_developmental_feedback"]) {
    assert.deepEqual(studioReach(null, [id]), READER_REACH, id)
  }
  assert.deepEqual(studioReach(null, ["ncp_write"]), { tier: "writer", agentLive: false })
})

test("ncp_agent is the model call and reading, never writing", () => {
  assert.deepEqual(studioReach(null, ["ncp_agent"]), { tier: "reader", agentLive: true })
  assert.deepEqual(studioReach("read", ["ncp_agent"]), { tier: "reader", agentLive: true })
})

test("writing does not spend the host's key on its own", () => {
  assert.equal(studioReach(null, ["ncp_write"]).agentLive, false)
})

test("the API tiers keep what they opened before", () => {
  assert.deepEqual(studioReach("write", []), WRITER_REACH)
  assert.deepEqual(studioReach(null, ["*"]), WRITER_REACH)
  assert.deepEqual(studioReach("read", ["read_public_api"]), READER_REACH)
})

test("the browser's two credentials combine to the further one", () => {
  assert.deepEqual(furthest(READER_REACH, { tier: "reader", agentLive: true }), { tier: "reader", agentLive: true })
  assert.deepEqual(furthest({ tier: "writer", agentLive: false }, { tier: "reader", agentLive: true }), WRITER_REACH)
  assert.deepEqual(furthest(NO_REACH, READER_REACH), READER_REACH)
})
