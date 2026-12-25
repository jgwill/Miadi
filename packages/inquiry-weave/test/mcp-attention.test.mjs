import { test } from "node:test"
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { createInterface } from "node:readline"
import { readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

import { git, makeChronicleRepos, pushFromOtherHost } from "./door-fixtures.mjs"
import { makeEpisode, makeRoots } from "./fixtures.mjs"

async function startMcp(chronicleRoot) {
  const child = spawn(process.execPath, [fileURLToPath(new URL("../dist/mcp-server.js", import.meta.url))], {
    env: {
      ...process.env,
      MIADI_CHRONICLE_ROOT: chronicleRoot,
      MIADI_INQUIRY_API_BASE: "",
      MW_API_URL_OVERRIDE: "",
      MW_API_URL: "",
      MIADI_CHRONICLE_MW_URL: "",
    },
    stdio: ["pipe", "pipe", "pipe"],
  })
  const lines = createInterface({ input: child.stdout })
  const queue = []
  const waiting = []
  let stderr = ""
  child.stderr.on("data", (chunk) => { stderr += chunk.toString() })
  lines.on("line", (line) => {
    const value = JSON.parse(line)
    const waiter = waiting.shift()
    if (waiter) {
      clearTimeout(waiter.timer)
      waiter.resolve(value)
    }
    else queue.push(value)
  })
  const receive = () => queue.length
    ? Promise.resolve(queue.shift())
    : new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`MCP response timed out: ${stderr}`)), 30_000)
        waiting.push({ resolve, timer })
      })
  const call = async (message) => {
    child.stdin.write(JSON.stringify(message) + "\n")
    return receive()
  }
  return {
    child,
    call,
    close: async () => {
      child.stdin.end()
      await new Promise((resolve) => child.once("exit", resolve))
      lines.close()
    },
  }
}

test("MCP lists, pulls context, and answers through the shared transaction", async () => {
  const roots = await makeRoots()
  const episode = "2026-08-27-episode-631-attention-mcp"
  const dir = await makeEpisode(roots.chronicleRoot, episode)
  await writeFile(join(dir, "context.md"), "# Context\n\nThe discussion needs a human word.\n")
  await writeFile(
    join(dir, "attention.json"),
    JSON.stringify({
      attention: 1,
      items: [{
        id: "human-word",
        question: "What word releases this?",
        unlocks: "The agent may continue.",
        asked: "2026-08-27",
        state: "open",
        answer: null,
        answered_at: null,
        depth: ["context.md#context"],
      }],
    }, null, 2) + "\n",
  )
  const mcp = await startMcp(roots.chronicleRoot)
  try {
    const listedTools = await mcp.call({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} })
    assert.ok(listedTools.result.tools.some((tool) => tool.name === "chronicle_attention_list"))
    assert.ok(listedTools.result.tools.some((tool) => tool.name === "chronicle_attention_get"))
    assert.ok(listedTools.result.tools.some((tool) => tool.name === "chronicle_attention_answer"))

    const listed = await mcp.call({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "chronicle_attention_list", arguments: { episode: "631" } },
    })
    const listBody = JSON.parse(listed.result.content[0].text)
    assert.equal(listBody.count, 1)
    assert.equal(listBody.items[0].id, "human-word")

    const pulled = await mcp.call({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "chronicle_attention_get", arguments: { episode: "ep631", id: "human-word" } },
    })
    const getBody = JSON.parse(pulled.result.content[0].text)
    assert.match(getBody.context[0].excerpt, /discussion needs a human word/)

    const answered = await mcp.call({
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: {
        name: "chronicle_attention_answer",
        arguments: { episode: "631", id: "human-word", answer: "Continue with witnessed consent." },
      },
    })
    const answerBody = JSON.parse(answered.result.content[0].text)
    assert.equal(answerBody.item.state, "answered")
    assert.equal(answerBody.synchronized, false)
    assert.equal(answerBody.projection.state, "pending")
    // This chronicle is in no git checkout: the answer is kept, and the tool says it is not committed.
    assert.equal(answerBody.landing.state, "owed")
    const written = JSON.parse(await readFile(join(dir, "attention.json"), "utf8"))
    assert.equal(written.items[0].answer, "Continue with witnessed consent.")
  } finally {
    await mcp.close()
    await roots.cleanup()
  }
})

test("the answer given through the tool is committed and pushed, its two files and nothing else (jgwill/Miadi#1229)", async () => {
  const repos = await makeChronicleRepos()
  const episode = "2026-12-24-episode-904-the-tool-lands"
  await pushFromOtherHost(repos, episode, { manifest: "episode: 904\ntitle: The tool lands\n" })
  git(repos.gitRoot, "pull", "-q", "--ff-only", "origin", "main")
  const dir = join(repos.chronicleRoot, episode)
  await writeFile(join(dir, "attention.json"), JSON.stringify({ attention: 1, items: [{ id: "word", question: "Which?", unlocks: "It goes on.", asked: "2026-12-24", state: "open", answer: null, answered_at: null, depth: [] }] }) + "\n")
  await writeFile(join(dir, "someone-elses.md"), "not mine\n")
  const mcp = await startMcp(repos.chronicleRoot)
  try {
    const answered = await mcp.call({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "chronicle_attention_answer", arguments: { episode: "904", id: "word", answer: "The private words of an answer." } } })
    const body = JSON.parse(answered.result.content[0].text)
    assert.equal(body.landing.state, "landed", JSON.stringify(body.landing))
    git(repos.gitRoot, "fetch", "-q", "origin")
    const said = git(repos.gitRoot, "show", "--name-only", "--format=%B", "origin/main")
    assert.match(said, /ep904: attention word answered/)
    assert.match(said, /attention\.json/)
    assert.match(said, /\.mw-attention\.json/)
    assert.doesNotMatch(said, /someone-elses|private words/)
  } finally {
    await mcp.close()
    await repos.cleanup()
  }
})
