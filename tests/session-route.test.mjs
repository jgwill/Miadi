/**
 * GET /api/session and GET /api/session/{id} (jgwill/Miadi#746).
 *
 * Run:
 *   node --experimental-transform-types --test tests/session-route.test.mjs
 *
 * The binding line and the inventory are fixtures in a temporary folder; no
 * live registry is read (MIADI_SESSION_REGISTRIES=none), so nothing on this
 * host leaks into the answers.
 */

import { before, test } from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks()

const WRITER = "test-writer-token-jgwill-miadi-746-session-routes"
const READER = "test-reader-token-jgwill-miadi-746-session-routes"
const A = "11111111-2222-4333-8444-555555555555"
const B = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee"
const EP = "2026-10-19-episode-560-the-circle-that-makes-room"
const line = (o) => JSON.stringify({ host: "gaia", agent: "claude", ...o })

let list
let one

before(async () => {
  const base = mkdtempSync(join(tmpdir(), "miadi-746-"))
  const root = join(base, "sessiondata")
  const inventory = join(base, "inventory")
  mkdirSync(join(root, "data"), { recursive: true })
  mkdirSync(inventory, { recursive: true })
  writeFileSync(
    join(root, "data", "terminal_bindings.jsonl"),
    [
      line({ at: "2026-10-19T10:00:00Z", event: "session.start", session_id: A, name: { name: "review-261019-connector" }, tmux: { session: "review-261019-connector", window: 0, pane: 0, pane_id: "%10" }, team: { id: "T4", source: "folder" }, episode: { id: EP, source: "cwd" }, cwd: "/home/someone/secret", argv: ["claude"], pid: 42, transcript_path: "/home/someone/t.jsonl" }),
      line({ at: "2026-10-19T11:00:00Z", event: "session.end", session_id: A, episode: { id: EP, source: "cwd" } }),
      line({ at: "2026-10-19T12:00:00Z", event: "session.start", session_id: B, name: { name: "mino-inventory" }, tmux: { session: "mino-inventory", window: 0, pane: 0, pane_id: "%11" }, team: { id: "T3", source: "folder" } }),
    ].join("\n") + "\n",
  )
  writeFileSync(
    join(inventory, `${A}.json`),
    JSON.stringify({
      session_id: A,
      status: "complete",
      mission: "Build the read-only session slice",
      date: "2026-10-19",
      repo: "jgwill/Miadi",
      circle: "engineering",
      team: "T4",
      disposition: { proposed: "b", decided: "a", decided_by: "William", decided_at: "2026-10-19" },
      links: {
        evidence: [{ ref: "miadi-review:4804bd57-7d6d-4d24-8863-31a59bdea7c9" }, { ref: "file:/src/_sessiondata/x/_claude_user_inputs.jsonl#1" }],
        trace: [{ ref: "jgwill/Miadi@b746c9a4" }, { ref: "jgwill/miadi-orchestration-kit@e43b9b0" }],
      },
      related: { episodes: ["miadi-chronicle://557"], issues: ["jgwill/Miadi#595"] },
      missions: [{ id: "miadiRun-2611101620-given-to-a.v1", how: "received" }, { id: "miadiRun-elsewhere.v2", how: "received", episode: "miadi-chronicle://564" }],
      capabilities: [{ capability: "miadi-capability://jgwill/Miadi/package/@miadi/inquiry-weave", relation: "revises", evidence: ["jgwill/Miadi@b746c9a4"] }],
      work_completed: [{ title: "Routes written" }],
      next_steps: [{ title: "Receipt on #746", waits_on: "William" }],
    }),
  )
  const runs = join(base, "missions")
  const mission = (id, o) => {
    mkdirSync(join(runs, id), { recursive: true })
    writeFileSync(
      join(runs, id, "mission.json"),
      JSON.stringify({
        schema: "miadi-run/mission@1",
        id,
        state: "launched",
        prompt: { domain: "eng", name: id.replace(/\.v\d+$/, ""), version: 1, reference: `miadi-tracing:eng/prompt/${id}`, sha256: "x" },
        trace: { domain: "eng", id: "t", reference: "miadi-tracing:eng/trace/t" },
        episode: { ref: "568" },
        prepared_at: "2026-11-10T21:00:00Z",
        observations: [],
        ...o,
      }),
    )
  }
  // A was given one mission, and signed (prepared) another given to B.
  mission("miadiRun-2611101620-given-to-a.v1", { launch: { authorized_by: "Guillaume", at: "2026-11-10T21:28:18.047Z", executed: true, claude_session_id: A } })
  mission("miadiRun-2611101650-given-to-b.v1", { prepared_by: A, launch: { authorized_by: "Guillaume", at: "2026-11-10T21:50:23.467Z", executed: true, claude_session_id: B } })
  process.env.MIADI_RUN_HOME = runs
  process.env.MIADI_SESSION_DIR = root
  process.env.MIADI_SESSION_INVENTORY_DIR = inventory
  process.env.MIADI_SESSION_REGISTRIES = "none"
  process.env.MIADI_API_TOKEN_WRITER = WRITER
  process.env.MIADI_API_TOKEN_READER = READER
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  delete process.env.MIADI_TRUST_TAILNET_SERVICE
  list = await importRoute("app/api/session/route.ts")
  one = await importRoute("app/api/session/[id]/route.ts")
})

