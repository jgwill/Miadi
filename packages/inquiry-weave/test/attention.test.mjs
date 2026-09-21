import { test } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import {
  AttentionServiceError,
  answerChronicleAttention,
  getChronicleAttention,
  listChronicleAttention,
  readAttentionContext,
  readEpisodeAttention,
} from "../dist/index.js"
import { makeEpisode, makeRoots } from "./fixtures.mjs"

const EPISODE = "2026-08-27-episode-631-attention-conversation"

function store(items) {
  return JSON.stringify({ attention: 1, items }, null, 2) + "\n"
}

async function seed() {
  const roots = await makeRoots()
  const dir = await makeEpisode(roots.chronicleRoot, EPISODE)
  await writeFile(
    join(dir, "held.md"),
    ["# Held", "", "## The named word", "", "The decision belongs to the human.", "", "## After"].join("\n"),
  )
  await writeFile(
    join(dir, "attention.json"),
    store([
      {
        id: "named-word",
        question: "Which word releases the work?",
        unlocks: "The held transition can move.",
        asked: "2026-08-27",
        state: "open",
        answer: null,
        answered_at: null,
        depth: ["held.md#the-named-word", "../outside.md#no"],
      },
    ]),
  )
  return { roots, dir }
}

async function makeWheel() {
  let node = null
  const requests = []
  const server = createServer(async (request, response) => {
    let raw = ""
    for await (const chunk of request) raw += chunk
    const body = raw ? JSON.parse(raw) : null
    requests.push({ method: request.method, url: request.url, body })
    if (request.method === "GET") {
      if (!node) {
        response.writeHead(404, { "content-type": "application/json" })
        response.end(JSON.stringify({ error: "missing" }))
      } else {
        response.writeHead(200, { "content-type": "application/json" })
        response.end(JSON.stringify({ node }))
      }
      return
    }
    if (request.method === "POST") node = body
    if (request.method === "PATCH") node = { ...node, ...body }
    response.writeHead(200, { "content-type": "application/json" })
    response.end(JSON.stringify({ node }))
  })
  const url = await new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${server.address().port}`))
  })
  return {
    url,
    requests,
    close: () => new Promise((resolve) => server.close(resolve)),
  }
}

test("list/get pull the question and safe episode-local context", async () => {
  const { roots } = await seed()
  try {
    const items = await listChronicleAttention(roots.chronicleRoot, {
      state: "open",
      includeContext: true,
    })
    assert.equal(items.length, 1)
    assert.equal(items[0].episode, EPISODE)
    assert.equal(items[0].registration, "unregistered")
    assert.match(items[0].context[0].excerpt, /The decision belongs to the human/)
    assert.equal(items[0].context[1].exists, false)
    assert.match(items[0].context[1].error, /leaves the episode/)

    const item = await getChronicleAttention(
      roots.chronicleRoot,
      "631",
      "named-word",
      { includeContext: true },
    )
    assert.equal(item.question, "Which word releases the work?")
  } finally {
    await roots.cleanup()
  }
})

test("answer is file-first and truthfully pending when no wheel URL is configured", async () => {
  const { roots, dir } = await seed()
  try {
    const result = await answerChronicleAttention(
      roots.chronicleRoot,
      "ep631",
      "named-word",
      "Use WitnessedCapture.",
      { now: new Date("2026-08-27T18:00:00.000Z") },
    )
    assert.equal(result.item.state, "answered")
    assert.equal(result.item.answer, "Use WitnessedCapture.")
    assert.equal(result.item.answered_at, "2026-08-27")
    assert.equal(result.synchronized, false)
    assert.equal(result.projection.state, "pending")

    const written = JSON.parse(await readFile(join(dir, "attention.json"), "utf8"))
    assert.equal(written.items[0].state, "answered")
    const receipt = JSON.parse(await readFile(join(dir, ".mw-attention.json"), "utf8"))
    assert.equal(receipt.items["named-word"].state, "pending")

    await assert.rejects(
      () => answerChronicleAttention(roots.chronicleRoot, "631", "named-word", "Overwrite it."),
      (error) => error instanceof AttentionServiceError && error.code === "already_answered",
    )
  } finally {
    await roots.cleanup()
  }
})

test("answer projects and verifies the exact answered item", async () => {
  const { roots, dir } = await seed()
  const wheel = await makeWheel()
  try {
    const result = await answerChronicleAttention(
      roots.chronicleRoot,
      EPISODE,
      "named-word",
      "The answer is held in relation.",
      { mwUrl: wheel.url, now: new Date("2026-08-27T19:00:00.000Z") },
    )
    assert.equal(result.synchronized, true)
    assert.equal(result.projection.state, "registered")
    assert.deepEqual(wheel.requests.map((request) => request.method), ["GET", "POST", "GET"])
    assert.equal(wheel.requests[1].body.metadata.state, "answered")
    assert.equal(wheel.requests[1].body.metadata.answer, "The answer is held in relation.")

    const reread = await readEpisodeAttention(roots.chronicleRoot, "631")
    assert.equal(reread.items[0].registration, "registered")
    const receipt = JSON.parse(await readFile(join(dir, ".mw-attention.json"), "utf8"))
    assert.equal(receipt.items["named-word"].verified, true)
  } finally {
    await wheel.close()
    await roots.cleanup()
  }
})

test("malformed stores and empty answers are refused without overwrite", async () => {
  const { roots, dir } = await seed()
  try {
    await assert.rejects(
      () => answerChronicleAttention(roots.chronicleRoot, "631", "named-word", "   "),
      (error) => error instanceof AttentionServiceError && error.code === "invalid_answer",
    )
    await writeFile(join(dir, "attention.json"), "{ not json")
    await assert.rejects(
      () => answerChronicleAttention(roots.chronicleRoot, "631", "named-word", "A real answer"),
      (error) => error instanceof AttentionServiceError && error.code === "malformed_store",
    )
    assert.equal(await readFile(join(dir, "attention.json"), "utf8"), "{ not json")
  } finally {
    await roots.cleanup()
  }
})

test("depth cited by chronicle path resolves inside the named episode, never above it", async () => {
  const root = await mkdtemp(join(tmpdir(), "attention-cite-"))
  const here = "2026-08-17-episode-336-three-doors"
  const there = "2026-06-19-episode-067-renaud-meeting"
  await mkdir(join(root, here), { recursive: true })
  await mkdir(join(root, there), { recursive: true })
  await mkdir(join(root, ".git"), { recursive: true })
  await writeFile(join(root, here, "review-notes.md"), "# Review\nDoor one holds.")
  await writeFile(join(root, there, "HELD.md"), "# Held\nThe meeting named the door.")
  await writeFile(join(root, ".git", "config"), "[remote] url = secret")
  await writeFile(join(root, "outside.md"), "not an episode")

  const dir = join(root, here)
  const own = await readAttentionContext(dir, `${here}/review-notes.md`)
  assert.equal(own.exists, true, "the episode's own folder name resolves inside it")
  assert.match(own.excerpt, /Door one holds/)

  const sibling = await readAttentionContext(dir, `${there}/HELD.md#held`)
  assert.equal(sibling.exists, true, "another episode's file resolves inside that episode")
  assert.match(sibling.excerpt, /named the door/)

  const git = await readAttentionContext(dir, ".git/config")
  assert.equal(git.exists, false)
  assert.equal(git.excerpt, undefined, "a dot-folder at the chronicle root is never read")

  const climb = await readAttentionContext(dir, `${there}/../outside.md`)
  assert.equal(climb.exists, false)
  assert.equal(climb.excerpt, undefined)

  const escape = await readAttentionContext(dir, "../outside.md")
  assert.match(escape.error, /leaves the episode/, "the episode-relative boundary is unchanged")
})
