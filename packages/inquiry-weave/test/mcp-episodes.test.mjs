import { test } from "node:test"
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { createServer } from "node:http"
import { createInterface } from "node:readline"
import { existsSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { git, makeChronicleRepos, makeWheel } from "./door-fixtures.mjs"
import { makeHost } from "./universes.mjs"

async function startMcp(env) {
  const child = spawn(process.execPath, [fileURLToPath(new URL("../dist/mcp-server.js", import.meta.url))], {
    env: {
      ...process.env,
      MIADI_CHRONICLE_ROOT: "",
      MIADI_INQUIRY_API_BASE: "",
      MIADI_INQUIRY_THREADS_BASE: "",
      MIADI_INQUIRY_ISSUES_BASE: "",
      MW_API_URL_OVERRIDE: "",
      MW_API_URL: "",
      MIADI_CHRONICLE_MW_URL: "",
      MIADI_API_TOKEN_WRITER: "",
      ...env,
    },
    stdio: ["pipe", "pipe", "pipe"],
  })
  const lines = createInterface({ input: child.stdout })
  const queue = []
  const waiting = []
  let stderr = ""
  child.stderr.on("data", (chunk) => {
    stderr += chunk.toString()
  })
  lines.on("line", (line) => {
    const value = JSON.parse(line)
    const waiter = waiting.shift()
    if (waiter) {
      clearTimeout(waiter.timer)
      waiter.resolve(value)
    } else queue.push(value)
  })
  const receive = () =>
    queue.length
      ? Promise.resolve(queue.shift())
      : new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error(`MCP response timed out: ${stderr}`)), 20000)
          waiting.push({ resolve, timer })
        })
  let id = 0
  const call = async (name, args) => {
    id += 1
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method: "tools/call", params: { name, arguments: args } }) + "\n")
    const reply = await receive()
    return { ...reply, body: JSON.parse(reply.result.content[0].text.replace(/^error: /, '"error: ') === reply.result.content[0].text ? reply.result.content[0].text : JSON.stringify(reply.result.content[0].text)) }
  }
  const list = async () => {
    id += 1
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method: "tools/list", params: {} }) + "\n")
    return receive()
  }
  return {
    call,
    list,
    close: async () => {
      child.stdin.end()
      await new Promise((resolve) => child.once("exit", resolve))
      lines.close()
    },
  }
}

test("MCP lists the seven episode tools and mints through the library when the chronicle is on disk", async (t) => {
  const repos = await makeChronicleRepos()
  const wheel = await makeWheel()
  const mcp = await startMcp({ MIADI_CHRONICLE_ROOT: repos.chronicleRoot, MIADI_CHRONICLE_MW_URL: wheel.url })
  t.after(async () => {
    await mcp.close()
    await wheel.close()
    await repos.cleanup()
  })
  const listed = await mcp.list()
  const names = listed.result.tools.map((tool) => tool.name)
  for (const expected of [
    "chronicle_episode_number",
    "chronicle_episode_mint",
    "chronicle_episode_status",
    "chronicle_episode_land",
    "chronicle_episode_lineage",
    "chronicle_episode_inquiry",
    "chronicle_episode_register",
    "chronicle_person",
    "chronicle_circle",
    "chronicle_screenwalk",
    "chronicle_episode_audience",
  ]) {
    assert.ok(names.includes(expected), expected)
  }

  const number = await mcp.call("chronicle_episode_number", {})
  assert.equal(number.body.next, 1)

  const dry = await mcp.call("chronicle_episode_mint", { title: "over stdio", goal: "g", references: ["jgwill/Miadi#621"], number: 40, dryRun: true })
  assert.equal(dry.body.dryRun, true)
  assert.equal(existsSync(join(repos.chronicleRoot, dry.body.identity.name)), false)

  const minted = await mcp.call("chronicle_episode_mint", { title: "over stdio", goal: "g", references: ["jgwill/Miadi#621"], number: 40 })
  assert.equal(minted.result.isError, undefined, JSON.stringify(minted.result).slice(0, 400))
  assert.equal(minted.body.ok, true, JSON.stringify(minted.body.closing))
  assert.equal(git(repos.gitRoot, "log", "-1", "--format=%s"), "ep40: over stdio")

  const status = await mcp.call("chronicle_episode_status", { episode: "ep40" })
  assert.equal(status.body.ok, true)

  const audience = await mcp.call("chronicle_episode_audience", { episodes: ["40"] })
  assert.equal(audience.body.episodes[0].audience, "community")
  const opening = await mcp.call("chronicle_episode_audience", { episodes: ["40"], set: "public", because: "asked" })
  assert.equal(opening.body.episodes[0].state, "confirm")

  const refused = await mcp.call("chronicle_episode_mint", { title: "twin", goal: "g", references: ["x/y#1"], number: 40 })
  assert.equal(refused.result.isError, true)
  assert.match(refused.result.content[0].text, /already resolves/)
})

