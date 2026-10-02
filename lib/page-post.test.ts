/**
 * A Page post read back from a turn's words.
 *
 * Run:
 *   node --experimental-strip-types --test lib/page-post.test.ts
 *
 * Ref: jgwill/Miadi#642
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { imageSrcHere, linkRuns, parsePagePost } from "./page-post.ts"

const PROPOSAL = [
  "Page post · Guillaume Coder · https://www.facebook.com/Guillaumecoder/",
  "Version: v2",
  "Image: https://miadi.example/api/chronicle/episodes/548/files/page-posts/guillaume-coder/preparing-the-question.png",
  "Episode: https://miadi.example/chronicle/548",
  "",
  "Before choosing a broker, we're preparing the question together.",
  "",
  "Read the short episode:",
  "https://miadi.example/chronicle/548",
].join("\n")

test("a proposal turn gives the Page, its fields and the exact text", () => {
  const post = parsePagePost(PROPOSAL)
  assert.ok(post && post.kind === "proposal")
  assert.equal(post.page, "Guillaume Coder")
  assert.equal(post.pageUrl, "https://www.facebook.com/Guillaumecoder/")
  assert.equal(post.version, "v2")
  assert.match(post.image!, /preparing-the-question\.png$/)
  assert.equal(post.episode, "https://miadi.example/chronicle/548")
  assert.equal(post.text, "Before choosing a broker, we're preparing the question together.\n\nRead the short episode:\nhttps://miadi.example/chronicle/548")
})

test("the Page URL and the fields are optional", () => {
  const post = parsePagePost("Page post · Tushell\n\nA story becomes a teacher.")
  assert.deepEqual(post, { kind: "proposal", page: "Tushell", text: "A story becomes a teacher." })
})

test("a receipt turn gives the permalink and version", () => {
  assert.deepEqual(parsePagePost("Page post published · https://www.facebook.com/Guillaumecoder/posts/1\nVersion: v2"), {
    kind: "published",
    permalink: "https://www.facebook.com/Guillaumecoder/posts/1",
    version: "v2",
  })
})

test("ordinary turns, empty posts and non-http images are not posts", () => {
  assert.equal(parsePagePost("I think the event should be the review webhook."), null)
  assert.equal(parsePagePost("Page post · Guillaume Coder\nVersion: v3\n\n   "), null)
  assert.equal(parsePagePost(undefined), null)
  const post = parsePagePost("Page post · Guillaume Coder\nImage: /home/mia/.kherix/x.png\n\nText")
  assert.ok(post && post.kind === "proposal")
  assert.equal(post.image, undefined)
})

test("CRLF turns parse the same", () => {
  const post = parsePagePost(PROPOSAL.replace(/\n/g, "\r\n"))
  assert.ok(post && post.kind === "proposal" && post.version === "v2")
})

test("links are split out without their trailing punctuation", () => {
  assert.deepEqual(linkRuns("Read https://a.example/x. Then reply."), [
    { text: "Read " },
    { text: "https://a.example/x", href: "https://a.example/x" },
    { text: ". Then reply." },
  ])
  assert.deepEqual(linkRuns("no links"), [{ text: "no links" }])
})

test("a Miadi image loads from the host showing the page, anything else as written", () => {
  assert.equal(
    imageSrcHere("https://miadi.tail3b11eb.ts.net/v/asset/srv/miadi/episodes/miadi-chronicle/x/page-posts/a/b.png"),
    "/v/asset/srv/miadi/episodes/miadi-chronicle/x/page-posts/a/b.png",
  )
  assert.equal(imageSrcHere("https://miadi.example/api/chronicle/episodes/548/files/p.png"), "/api/chronicle/episodes/548/files/p.png")
  assert.equal(imageSrcHere("https://cdn.example/p.png"), "https://cdn.example/p.png")
})