const req = (path, token) => new Request(`https://miadi.example${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {} })
const ctx = (id) => ({ params: Promise.resolve({ id }) })

test("without a token, and with the reader token, the session list is refused", async () => {
  assert.equal((await list.GET(req("/api/session"))).status, 401)
  const reader = await list.GET(req("/api/session", READER))
  assert.ok([401, 403].includes(reader.status), `reader got ${reader.status}`)
})

test("the writer reads every session, newest first, with record and live apart", async () => {
  const res = await list.GET(req("/api/session", WRITER))
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.equal(body.total, 2)
  assert.deepEqual(body.sessions.map((s) => s.session_id), [B, A])
  const a = body.sessions.find((s) => s.session_id === A)
  assert.equal(a.ref, `session:${A}`)
  assert.equal(a.intention, "Build the read-only session slice")
  assert.equal(a.accountable_circle, "engineering")
  assert.equal(a.work_status, "complete")
  assert.equal(a.runtime_status, "ended")
  assert.equal(a.closure_status, "decided:exit")
  assert.equal(a.live, null)
  assert.equal(a.record.disposition.proposed, "b")
  assert.deepEqual(a.review_refs, ["miadi-review:4804bd57-7d6d-4d24-8863-31a59bdea7c9"])
  assert.equal(a.episode.folder, EP)
  const b = body.sessions.find((s) => s.session_id === B)
  assert.equal(b.work_status, "unrecorded")
  assert.equal(b.runtime_status, "not_running")
  assert.equal(b.closure_status, "open")
  assert.equal(b.accountable_circle, null, "no circle is inferred from a team")
})

test("no path, cwd, argv, pid or transcript leaves the host", async () => {
  const text = await (await list.GET(req("/api/session", WRITER))).text()
  for (const leak of ["/home/someone", "secret", "transcript_path", "\"pid\"", "argv", "/src/_sessiondata/x"]) {
    assert.ok(!text.includes(leak), `leaked ${leak}`)
  }
  assert.ok(text.includes("file:_claude_user_inputs.jsonl#1"), "a file reference keeps its name only")
})

test("filters: episode, team, status and text", async () => {
  const get = async (q) => (await (await list.GET(req(`/api/session?${q}`, WRITER))).json()).sessions.map((s) => s.session_id)
  assert.deepEqual(await get(`episode=${EP}`), [A])
  assert.deepEqual(await get("team=T3"), [B])
  assert.deepEqual(await get("status=complete"), [A])
  assert.deepEqual(await get("status=not_running"), [B])
  assert.deepEqual(await get("q=read-only"), [A])
  assert.deepEqual(await get("limit=1"), [B])
})

test("one session by id, session: prefix accepted; unknown is 404, malformed is 400", async () => {
  const res = await one.GET(req(`/api/session/${A}`, WRITER), ctx(A))
  assert.equal(res.status, 200)
  assert.equal((await res.json()).session.session_id, A)
  assert.equal((await one.GET(req("/x", WRITER), ctx(`session:${B}`))).status, 200)
  assert.equal((await one.GET(req("/x", WRITER), ctx("99999999-2222-4333-8444-555555555555"))).status, 404)
  assert.equal((await one.GET(req("/x", WRITER), ctx("../etc"))).status, 400)
  assert.equal((await one.GET(req("/x"), ctx(A))).status, 401)
})

test("one session lists its missions by kind of link, its commits and the record's related episodes (jgwill/Miadi#993)", async () => {
  const a = (await (await one.GET(req(`/api/session/${A}`, WRITER), ctx(A))).json()).session
  assert.deepEqual(a.missions, [
    { id: "miadiRun-2611101620-given-to-a.v1", how: "received", source: "mission_record", state: "launched", episode: "miadi-chronicle://568", given_at: "2026-11-10T21:28:18.047Z" },
    { id: "miadiRun-2611101650-given-to-b.v1", how: "signed", source: "mission_record", state: "launched", episode: "miadi-chronicle://568" },
    { id: "miadiRun-elsewhere.v2", how: "received", source: "inventory_record", episode: "miadi-chronicle://564" },
  ])
  assert.deepEqual(a.episodes, [EP, "miadi-chronicle://557"])
  assert.deepEqual(a.commits, ["jgwill/Miadi@b746c9a4", "jgwill/miadi-orchestration-kit@e43b9b0"])
  assert.deepEqual(a.related.issues, ["jgwill/Miadi#595"])
  assert.equal(a.capabilities[0].relation, "revises")
  const b = (await (await one.GET(req(`/api/session/${B}`, WRITER), ctx(B))).json()).session
  assert.deepEqual(b.missions.map((m) => [m.id, m.how, m.given_at]), [["miadiRun-2611101650-given-to-b.v1", "received", "2026-11-10T21:50:23.467Z"]])
  assert.deepEqual(b.commits, [])
})
