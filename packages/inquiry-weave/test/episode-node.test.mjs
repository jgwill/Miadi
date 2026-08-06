import { test } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import {
  CHRONICLE_PARENT_NODE_ID,
  episodeNodeId,
  getCeremony,
  linkCeremonyToEpisode,
  openCeremony,
  projectEpisodeNode,
  registerEpisodeNode,
} from "../dist/episode-node.js"

const EPISODE = "2026-07-17-episode-140-robustness-weave"

const INPUT = {
  episodeName: EPISODE,
  name: "Episode 140 — Robustness Weave",
  description: "Weave robustness through the seam.",
  sourceIssue: "jgwill/Miadi#490",
}

/**
 * Capture requests the way medicine-wheel's /api/nodes surface would receive
 * them. `existingNode` controls GET /api/nodes/<id>; `post` shapes the POST
 * response.
 */
function makeNodeServer({ existingNode = null, post = { status: 201, body: { success: true } } } = {}) {
  const requests = []
  const server = createServer((request, response) => {
    let body = ""
    request.on("data", (chunk) => {
      body += chunk
    })
    request.on("end", () => {
      requests.push({ method: request.method, url: request.url, body: body ? JSON.parse(body) : null })
      if (request.method === "GET") {
        if (existingNode) {
          response.writeHead(200, { "content-type": "application/json" })
          response.end(JSON.stringify({ node: existingNode }))
        } else {
          response.writeHead(404, { "content-type": "application/json" })
          response.end(JSON.stringify({ error: `Node not found: ${request.url}` }))
        }
        return
      }
      response.writeHead(post.status, { "content-type": "application/json" })
      response.end(JSON.stringify(post.body))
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

test("episodeNodeId prefixes the chronicle namespace", () => {
  assert.equal(episodeNodeId(EPISODE), `chronicle:${EPISODE}`)
})

test("projectEpisodeNode matches the ep137 card contract field for field", () => {
  assert.deepEqual(projectEpisodeNode(INPUT), {
    id: `chronicle:${EPISODE}`,
    type: "knowledge",
    name: "Episode 140 — Robustness Weave",
    description: "Weave robustness through the seam.",
    direction: "north",
    metadata: {
      contract: "miadi.artifact-ref.v1",
      kind: "chronicle_episode",
      schema_version: "chronicle.episode-yaml.v1",
      root: "MIADI_CHRONICLE_ROOT",
      relative_path: `${EPISODE}/episode.yaml`,
      parent_id: CHRONICLE_PARENT_NODE_ID,
      status: "active",
      source_issue: "jgwill/Miadi#490",
    },
  })
})

test("projectEpisodeNode omits source_issue when none is woven", () => {
  const record = projectEpisodeNode({ episodeName: EPISODE, name: "Episode 140" })
  assert.equal(record.description, "")
  assert.ok(!("source_issue" in record.metadata))
})

test("registers an absent node: GET 404 then POST of the exact record", async () => {
  const server = await makeNodeServer()
  try {
    const outcome = await registerEpisodeNode(server.url, INPUT)
    assert.deepEqual(outcome, { state: "registered", node_id: `chronicle:${EPISODE}` })
    assert.equal(server.requests.length, 2)
    assert.equal(server.requests[0].method, "GET")
    assert.equal(server.requests[0].url, `/api/nodes/${encodeURIComponent(`chronicle:${EPISODE}`)}`)
    assert.equal(server.requests[1].method, "POST")
    assert.equal(server.requests[1].url, "/api/nodes")
    assert.deepEqual(server.requests[1].body, projectEpisodeNode(INPUT))
  } finally {
    await server.close()
  }
})

test("an existing node is already-registered success and is never re-POSTed", async () => {
  const server = await makeNodeServer({ existingNode: { id: `chronicle:${EPISODE}` } })
  try {
    const outcome = await registerEpisodeNode(server.url, INPUT)
    assert.deepEqual(outcome, { state: "already-registered", node_id: `chronicle:${EPISODE}` })
    assert.deepEqual(
      server.requests.map((request) => request.method),
      ["GET"],
      "POST upserts in medicine-wheel 0.5.0 — an existing card must not be overwritten",
    )
  } finally {
    await server.close()
  }
})

test("POST 'already exists' rejections are already-registered, never an error", async () => {
  const server = await makeNodeServer({
    post: { status: 500, body: { error: `node chronicle:${EPISODE} already exists` } },
  })
  try {
    const outcome = await registerEpisodeNode(server.url, INPUT)
    assert.deepEqual(outcome, { state: "already-registered", node_id: `chronicle:${EPISODE}` })
  } finally {
    await server.close()
  }
})

test("unreachable medicine-wheel resolves pending — never throws", async () => {
  const closed = await makeNodeServer()
  await closed.close()
  const outcome = await registerEpisodeNode(closed.url, INPUT)
  assert.equal(outcome.state, "pending")
  assert.equal(outcome.node_id, `chronicle:${EPISODE}`)
  assert.match(outcome.error, /unreachable/)
})

test("HTTP failure on POST resolves pending with the server's error", async () => {
  const server = await makeNodeServer({ post: { status: 500, body: { error: "store exploded" } } })
  try {
    const outcome = await registerEpisodeNode(server.url, INPUT)
    assert.equal(outcome.state, "pending")
    assert.match(outcome.error, /HTTP 500/)
    assert.match(outcome.error, /store exploded/)
  } finally {
    await server.close()
  }
})

test("non-404 GET failure resolves pending without POSTing", async () => {
  const requests = []
  const server = createServer((request, response) => {
    requests.push(request.method)
    response.writeHead(503, { "content-type": "application/json" })
    response.end(JSON.stringify({ error: "warming up" }))
  })
  const url = await new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${server.address().port}`))
  })
  try {
    const outcome = await registerEpisodeNode(url, INPUT)
    assert.equal(outcome.state, "pending")
    assert.match(outcome.error, /HTTP 503/)
    assert.deepEqual(requests, ["GET"])
  } finally {
    await new Promise((done) => server.close(done))
  }
})

test("trailing slashes on the medicine-wheel url are tolerated", async () => {
  const server = await makeNodeServer()
  try {
    const outcome = await registerEpisodeNode(`${server.url}///`, INPUT)
    assert.equal(outcome.state, "registered")
    assert.equal(server.requests[1].url, "/api/nodes")
  } finally {
    await server.close()
  }
})

function makeCeremonyServer({ ceremonyId = "ceremony:test", edgeStatus = 201, noEdgesEndpoint = false } = {}) {
  const requests = []
  const server = createServer((request, response) => {
    let body = ""
    request.on("data", (chunk) => {
      body += chunk
    })
    request.on("end", () => {
      requests.push({ method: request.method, url: request.url, body: body ? JSON.parse(body) : null })
      if (request.method === "POST" && request.url === "/api/ceremonies") {
        response.writeHead(201, { "content-type": "application/json" })
        response.end(JSON.stringify({ id: ceremonyId }))
        return
      }
      if (request.method === "GET" && request.url === `/api/ceremonies/${encodeURIComponent(ceremonyId)}`) {
        response.writeHead(200, { "content-type": "application/json" })
        response.end(JSON.stringify({ ceremony: { id: ceremonyId } }))
        return
      }
      if (request.method === "GET" && request.url?.startsWith("/api/ceremonies/")) {
        response.writeHead(404, { "content-type": "application/json" })
        response.end(JSON.stringify({ error: "not found" }))
        return
      }
      if (request.method === "POST" && request.url === "/api/edges" && noEdgesEndpoint) {
        response.writeHead(404, { "content-type": "application/json" })
        response.end(JSON.stringify({ error: "no edges endpoint" }))
        return
      }
      if (request.method === "POST" && (request.url === "/api/edges" || request.url === "/api/inquiry-weaves")) {
        response.writeHead(edgeStatus, { "content-type": "application/json" })
        response.end(JSON.stringify({ ok: edgeStatus < 400 }))
        return
      }
      response.writeHead(404, { "content-type": "application/json" })
      response.end(JSON.stringify({ error: "not found" }))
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

test("openCeremony posts to /api/ceremonies and returns ceremony id", async () => {
  const server = await makeCeremonyServer({ ceremonyId: "ceremony:opened:1" })
  try {
    const outcome = await openCeremony(server.url, { intention: "birth", direction: "east" })
    assert.deepEqual(outcome, { state: "opened", ceremony_id: "ceremony:opened:1" })
  } finally {
    await server.close()
  }
})

test("getCeremony resolves found and missing states", async () => {
  const server = await makeCeremonyServer({ ceremonyId: "ceremony:opened:2" })
  try {
    const found = await getCeremony(server.url, "ceremony:opened:2")
    assert.equal(found.state, "found")
    const missing = await getCeremony(server.url, "ceremony:missing")
    assert.deepEqual(missing, { state: "missing", ceremony_id: "ceremony:missing" })
  } finally {
    await server.close()
  }
})

test("linkCeremonyToEpisode falls back to /api/inquiry-weaves when /api/edges is absent", async () => {
  const server = await makeCeremonyServer({ noEdgesEndpoint: true })
  try {
    const outcome = await linkCeremonyToEpisode(server.url, "chronicle:ep", "ceremony:test")
    assert.equal(outcome.state, "bound")
    assert.deepEqual(
      server.requests.filter((request) => request.method === "POST").map((request) => request.url),
      ["/api/edges", "/api/inquiry-weaves"],
    )
  } finally {
    await server.close()
  }
})