test("MCP forwards the episode tools over HTTP when no chronicle is on this host", async (t) => {
  const seen = []
  const app = createServer((request, response) => {
    let body = ""
    request.on("data", (chunk) => {
      body += chunk
    })
    request.on("end", () => {
      seen.push({ method: request.method, url: request.url, auth: request.headers.authorization, body: body ? JSON.parse(body) : null })
      response.writeHead(request.method === "POST" && request.url === "/api/chronicle/episodes" ? 201 : 200, { "content-type": "application/json" })
      response.end(JSON.stringify({ forwarded: true, url: request.url }))
    })
  })
  const base = await new Promise((resolve) => app.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${app.address().port}`)))
  const mcp = await startMcp({ MIADI_INQUIRY_API_BASE: base, MIADI_API_TOKEN_WRITER: "writer-token-for-the-test" })
  t.after(async () => {
    await mcp.close()
    await new Promise((done) => app.close(done))
  })

  const minted = await mcp.call("chronicle_episode_mint", { title: "remote", goal: "g", references: ["jgwill/Miadi#621"], number: 9 })
  assert.equal(minted.body.forwarded, true)
  assert.equal(seen[0].method, "POST")
  assert.equal(seen[0].url, "/api/chronicle/episodes")
  assert.equal(seen[0].auth, "Bearer writer-token-for-the-test")
  assert.equal(seen[0].body.number, 9)

  await mcp.call("chronicle_episode_status", { episode: "ep9" })
  assert.equal(seen[1].url, "/api/chronicle/episodes/ep9")
  await mcp.call("chronicle_episode_lineage", { episode: "ep9", field: "continues_from", to: "ep8", relation: "r" })
  assert.equal(seen[2].url, "/api/chronicle/episodes/ep9/lineage")
  assert.equal(seen[2].body.field, "continues_from")
  await mcp.call("chronicle_episode_number", { number: 9 })
  assert.equal(seen[3].url, "/api/chronicle/episodes?number=9")
})

test("MCP episode tools name both variables when neither is set", async (t) => {
  const mcp = await startMcp({})
  t.after(() => mcp.close())
  const reply = await mcp.call("chronicle_episode_number", {})
  assert.equal(reply.result.isError, true)
  assert.match(reply.result.content[0].text, /MIADI_CHRONICLE_ROOT/)
  assert.match(reply.result.content[0].text, /MIADI_INQUIRY_API_BASE/)
})

test("MCP issue tools read MIADI_INQUIRY_ISSUES_BASE, and the episode tools stay on the door (jgwill/Miadi#722)", async (t) => {
  const listen = (seen, name) => {
    const app = createServer((request, response) => {
      seen.push(request.url)
      response.writeHead(200, { "content-type": "application/json" })
      response.end(JSON.stringify({ from: name, url: request.url }))
    })
    return new Promise((resolve) => app.listen(0, "127.0.0.1", () => resolve({ app, base: `http://127.0.0.1:${app.address().port}` })))
  }
  const doorSeen = []
  const threadsSeen = []
  const door = await listen(doorSeen, "door")
  const threads = await listen(threadsSeen, "threads")
  const mcp = await startMcp({ MIADI_INQUIRY_API_BASE: door.base, MIADI_INQUIRY_ISSUES_BASE: `${threads.base}/` })
  t.after(async () => {
    await mcp.close()
    await new Promise((done) => door.app.close(done))
    await new Promise((done) => threads.app.close(done))
  })

  const issue = await mcp.call("inquiry_get_issue", { issueId: 270 })
  assert.equal(JSON.parse(issue.result.content[0].text).from, "threads")
  await mcp.call("inquiry_list_issues", { state: "open" })
  // The 0.16.2 names still answer, unlisted.
  await mcp.call("inquiry_get_thread", { issueId: 271 })
  assert.deepEqual(threadsSeen, ["/api/inquiry/270", "/api/inquiry?state=open", "/api/inquiry/271"])
  const listed = (await mcp.list()).result.tools.map((tool) => tool.name)
  assert.ok(listed.includes("inquiry_get_issue") && listed.includes("inquiry_list_issues"))
  assert.ok(!listed.includes("inquiry_get_thread") && !listed.includes("inquiry_list_threads"))

  await mcp.call("chronicle_episode_status", { episode: "ep9" })
  assert.deepEqual(doorSeen, ["/api/chronicle/episodes/ep9"])
})

