/**
 * The pure half of reaction capture: thread references and the comparison
 * that turns two reaction sets into added/removed events.
 *
 * Run:
 *   node --experimental-strip-types --test lib/github-reactions.test.ts
 *
 * Ref: jgwill/Miadi#688
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import {
  diffReactions,
  parseThreadRef,
  reactionField,
  threadKey,
  toReactionRecord,
} from "./github-reactions.ts"

const T = { owner: "jgwill", repo: "Miadi", issue: 688 }

test("parseThreadRef accepts the forms a person types or pastes", () => {
  for (const text of [
    "jgwill/Miadi#688",
    "jgwill/Miadi/688",
    "jgwill/Miadi/issues/688",
    "https://github.com/jgwill/Miadi/issues/688",
    "https://github.com/jgwill/Miadi/issues/688#issuecomment-123",
    "https://github.com/jgwill/Miadi/pull/688",
  ]) {
    assert.deepEqual(parseThreadRef(text), T, text)
  }
})

test("parseThreadRef refuses what is not a thread", () => {
  for (const text of ["jgwill/Miadi", "Miadi#688", "jgwill/Miadi#0", "jgwill/Mi adi#1", "a/b/c#1", ""]) {
    assert.equal(parseThreadRef(text), null, text)
  }
})

test("a thread's key and a reaction's field name owner, repo, issue and comment", () => {
  assert.equal(threadKey(T), "reactions:thread:jgwill:Miadi:688")
  assert.equal(reactionField({ subject: "issue", comment_id: null, id: 7 }), "issue:7")
  assert.equal(reactionField({ subject: "comment", comment_id: 55, id: 7 }), "comment:55:7")
})

const heart = toReactionRecord(
  { id: 1, content: "heart", created_at: "2026-09-27T01:00:00Z", user: { login: "jgwill" } },
  T, "issue", null, "https://github.com/jgwill/Miadi/issues/688",
)
const rocket = toReactionRecord(
  { id: 2, content: "rocket", created_at: "2026-09-27T02:00:00Z", user: { login: "miadisabelle" } },
  T, "comment", 55, "https://github.com/jgwill/Miadi/issues/688#issuecomment-55",
)

test("toReactionRecord carries the emoji and the subject", () => {
  assert.equal(heart.emoji, "❤️")
  assert.equal(heart.repository, "jgwill/Miadi")
  assert.equal(rocket.subject, "comment")
  assert.equal(rocket.comment_id, 55)
})

test("diffReactions: everything is added against an empty store", () => {
  const diff = diffReactions(null, [heart, rocket])
  assert.deepEqual(diff.added.map((r) => r.id), [1, 2])
  assert.deepEqual(diff.removed, [])
})

test("diffReactions: a stored reaction GitHub no longer returns is removed", () => {
  // The Upstash client hands back parsed objects; a raw string must work too.
  const stored = { "issue:1": heart, "comment:55:2": JSON.stringify(rocket) }
  const diff = diffReactions(stored, [heart])
  assert.deepEqual(diff.added, [])
  assert.deepEqual(diff.removedFields, ["comment:55:2"])
  assert.equal(diff.removed[0].content, "rocket")
})

test("diffReactions: a changed reaction is one removal and one addition", () => {
  const eyes = { ...heart, id: 3, content: "eyes", emoji: "👀" }
  const diff = diffReactions({ "issue:1": heart }, [eyes])
  assert.deepEqual(diff.added.map((r) => r.content), ["eyes"])
  assert.deepEqual(diff.removed.map((r) => r.content), ["heart"])
})
