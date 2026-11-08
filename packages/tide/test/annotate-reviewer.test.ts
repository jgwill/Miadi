// Who the review script says the marks are by (jgwill/Miadi#937). The real script runs
// against a fake tmux and a fake plannotator-tui on PATH, so no test can reach a real tmux
// server, and an in-process HTTP server plays the Miadi app.
//
// Run:  cd packages/tide && npm test

import { test } from "node:test"
import assert from "node:assert/strict"
import { execFile } from "node:child_process"
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { createServer, type Server } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"

const SCRIPT = join(process.cwd(), "scripts/plannotator-tmux-review.sh")

const FAKE_TMUX = `#!/bin/bash
[ "$1" = display-message ] && { echo 1; exit 0; }
echo "the fake tmux was asked for: $*" >&2
exit 1
`
/** Names PLANNOTATOR_TUI_AUTHOR, as a build that can write an author does. */
const FAKE_TUI = `#!/bin/bash
[ "$1" = --export ] && exit 0
printf '%s\\n' "\${PLANNOTATOR_TUI_AUTHOR:-}" "\${PLANNOTATOR_TUI_AUTHOR_NAME:-}" "\${PLANNOTATOR_TUI_AUTHOR_BASIS:-}" > "$SEEN"
`
const OLD_TUI = `#!/bin/bash
[ "$1" = --export ] && exit 0
touch "$SEEN"
`

interface Run {
  /** The three author variables the TUI was started with; null when it never ran. */
  seen: string[] | null
  stderr: string
  /** The bearer each request to the app carried. */
  bearers: string[]
}

async function review(opts: {
  env?: Record<string, string>
  status?: number
  personEnv?: string
  webUrl?: string
  tui?: string
  args?: string[]
}): Promise<Run> {
  const dir = mkdtempSync(join(tmpdir(), "tide-reviewer-"))
  const bin = join(dir, "bin")
  const home = join(dir, "home")
  mkdirSync(bin)
  mkdirSync(join(home, ".miadi"), { recursive: true })
  const write = (name: string, body: string) => {
    writeFileSync(join(bin, name), body)
    chmodSync(join(bin, name), 0o755)
  }
  write("tmux", FAKE_TMUX)
  write("plannotator-tui", opts.tui ?? FAKE_TUI)
  if (opts.personEnv) writeFileSync(join(home, ".miadi/person.env"), opts.personEnv)
  const doc = join(dir, "reply.md")
  writeFileSync(doc, "# Reply\n")
  const seen = join(dir, "seen")

  const bearers: string[] = []
  const server: Server = createServer((req, res) => {
    bearers.push(req.headers.authorization ?? "")
    const status = opts.status ?? 200
    res.writeHead(status, { "content-type": "application/json" })
    res.end(status === 200 ? JSON.stringify({ person: { id: "node:human:1:a", name: "Guillaume" } }) : "{}")
  })
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done))
  const address = server.address()
  const port = typeof address === "object" && address ? address.port : 0

  try {
    const env: Record<string, string> = {
      PATH: `${bin}:${process.env.PATH ?? ""}`,
      HOME: home,
      SEEN: seen,
      PLANNOTATOR_TMUX_REVIEW_DIR: join(dir, "vessels"),
      MIADI_WEB_URL: opts.webUrl ?? `http://127.0.0.1:${port}`,
      ...opts.env,
    }
    const stderr = await new Promise<string>((done, fail) => {
      execFile("bash", [SCRIPT, "work", "--from-file", doc, ...(opts.args ?? [])], { env }, (err, _out, errOut) => {
        if (err) fail(new Error(`${err.message}\n${errOut}`))
        else done(errOut)
      })
    })
    return { seen: existsSync(seen) ? readFileSync(seen, "utf8").split("\n").slice(0, 3) : null, stderr, bearers }
  } finally {
    server.close()
    rmSync(dir, { recursive: true, force: true })
  }
}

const SIGNED = ["node:human:1:a", "Guillaume", "signed"]
const NOBODY = ["", "", ""]

test("MIADI_PERSON_TOKEN names the reviewer, and wins over the account", async () => {
  const run = await review({ env: { MIADI_PERSON_TOKEN: "p-1", MIADI_ACCOUNT_TOKEN: "a-1" } })
  assert.deepEqual(run.seen, SIGNED)
  assert.deepEqual(run.bearers, ["Bearer p-1"])
  assert.match(run.stderr, /marks are signed as Guillaume/)
})

test("with no person token, MIADI_ACCOUNT_TOKEN names the reviewer", async () => {
  const run = await review({ env: { MIADI_PERSON_TOKEN: "", MIADI_ACCOUNT_TOKEN: "a-1" } })
  assert.deepEqual(run.seen, SIGNED)
  assert.deepEqual(run.bearers, ["Bearer a-1"])
})

test("a shell with no token still finds ~/.miadi/person.env", async () => {
  const run = await review({ personEnv: "# bound\nMIADI_ACCOUNT_PERSON=node:human:1:a\nMIADI_ACCOUNT_TOKEN=f-1\n" })
  assert.deepEqual(run.seen, SIGNED)
  assert.deepEqual(run.bearers, ["Bearer f-1"])
})

test("no token: the review opens, its marks are unsigned, and the script says so before and after", async () => {
  const run = await review({})
  assert.deepEqual(run.seen, NOBODY)
  assert.deepEqual(run.bearers, [])
  assert.match(run.stderr, /marks will be unsigned: no person/)
  assert.match(run.stderr, /the marks made here are unsigned: no person/)
})

test("a token the app refuses names nobody and says so", async () => {
  const run = await review({ env: { MIADI_PERSON_TOKEN: "old" }, status: 401 })
  assert.deepEqual(run.seen, NOBODY)
  assert.match(run.stderr, /refused MIADI_PERSON_TOKEN/)
})

test("no app answering is told apart from a refusal, and the token value is never printed", async () => {
  const run = await review({ env: { MIADI_PERSON_TOKEN: "secret-value" }, webUrl: "http://127.0.0.1:1" })
  assert.deepEqual(run.seen, NOBODY)
  assert.match(run.stderr, /no Miadi app answered/)
  assert.ok(!run.stderr.includes("secret-value"))
})

test("a token never travels over plain http to another host", async () => {
  const run = await review({ env: { MIADI_PERSON_TOKEN: "p-1" }, webUrl: "http://gaia.example:3335" })
  assert.deepEqual(run.seen, NOBODY)
  assert.deepEqual(run.bearers, [])
  assert.match(run.stderr, /no Miadi app answered/)
})

test("a TUI that cannot write an author is named, instead of promising a signature it will not make", async () => {
  const run = await review({ env: { MIADI_PERSON_TOKEN: "p-1" }, tui: OLD_TUI })
  assert.match(run.stderr, /cannot write an author/)
  assert.doesNotMatch(run.stderr, /marks are signed as/)
})

test("a caller that names the author itself keeps its word, and no token is sent", async () => {
  const run = await review({
    env: { PLANNOTATOR_TUI_AUTHOR: "someone", PLANNOTATOR_TUI_AUTHOR_NAME: "Someone", MIADI_PERSON_TOKEN: "p-1" },
  })
  assert.deepEqual(run.seen, ["someone", "Someone", ""])
  assert.deepEqual(run.bearers, [])
})

test("--no-tui asks nobody: fetching and delivering need no person", async () => {
  const run = await review({ env: { MIADI_PERSON_TOKEN: "p-1" }, args: ["--no-tui"] })
  assert.equal(run.seen, null)
  assert.deepEqual(run.bearers, [])
})
