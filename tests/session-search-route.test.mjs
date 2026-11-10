/**
 * GET /api/session/search (jgwill/Miadi#994): the search `miadi-hooks-interpret
 * search` makes on the host, for a caller that cannot read the capture.
 *
 * Run:
 *   node --experimental-transform-types --test tests/session-search-route.test.mjs
 *
 * The capture is a fixture in a temporary folder.
 */

import { before, test } from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks()

const WRITER = "test-writer-token-jgwill-miadi-994-session-search"
const READER = "test-reader-token-jgwill-miadi-994-session-search"
const A = "7209701b-a118-4ee5-8ca7-ae5489c23be1"
const B = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee"
const jsonl = (...records) => records.map((r) => JSON.stringify(r)).join("\n") + "\n"

let route
let root

function session(id, ageSeconds, files) {
  const dir = join(root, id)
  mkdirSync(dir)
  const when = Date.now() / 1000 - ageSeconds
  for (const [name, text] of Object.entries(files)) {
    writeFileSync(join(dir, name), text)
    utimesSync(join(dir, name), when, when)
  }
}

before(async () => {
  root = join(mkdtempSync(join(tmpdir(), "miadi-994-")), "sessiondata")
  mkdirSync(join(root, "data"), { recursive: true })
  writeFileSync(
    join(root, "data", "terminal_bindings.jsonl"),
    jsonl(
      { at: "2026-11-10T16:44:39Z", event: "session.start", agent: "claude", host: "gaia", session_id: A, name: { name: "t8-bug-resource-addresser-in-konsole" }, team: { id: "T8", source: "name" }, cwd: "/home/someone/secret", argv: ["claude"], pid: 42, transcript_path: "/home/someone/t.jsonl" },
      { at: "2026-11-10T12:00:00Z", event: "session.start", agent: "claude", host: "gaia", session_id: B, name: { name: "mino-inventory" }, team: { id: "T1", source: "folder" } },
    ),
  )
  const base = { session_id: A, cwd: "/home/someone/secret", transcript_path: "/home/someone/t.jsonl", prompt_id: "p1" }
  session(A, 60, {
    "_claude_user_inputs.jsonl": jsonl({ ...base, hook_event_name: "UserPromptSubmit", prompt: "The link opens nothing in Konsole" }),
    "_claude_PreToolUse.jsonl": jsonl({ ...base, hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "pgrep -x konsole -a" } }),
    "_claude_files_written.jsonl": jsonl({ timestamp: "2026-11-10T16:50:28Z", session_id: A, prompt_id: "p1", tool_name: "Edit", kind: "changed", path: "/a/src/Miadi-18/app/chronicle/lib/konsole-dsl.ts", copy: "written/a/src/Miadi-18/app/chronicle/lib/konsole-dsl.ts" }),
    "_claude_publications.jsonl": jsonl({ timestamp: "2026-11-10T16:53:07Z", session_id: A, prompt_id: "p1", kind: "commit", sha: "b746c9a4ca5fcc21c1d6dab7d073e099818cf2a2", branch: "main", repo: "jgwill/Miadi", dir: "/home/someone/secret", subject: "A reference Konsole opens reaches its episode" }),
  })
  session(B, 30, { "_claude_user_inputs.jsonl": jsonl({ session_id: B, hook_event_name: "UserPromptSubmit", prompt: "Inventory the tide sessions" }) })
  process.env.MIADI_SESSION_DIR = root
  process.env.MIADI_API_TOKEN_WRITER = WRITER
  process.env.MIADI_API_TOKEN_READER = READER
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  delete process.env.MIADI_TRUST_TAILNET_SERVICE
  route = await importRoute("app/api/session/search/route.ts")
})

const req = (path, token) => new Request(`https://miadi.example${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {} })

test("without a token, and with the reader token, the search is refused", async () => {
  assert.equal((await route.GET(req("/api/session/search?q=Konsole"))).status, 401)
  const reader = await route.GET(req("/api/session/search?q=Konsole", READER))
  assert.ok([401, 403].includes(reader.status), `reader got ${reader.status}`)
})

test("the writer gets the sessions that hold the words, with their moments, as the command gives them", async () => {
  const res = await route.GET(req("/api/session/search?q=konsole&moments=10", WRITER))
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.deepEqual(body.sessions.map((s) => s.session_id), [A])
  assert.equal(body.count, 1)
  const [a] = body.sessions
  assert.equal(a.team, "T8")
  assert.equal(a.name, "t8-bug-resource-addresser-in-konsole")
  assert.deepEqual(Object.keys(a.by_kind).sort(), ["command", "commit", "file", "prompt"])
  const commit = a.moments.find((m) => m.kind === "commit")
  assert.equal(commit.repo, "jgwill/Miadi")
  assert.equal(commit.ref, "b746c9a4ca5fcc21c1d6dab7d073e099818cf2a2")
  assert.equal(body.bounds.stopped, "complete")
  assert.equal(body.bounds.budget_ms, 20000, "an HTTP caller gets an answer inside the connector's wait")
  assert.deepEqual(body.bounds.terms, ["konsole"])
})

test("the capture's location and process details stay on the host", async () => {
  const text = await (await route.GET(req("/api/session/search?q=Konsole&moments=50", WRITER))).text()
  for (const leak of [root, "/home/someone", "secret", "transcript_path", "\"pid\"", "argv", "written/a/src", "\"root\""]) {
    assert.ok(!text.includes(leak), `leaked ${leak}`)
  }
  assert.ok(text.includes("/a/src/Miadi-18/app/chronicle/lib/konsole-dsl.ts"), "the file a session wrote is what was found")
})

test("filters: kind, team, session, since; and the bound is named", async () => {
  const ids = async (q) => (await (await route.GET(req(`/api/session/search?${q}`, WRITER))).json()).sessions.map((s) => s.session_id)
  assert.deepEqual(await ids("q=Konsole&kind=commit"), [A])
  assert.deepEqual(await ids("q=Konsole&team=T1"), [])
  assert.deepEqual(await ids("q=Konsole&session=7209701b"), [A])
  assert.deepEqual(await ids("q=Inventory&since=1h"), [B])
  const capped = await (await route.GET(req("/api/session/search?q=Konsole&moments=1", WRITER))).json()
  assert.equal(capped.sessions[0].moments.length, 1)
  assert.ok(capped.sessions[0].matched > 1, "the total survives the cap")
})

test("a query without words, an unknown kind or an unreadable time is the caller's 400", async () => {
  const status = async (q) => (await route.GET(req(`/api/session/search?${q}`, WRITER))).status
  assert.equal(await status("q=%20"), 400)
  assert.equal(await status("q=Konsole&kind=tweet"), 400)
  assert.equal(await status("q=Konsole&since=soon"), 400)
})