test("MCP issue tools fall back to MIADI_INQUIRY_THREADS_BASE, then MIADI_INQUIRY_API_BASE", async (t) => {
  const seen = []
  const app = createServer((request, response) => {
    seen.push(request.url)
    response.writeHead(200, { "content-type": "application/json" })
    response.end("{}")
  })
  const base = await new Promise((resolve) => app.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${app.address().port}`)))
  const mcp = await startMcp({ MIADI_INQUIRY_API_BASE: "http://127.0.0.1:9", MIADI_INQUIRY_THREADS_BASE: base })
  const fallback = await startMcp({ MIADI_INQUIRY_API_BASE: base })
  t.after(async () => {
    await mcp.close()
    await fallback.close()
    await new Promise((done) => app.close(done))
  })
  await mcp.call("inquiry_get_issue", { issueId: 5 })
  await fallback.call("inquiry_get_issue", { issueId: 6 })
  assert.deepEqual(seen, ["/api/inquiry/5", "/api/inquiry/6"])
})

import { makeEpisode, makeRoots } from "./fixtures.mjs"

test("chronicle_resolve answers an episode, a ceremony and a circle as `resolve --json` does (jgwill/Miadi#680)", async (t) => {
  const roots = await makeRoots()
  await makeEpisode(roots.chronicleRoot, "2026-09-17-episode-349-miadi-conducts-a-ceremony")
  const mcp = await startMcp({ MIADI_CHRONICLE_ROOT: roots.chronicleRoot, MIADI_URL_BASE: "https://public.example", MIADI_CHRONICLE_MW_URL: "http://wheel.example" })
  t.after(async () => {
    await mcp.close()
    await roots.cleanup()
  })
  const names = (await mcp.list()).result.tools.map((tool) => tool.name)
  assert.ok(names.includes("chronicle_resolve"))

  const episode = (await mcp.call("chronicle_resolve", { uri: "miadi-chronicle:349/ceremonies" })).body
  assert.equal(episode.resolution.target.name, "2026-09-17-episode-349-miadi-conducts-a-ceremony")
  assert.equal(episode.parsed.artifact, "ceremonies")
  assert.ok(episode.destinations.some((d) => d.url === "http://wheel.example/api/ceremonies?episode_path=2026-09-17-episode-349-miadi-conducts-a-ceremony"))

  const ceremony = (await mcp.call("chronicle_resolve", { uri: "miadi-ceremony://c63c657a-be40-443a-b20f-bcbdf9da9d30", base: "public" })).body
  assert.equal(ceremony.canonical, "miadi-ceremony:c63c657a-be40-443a-b20f-bcbdf9da9d30")
  assert.equal(ceremony.open, "https://public.example/ceremony/c63c657a-be40-443a-b20f-bcbdf9da9d30")

  const circle = (await mcp.call("chronicle_resolve", { uri: "miadi-circle:circle:1:ab" })).body
  assert.ok(circle.destinations.some((d) => d.url === "http://wheel.example/api/nodes/circle%3A1%3Aab"))

  const refused = await mcp.call("chronicle_resolve", { uri: "miadi-ceremony:a b" })
  assert.equal(refused.result.isError, true)
})

test("a session in another universe is refused by the Chronicle's tools, and one in the first is not (jgwill/Miadi#1264)", async (t) => {
  const host = await makeHost(t)
  const ask = async (universe) => {
    const mcp = await startMcp({ ...host.env, MIADI_UNIVERSE: universe })
    try {
      return (await mcp.call("chronicle_attention_list", {})).result
    } finally {
      await mcp.close()
    }
  }
  const [other, nobody, first] = await Promise.all([ask("harbour-test"), ask("nobody-test"), ask("miadi")])
  assert.match(other.content[0].text, /this session is in the universe 'harbour-test'.*Nothing was done/)
  assert.match(nobody.content[0].text, /Nothing here is open to you/)
  assert.ok(!first.isError, first.content[0].text)
})
