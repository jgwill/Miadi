import { test } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { runCli } from "../dist/cli.js"
import {
  captureStream,
  makeArtefact,
  makeEpisode,
  makeRoots,
} from "./fixtures.mjs"

const ARTEFACT = "ep126-mila-ai-event-260715-b08218a8-0441-4596-a16e-47483d3ab57c"
const EPISODE = "2026-07-13-episode-126-mila-ai-indigenous-gathering"

function run(argv, { roots, env = {} } = {}) {
  const stdout = captureStream()
  const stderr = captureStream()
  const fullEnv = {
    MIADI_INQUIRY_ROOT: roots.inquiryRoot,
    MIADI_CHRONICLE_ROOT: roots.chronicleRoot,
    MIADI_INQUIRY_REPO: "fake/repo",
    ...env,
  }
  return runCli(argv, { env: fullEnv, stdout, stderr }).then((code) => ({
    code,
    stdout: stdout.text,
    stderr: stderr.text,
  }))
}

/** Capture POSTs the way medicine-wheel's /api/inquiry-weaves would receive them. */
function makeWeaveServer() {
  const requests = []
  const server = createServer((request, response) => {
    let body = ""
    request.on("data", (chunk) => {
      body += chunk
    })
    request.on("end", () => {
      requests.push({ method: request.method, url: request.url, body: JSON.parse(body) })
      response.writeHead(200, { "content-type": "application/json" })
      response.end(JSON.stringify({ success: true }))
    })
  })
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      resolve({
        url: `http://127.0.0.1:${server.address().port}`,
        requests,
        close: () => new Promise((done) => server.close(done)),
      })
    })
  })
}

async function wovenRoots() {
  const roots = await makeRoots()
  await makeArtefact(roots.inquiryRoot, ARTEFACT, {
    files: { "inquiry.md": "the question\n" },
  })
  await makeEpisode(roots.chronicleRoot, EPISODE)
  const related = await run([
    "relate", "--artefact", ARTEFACT, "--episode", EPISODE,
    "--issue", "miadisabelle/Etuaptmumk-RSM#245",
  ], { roots })
  assert.equal(related.code, 0)
  const synced = await run(["sync", "--artefact", ARTEFACT, "--episode", EPISODE], { roots })
  assert.equal(synced.code, 0)
  return roots
}

test("register --episode posts one WeaveRecord matching the medicine-wheel contract", async () => {
  const roots = await wovenRoots()
  const server = await makeWeaveServer()
  try {
    const result = await run(
      ["register", "--episode", EPISODE, "--mw-url", server.url, "--json"],
      { roots },
    )
    assert.equal(result.code, 0)
    assert.equal(server.requests.length, 1)
    const request = server.requests[0]
    assert.equal(request.method, "POST")
    assert.equal(request.url, "/api/inquiry-weaves")
    const record = request.body
    assert.equal(record.id, `inquiry-weave:${EPISODE}:${ARTEFACT}`)
    assert.equal(record.weave, 1)
    assert.equal(record.artefact.id, ARTEFACT)
    assert.equal(record.issue, "miadisabelle/Etuaptmumk-RSM#245")
    assert.equal(record.episode.path, EPISODE)
    assert.equal(record.episode.number, 126)
    assert.equal(record.last_sync.state, "in-sync")
    assert.equal(typeof record.last_sync.tree_sha256, "string")
    assert.equal(record.source.package, "@miadi/inquiry-weave")
    assert.equal(record.source.record_path, `${EPISODE}/inquiry/weave.yaml`)
    const payload = JSON.parse(result.stdout)
    assert.equal(payload.registered[0].registered, true)
  } finally {
    await server.close()
    await roots.cleanup()
  }
})

test("register --artefact posts the same relation from the artefact side", async () => {
  const roots = await wovenRoots()
  const server = await makeWeaveServer()
  try {
    const result = await run(
      ["register", "--artefact", ARTEFACT, "--mw-url", server.url],
      { roots },
    )
    assert.equal(result.code, 0)
    assert.equal(server.requests.length, 1)
    assert.equal(server.requests[0].body.id, `inquiry-weave:${EPISODE}:${ARTEFACT}`)
    assert.match(result.stdout, /registered: 1 weave/)
  } finally {
    await server.close()
    await roots.cleanup()
  }
})

test("register --dry-run projects records without posting anything", async () => {
  const roots = await wovenRoots()
  const server = await makeWeaveServer()
  try {
    const result = await run(
      ["register", "--episode", EPISODE, "--mw-url", server.url, "--dry-run"],
      { roots },
    )
    assert.equal(result.code, 0)
    assert.equal(server.requests.length, 0)
    assert.match(result.stdout, /would register: 1 weave/)
  } finally {
    await server.close()
    await roots.cleanup()
  }
})

test("register degrades gracefully when medicine-wheel is unreachable", async () => {
  const roots = await wovenRoots()
  const server = await makeWeaveServer()
  await server.close()
  try {
    const result = await run(
      ["register", "--episode", EPISODE, "--mw-url", server.url],
      { roots },
    )
    assert.equal(result.code, 1)
    assert.match(result.stderr, /unreachable/)
    assert.match(result.stderr, /weave files remain authoritative/)
  } finally {
    await roots.cleanup()
  }
})

test("register without woven inquiries reports and exits 1", async () => {
  const roots = await makeRoots()
  await makeEpisode(roots.chronicleRoot, EPISODE)
  try {
    const result = await run(["register", "--episode", EPISODE, "--mw-url", "http://127.0.0.1:1"], {
      roots,
    })
    assert.equal(result.code, 1)
    assert.match(result.stderr, /no woven inquiries/)
  } finally {
    await roots.cleanup()
  }
})

test("MW_API_URL env feeds the register target when no flag is given", async () => {
  const roots = await wovenRoots()
  const server = await makeWeaveServer()
  try {
    const result = await run(["register", "--episode", EPISODE], {
      roots,
      env: { MW_API_URL: server.url },
    })
    assert.equal(result.code, 0)
    assert.equal(server.requests.length, 1)
  } finally {
    await server.close()
    await roots.cleanup()
  }
})
