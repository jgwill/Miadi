/**
 * Fixtures for the episode door: a bare "origin", a working clone that plays
 * the server's chronicle checkout, a second clone that plays another host, and
 * a stub medicine wheel. Nothing here touches /srv/miadi/episodes or the real
 * wheel — the tests refuse to run against them by construction (every path is a
 * fresh mkdtemp under MIADI_TEST_TMP or the OS tmpdir).
 */

import { execFileSync } from "node:child_process"
import { createServer } from "node:http"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

export function git(cwd, ...args) {
  return execFileSync("git", ["-C", cwd, ...args], {
    encoding: "utf8",
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    stdio: ["ignore", "pipe", "pipe"],
  }).trim()
}

function identity(cwd) {
  git(cwd, "config", "user.name", "door-test")
  git(cwd, "config", "user.email", "door-test@example.invalid")
}

/**
 * origin (bare) ← server clone (`gitRoot`, chronicle at `<gitRoot>/miadi-chronicle`)
 *               ← other host clone (`otherRoot`)
 */
export async function makeChronicleRepos({ withHook = false } = {}) {
  const base = await mkdtemp(join(process.env.MIADI_TEST_TMP ?? tmpdir(), "episode-door-"))
  const origin = join(base, "origin.git")
  const gitRoot = join(base, "server")
  const otherRoot = join(base, "other")
  await mkdir(origin, { recursive: true })
  execFileSync("git", ["init", "--bare", "--initial-branch=main", origin], { stdio: "ignore" })

  execFileSync("git", ["clone", "--quiet", origin, gitRoot], { stdio: "ignore" })
  identity(gitRoot)
  git(gitRoot, "checkout", "-q", "-b", "main")
  const chronicleRoot = join(gitRoot, "miadi-chronicle")
  await mkdir(chronicleRoot, { recursive: true })
  await writeFile(join(chronicleRoot, "AGENTS.md"), "# chronicle fixture\n")
  await writeFile(join(gitRoot, "README.md"), "fixture\n")
  git(gitRoot, "add", "--", "README.md", "miadi-chronicle/AGENTS.md")
  git(gitRoot, "commit", "-q", "-m", "fixture: chronicle root")
  git(gitRoot, "push", "-q", "-u", "origin", "main")

  execFileSync("git", ["clone", "--quiet", origin, otherRoot], { stdio: "ignore" })
  identity(otherRoot)

  if (withHook) {
    // The chronicle's reference-transaction hook: refuse non-fast-forward
    // moves of main. Reproduced minimally so the tests prove the door never
    // trips it.
    const hooks = join(gitRoot, ".githooks")
    await mkdir(hooks, { recursive: true })
    const hook = join(hooks, "reference-transaction")
    await writeFile(
      hook,
      [
        "#!/usr/bin/env bash",
        'set -u; [ "${1:-}" = "prepared" ] || exit 0',
        "ZERO=0000000000000000000000000000000000000000; verdict=0",
        "while read -r old new ref; do",
        '  [ "$ref" = "refs/heads/main" ] || continue',
        '  [ "$old" = "$ZERO" ] && continue; [ "$old" = "$new" ] && continue',
        '  if git merge-base --is-ancestor "$old" "$new" 2>/dev/null; then continue; fi',
        '  echo "REFUSED: non-fast-forward move of main" >&2; verdict=1',
        "done; exit $verdict",
        "",
      ].join("\n"),
      { mode: 0o755 },
    )
    git(gitRoot, "config", "core.hooksPath", ".githooks")
  }

  return {
    base,
    origin,
    gitRoot,
    chronicleRoot,
    otherRoot,
    cleanup: () => rm(base, { recursive: true, force: true }),
  }
}

/** Commit an episode directory on the OTHER host and push it, so origin moves. */
export async function pushFromOtherHost(repos, episodeName, { manifest = "episode: 0\n" } = {}) {
  git(repos.otherRoot, "pull", "-q", "--rebase", "origin", "main")
  const dir = join(repos.otherRoot, "miadi-chronicle", episodeName)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, "episode.yaml"), manifest)
  git(repos.otherRoot, "add", "--", `miadi-chronicle/${episodeName}/episode.yaml`)
  git(repos.otherRoot, "commit", "-q", "-m", `other host: ${episodeName}`)
  git(repos.otherRoot, "push", "-q", "origin", "main")
  return dir
}

/**
 * A stub wheel: GET /api/nodes/<id> (404 then 200 once registered),
 * GET /api/nodes?kind=… (list), POST /api/nodes, PATCH /api/nodes/<id>
 * (metadata merges, as the wheel does), GET/POST/PATCH /api/edges,
 * POST /api/inquiry-weaves. Records every request.
 */
