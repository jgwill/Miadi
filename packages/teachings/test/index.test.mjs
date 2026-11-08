import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"

import { findTeaching, keepTeachingRequest, listOf, listTeachings, parseTeaching, readTeachingRequests, splitTeaching, teachingRequest } from "../dist/index.js"

const TEXT = `---
teaching: closing-a-cycle
title: How a day of work ends in the factory
teacher: miette
answers: How am I asked to give feedback?
explains: [an episode, a talking circle, a ceremony]
voice: 09530f74-9182-4521-bed1-e0c9e85ef3d7
---

I am Miette. I will explain
how a day of work ends.

An episode is a folder with a number.
`

test("splitTeaching reads key: value lines and joins each paragraph's lines", () => {
  const { fields, paragraphs } = splitTeaching(TEXT)
  assert.equal(fields.teacher, "miette")
  assert.deepEqual(paragraphs, ["I am Miette. I will explain how a day of work ends.", "An episode is a folder with a number."])
})

test("listOf accepts brackets or a bare list", () => {
  assert.deepEqual(listOf("[a, b , c]"), ["a", "b", "c"])
  assert.deepEqual(listOf("a,b"), ["a", "b"])
  assert.deepEqual(listOf(undefined), [])
})

test("parseTeaching refuses a file with no title, and a slug that does not match its key", () => {
  assert.equal(parseTeaching("no front matter\n", { episode: "e", slug: "x", file: "f" }), null)
  assert.equal(parseTeaching(TEXT, { episode: "e", slug: "other", file: "f" }), null)
  const t = parseTeaching(TEXT, { episode: "2026-11-07-episode-573-closing-a-cycle", slug: "closing-a-cycle", file: "f" })
  assert.equal(t.episodeNumber, 573)
  assert.deepEqual(t.explains, ["an episode", "a talking circle", "a ceremony"])
  assert.equal(t.voice, "09530f74-9182-4521-bed1-e0c9e85ef3d7")
})

test("listTeachings reads only <episode>/teachings/*.md, and findTeaching finds by number or folder", () => {
  const root = mkdtempSync(join(tmpdir(), "teachings-"))
  try {
    const ep = "2026-11-07-episode-573-closing-a-cycle"
    mkdirSync(join(root, ep, "teachings"), { recursive: true })
    writeFileSync(join(root, ep, "teachings", "closing-a-cycle.md"), TEXT)
    writeFileSync(join(root, ep, "teachings", "Not A Slug.md"), TEXT)
    writeFileSync(join(root, ep, "teachings", "requests.jsonl"), "")
    mkdirSync(join(root, "_staging_for_new_episodes", "teachings"), { recursive: true })
    writeFileSync(join(root, "_staging_for_new_episodes", "teachings", "closing-a-cycle.md"), TEXT)
    symlinkSync(join(root, ep, "teachings", "closing-a-cycle.md"), join(root, ep, "teachings", "linked.md"))
    const all = listTeachings(root)
    assert.equal(all.length, 1)
    assert.equal(all[0].file, `${ep}/teachings/closing-a-cycle.md`)
    assert.equal(findTeaching(root, 573, "closing-a-cycle")?.slug, "closing-a-cycle")
    assert.equal(findTeaching(root, ep, "closing-a-cycle")?.slug, "closing-a-cycle")
    assert.equal(findTeaching(root, 572, "closing-a-cycle"), null)
    assert.equal(findTeaching(root, 573, "../x"), null)
    assert.deepEqual(listTeachings(join(root, "missing")), [])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("teachingRequest keeps the question exact and refuses what is empty or too long", () => {
  const person = { id: "node:human:1", name: "Guillaume" }
  assert.ok("refused" in teachingRequest({ question: "  " }, person))
  assert.ok("refused" in teachingRequest({ question: "x".repeat(4001) }, person))
  const r = teachingRequest({ question: "  What is a plot thread?  ", about: "miadi-chronicle://572, miadi-review://abc" }, person, new Date("2026-11-07T00:00:00Z"))
  assert.equal(r.request.question, "  What is a plot thread?  ")
  assert.deepEqual(r.request.about, ["miadi-chronicle://572", "miadi-review://abc"])
  assert.equal(r.request.at, "2026-11-07T00:00:00.000Z")
})

test("keepTeachingRequest appends one line, and readTeachingRequests reads it back", () => {
  const dir = mkdtempSync(join(tmpdir(), "teachings-ep-"))
  try {
    const { request } = teachingRequest({ question: "What is a wampum belt?" }, { id: "p", name: "P" })
    const file = keepTeachingRequest(dir, request)
    keepTeachingRequest(dir, { ...request, question: "second" })
    assert.equal(readFileSync(file, "utf8").split("\n").filter(Boolean).length, 2)
    assert.deepEqual(readTeachingRequests(dir).map((r) => r.question), ["What is a wampum belt?", "second"])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
