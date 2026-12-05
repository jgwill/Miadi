import { test } from "node:test"
import assert from "node:assert/strict"
import { contentFromDigest, SESSION_KEY } from "../lib/tide-session-content.ts"

const digest = {
  session_id: "84d6f01c-591e-4763-b061-ba578f8bb2b3",
  window: { first_at: "2026-12-03T22:51:04Z", last_at: "2026-12-04T07:24:50Z" },
  mission: { text: "Be Mia in episode 587", chars: 21 },
  prompts: { human: 14, recent: [1, 2, 3, 4, 5].map(seq => ({ seq, text: `prompt ${seq}`, chars: 8 })) },
  last_reply: { text: "Closed with token sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789", chars: 60, truncated: false },
  typed_last: { at: "2026-12-04T07:23:03Z", text: "thanks" },
  plans: [{ at: "2026-12-04T01:00:00Z", summary: "the first plan" }, { at: "2026-12-04T02:00:00Z", summary: null }],
  commits: [{ sha: "e0f416f49b9b", subject: "v0.9.97", repo: "jgwill/Miadi", on_origin: true }],
  pushes: [{}, {}],
  prs: [],
  published: [{}],
  creations: [{ path: "/srv/miadi/episodes/a.md" }],
  files_written: { listed: 3 },
}

test("the content keeps the mission, the newest three prompts, the last reply and the last plan with words", () => {
  const c = contentFromDigest(digest)
  assert.equal(c.captured, true)
  assert.equal(c.mission, "Be Mia in episode 587")
  assert.deepEqual(c.recent_prompts.map(p => p.seq), [3, 4, 5])
  assert.equal(c.typed_last.text, "thanks")
  assert.equal(c.last_plan.summary, "the first plan")
  assert.equal(c.pushes, 2)
  assert.equal(c.published, 1)
  assert.equal(c.files_written, 3)
  assert.deepEqual(c.files, ["/srv/miadi/episodes/a.md"])
})

test("the newest prompt stands in for the shortened last words when they are the same words", () => {
  const long = "a".repeat(300)
  const c = contentFromDigest({ ...digest, prompts: { human: 2, recent: [{ seq: 1, text: "x", chars: 1 }, { seq: 2, text: long, chars: 300 }] },
    typed_last: { at: "2026-12-04T07:23:03Z", text: "a".repeat(199) + "…" } })
  assert.equal(c.last_words.text, long)
  assert.equal(c.last_words.at, "2026-12-04T07:23:03Z")
  const other = contentFromDigest(digest)
  assert.equal(other.last_words.text, "thanks", "words typed after the newest prompt stay as typed")
})

test("every text goes through the cleaner", () => {
  const c = contentFromDigest(digest, t => t.replace(/sk-ant-[\w-]+/g, "[redacted]"))
  assert.equal(c.last_reply.text, "Closed with token [redacted]")
})

test("a session the capture never saw says so", () => {
  const c = contentFromDigest({ session_id: "x", window: { first_at: null, last_at: null }, mission: null, prompts: { human: 0, recent: [] },
    last_reply: null, typed_last: { at: null, text: null }, plans: [], commits: [], pushes: [], prs: [], published: [], creations: [], files_written: { listed: 0 } })
  assert.equal(c.captured, false)
  assert.equal(c.typed_last, null)
  assert.equal(c.last_plan, null)
})

test("a session key is an id or its first 8 characters", () => {
  assert.ok(SESSION_KEY.test("84d6f01c"))
  assert.ok(SESSION_KEY.test("84d6f01c-591e-4763-b061-ba578f8bb2b3"))
  assert.ok(!SESSION_KEY.test("84d6"))
  assert.ok(!SESSION_KEY.test("../etc/passwd"))
})