export async function makeWheel({ nodes = [], edges = [], down = false } = {}) {
  const store = { nodes: new Map(nodes.map((node) => [node.id, node])), edges: [...edges], weaves: [] }
  const requests = []
  const server = createServer((request, response) => {
    let body = ""
    request.on("data", (chunk) => {
      body += chunk
    })
    request.on("end", () => {
      const url = new URL(request.url, "http://stub")
      const parsed = body ? JSON.parse(body) : null
      requests.push({ method: request.method, path: url.pathname, query: Object.fromEntries(url.searchParams), body: parsed })
      const json = (status, payload) => {
        response.writeHead(status, { "content-type": "application/json" })
        response.end(JSON.stringify(payload))
      }
      if (down) {
        request.socket.destroy()
        return
      }
      if (request.method === "GET" && url.pathname === "/api/nodes") {
        const kind = url.searchParams.get("kind")
        const list = [...store.nodes.values()].filter((node) => !kind || node.metadata?.kind === kind)
        return json(200, { provider: "stub", count: list.length, total: store.nodes.size, matched: list.length, truncated: false, nodes: list })
      }
      if (request.method === "GET" && url.pathname.startsWith("/api/nodes/")) {
        const id = decodeURIComponent(url.pathname.slice("/api/nodes/".length))
        const node = store.nodes.get(id)
        return node ? json(200, { node }) : json(404, { error: `Node not found: ${id}` })
      }
      if (request.method === "PATCH" && url.pathname.startsWith("/api/nodes/")) {
        const id = decodeURIComponent(url.pathname.slice("/api/nodes/".length))
        const node = store.nodes.get(id)
        if (!node) return json(404, { error: `Node not found: ${id}` })
        const merged = { ...node, ...parsed, metadata: { ...(node.metadata ?? {}), ...(parsed.metadata ?? {}) } }
        store.nodes.set(id, merged)
        return json(200, { node: merged })
      }
      if (request.method === "POST" && url.pathname === "/api/nodes") {
        store.nodes.set(parsed.id, parsed)
        return json(201, { success: true })
      }
      if (request.method === "GET" && url.pathname === "/api/edges") {
        // The wheel pages a bare list at 100 rows (lib/api-paging.ts parseLimit).
        const limit = url.searchParams.get("limit")
        return json(200, limit === "all" ? store.edges : store.edges.slice(0, Number(limit) || 100))
      }
      if (request.method === "POST" && url.pathname === "/api/edges") {
        // One ordered pair is one edge: the wheel replaces it and says so.
        const at = store.edges.findIndex((edge) => edge.from_id === parsed.from_id && edge.to_id === parsed.to_id)
        if (at >= 0) store.edges[at] = parsed
        else store.edges.push(parsed)
        return json(201, { success: true, replaced: at >= 0 })
      }
      if (request.method === "PATCH" && url.pathname === "/api/edges") {
        const at = store.edges.findIndex((edge) => edge.from_id === url.searchParams.get("from") && edge.to_id === url.searchParams.get("to"))
        if (at < 0) return json(404, { error: "No relation exists" })
        store.edges[at] = { ...store.edges[at], ...parsed }
        return json(200, { success: true, edge: store.edges[at] })
      }
      if (request.method === "DELETE" && url.pathname === "/api/edges") {
        const at = store.edges.findIndex((edge) => edge.from_id === url.searchParams.get("from") && edge.to_id === url.searchParams.get("to"))
        if (at < 0) return json(404, { error: "No relation exists" })
        store.edges.splice(at, 1)
        return json(200, { success: true })
      }
      if (request.method === "POST" && url.pathname === "/api/inquiry-weaves") {
        store.weaves.push(parsed)
        return json(201, { success: true })
      }
      json(404, { error: `stub wheel has no ${request.method} ${url.pathname}` })
    })
  })
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      resolve({
        url: `http://127.0.0.1:${server.address().port}`,
        requests,
        store,
        close: () => new Promise((done) => server.close(done)),
      })
    })
  })
}

export function chronicleCard(name, extra = {}) {
  return {
    id: `chronicle:${name}`,
    type: "knowledge",
    name,
    description: "",
    direction: "north",
    metadata: { contract: "miadi.artifact-ref.v1", kind: "chronicle_episode", parent_id: "chronicle:miadi-chronicle", ...extra },
  }
}

/**
 * A stub review service: GET /review/<id>/json[?v=N] answers the public JSON
 * shape (packages/review-service/app/lib/public-review.ts buildReviewJson).
 */
export async function makeReviewService(reviews = {}) {
  const requests = []
  const server = createServer((request, response) => {
    const url = new URL(request.url, "http://stub")
    requests.push({ method: request.method, path: url.pathname, query: Object.fromEntries(url.searchParams) })
    const match = /^\/review\/([^/]+)\/json$/.exec(url.pathname)
    const review = match ? reviews[match[1]] : undefined
    if (!review) {
      response.writeHead(404, { "content-type": "text/plain" })
      return response.end("Review not found.")
    }
    const v = Number(url.searchParams.get("v")) || review.latest_version
    response.writeHead(200, { "content-type": "application/json" })
    response.end(
      JSON.stringify({
        id: match[1],
        title: review.title,
        video_id: "vid",
        video_url: review.video_url ?? "https://youtu.be/vid",
        channel: review.channel ?? "A Channel",
        created_at: "2026-09-01T00:00:00Z",
        updated_at: "2026-09-20T00:00:00Z",
        latest_version: review.latest_version,
        version: { version: v, model: "manual-edit", created_at: "2026-09-20T00:00:00Z", markdown: "# r", data: null },
        versions: [{ version: v }],
      }),
    )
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
