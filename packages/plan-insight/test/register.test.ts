import assert from "node:assert/strict"
import * as fs from "node:fs"
import { createServer, type Server } from "node:http"
import * as os from "node:os"
import * as path from "node:path"
import { test } from "node:test"

import {
  MW_URL_ENV_VARS,
  mergePerspectiveRecords,
  mwUrlFromEnv,
  registerPerspectiveSession,
  runRegisterCli,
  type PerspectiveRecord,
} from "../src/index"

const NOW = new Date("2026-07-15T21:00:00.000Z")

function makeSession(): {
  root: string
  sessionDir: string
  snapshot: Map<string, Buffer>
} {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "plan-insight-register-"))
  const sessionDir = path.join(root, "session-register")
  const plansDir = path.join(sessionDir, "plans")
  fs.mkdirSync(plansDir, { recursive: true })
  fs.writeFileSync(
    path.join(plansDir, "session_session-register_260715.md"),
    "# Plan\n",
  )
  fs.writeFileSync(
    path.join(plansDir, "miette_perspective.md"),
    "# 🌸 Miette's Perspective — Carriage\n\n🧠 Mia: Carry the relation.\n\n🌸 Miette: Keep the why.\n",
  )
  fs.writeFileSync(
    path.join(sessionDir, "_claude_user_inputs.jsonl"),
    `${JSON.stringify({ prompt: "private why", timestamp: NOW.toISOString() })}\n`,
  )
  const snapshot = new Map<string, Buffer>()
  for (const filename of [
    path.join(plansDir, "session_session-register_260715.md"),
    path.join(plansDir, "miette_perspective.md"),
    path.join(sessionDir, "_claude_user_inputs.jsonl"),
  ]) {
    snapshot.set(filename, fs.readFileSync(filename))
  }
  return { root, sessionDir, snapshot }
}

function captureStream(): { write(chunk: string): void; text: () => string } {
  let content = ""
  return {
    write(chunk: string) {
      content += chunk
    },
    text: () => content,
  }
}

async function makePerspectiveServer(): Promise<{
  url: string
  requests: PerspectiveRecord[]
  close: () => Promise<void>
}> {
  const requests: PerspectiveRecord[] = []
  const records = new Map<string, PerspectiveRecord>()
  const server: Server = createServer((request, response) => {
    let body = ""
    request.on("data", (chunk) => {
      body += chunk
    })
    request.on("end", () => {
      const incoming = JSON.parse(body) as PerspectiveRecord
      requests.push(incoming)
      const existing = records.get(incoming.id)
      const record = existing
        ? mergePerspectiveRecords(existing, incoming, incoming.source.updated_at)
        : incoming
      records.set(record.id, record)
      response.writeHead(200, { "content-type": "application/json" })
      response.end(JSON.stringify({ record }))
    })
  })
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  const address = server.address()
  assert.ok(address && typeof address === "object")
  return {
    url: `http://127.0.0.1:${address.port}`,
    requests,
    close: () =>
      new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      ),
  }
}

test("injectable transport receives one projected PerspectiveRecord", async () => {
  const fixture = makeSession()
  const received: PerspectiveRecord[] = []
  try {
    const result = await registerPerspectiveSession(fixture.sessionDir, {
      source: { system: "test-generator", agent: "miette" },
      episodes: [{ path: "2026-07-15-episode-130-carriage" }],
      now: () => NOW,
      transport: async (record) => {
        received.push(record)
      },
    })
    assert.equal(result.registered, true)
    assert.equal(received.length, 1)
    assert.equal(received[0].id, "plan-perspective:session-register")
    assert.deepEqual(received[0].episodes, [
      { path: "2026-07-15-episode-130-carriage", number: 130 },
    ])
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true })
  }
})

test("HTTP registration posts to medicine-wheel and repeated upserts union episodes", async () => {
  const fixture = makeSession()
  const server = await makePerspectiveServer()
  try {
    const firstOut = captureStream()
    const firstErr = captureStream()
    const firstCode = await runRegisterCli(
      [
        "--session",
        fixture.sessionDir,
        "--episode",
        "2026-07-15-episode-122-composition",
        "--mw-url",
        server.url,
        "--json",
      ],
      {
        now: () => NOW,
        stdout: firstOut,
        stderr: firstErr,
        env: {},
      },
    )
    const secondOut = captureStream()
    const secondCode = await runRegisterCli(
      [
        "register",
        "--session",
        fixture.sessionDir,
        "--episode",
        "2026-07-15-episode-130-carriage",
        "--mw-url",
        server.url,
        "--json",
      ],
      {
        now: () => new Date("2026-07-15T22:00:00.000Z"),
        stdout: secondOut,
        stderr: captureStream(),
        env: {},
      },
    )

    assert.equal(firstCode, 0, firstErr.text())
    assert.equal(secondCode, 0)
    assert.equal(server.requests.length, 2)
    const secondPayload = JSON.parse(secondOut.text()) as {
      record: PerspectiveRecord
    }
    assert.deepEqual(secondPayload.record.episodes, [
      { path: "2026-07-15-episode-122-composition", number: 122 },
      { path: "2026-07-15-episode-130-carriage", number: 130 },
    ])
    assert.equal(
      secondPayload.record.source.registered_at,
      NOW.toISOString(),
    )
    assert.equal(
      secondPayload.record.source.updated_at,
      "2026-07-15T22:00:00.000Z",
    )
  } finally {
    await server.close()
    fs.rmSync(fixture.root, { recursive: true, force: true })
  }
})

test("dry-run skips transport and excerpts remain opt-in", async () => {
  const fixture = makeSession()
  let transports = 0
  try {
    const withoutExcerpts = await registerPerspectiveSession(
      fixture.sessionDir,
      {
        source: { system: "test-generator", agent: "miette" },
        dryRun: true,
        now: () => NOW,
        transport: async () => {
          transports += 1
        },
      },
    )
    const withExcerpts = await registerPerspectiveSession(fixture.sessionDir, {
      source: { system: "test-generator", agent: "miette" },
      dryRun: true,
      withExcerpts: true,
      now: () => NOW,
    })
    assert.equal(transports, 0)
    assert.equal(withoutExcerpts.record.lineage.excerpts, undefined)
    assert.deepEqual(withExcerpts.record.lineage.excerpts, ["private why"])
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true })
  }
})

test("unreachable medicine-wheel exits 1 without changing session files", async () => {
  const fixture = makeSession()
  const server = await makePerspectiveServer()
  await server.close()
  const stdout = captureStream()
  const stderr = captureStream()
  try {
    const code = await runRegisterCli(
      ["--session", fixture.sessionDir, "--mw-url", server.url],
      { stdout, stderr, env: {}, now: () => NOW },
    )
    assert.equal(code, 1)
    assert.match(stderr.text(), /unreachable/)
    assert.match(stderr.text(), /perspective files remain authoritative/)
    for (const [filename, before] of fixture.snapshot) {
      assert.deepEqual(fs.readFileSync(filename), before)
    }
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true })
  }
})

test("MIADI_EPISODE_KEY supplies the relation when no flag is given", async () => {
  const fixture = makeSession()
  const stdout = captureStream()
  try {
    const code = await runRegisterCli(
      ["--session", "session-register", "--dry-run"],
      {
        stdout,
        stderr: captureStream(),
        env: {
          MIADI_SESSIONDATA_ROOT: fixture.root,
          MIADI_EPISODE_KEY: "2026-07-15-episode-097-skills",
        },
        now: () => NOW,
      },
    )
    assert.equal(code, 0)
    const payload = JSON.parse(stdout.text()) as { record: PerspectiveRecord }
    assert.deepEqual(payload.record.episodes, [
      { path: "2026-07-15-episode-097-skills", number: 97 },
    ])
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true })
  }
})

test("MIADI_CHRONICLE_MW_URL is the first wheel variable read", async () => {
  assert.deepEqual([...MW_URL_ENV_VARS], [
    "MIADI_CHRONICLE_MW_URL",
    "MW_API_URL_OVERRIDE",
    "MW_API_URL",
  ])
  const fixture = makeSession()
  const wheel = await makePerspectiveServer()
  const legacy = await makePerspectiveServer()
  try {
    const code = await runRegisterCli(["--session", fixture.sessionDir, "--json"], {
      stdout: captureStream(),
      stderr: captureStream(),
      now: () => NOW,
      env: {
        MIADI_CHRONICLE_MW_URL: wheel.url,
        MW_API_URL_OVERRIDE: legacy.url,
        MW_API_URL: legacy.url,
      },
    })
    assert.equal(code, 0)
    assert.equal(wheel.requests.length, 1)
    assert.equal(legacy.requests.length, 0)
  } finally {
    await wheel.close()
    await legacy.close()
    fs.rmSync(fixture.root, { recursive: true, force: true })
  }
})

test("the legacy wheel variables still answer when the record one is unset", async () => {
  const fixture = makeSession()
  const legacy = await makePerspectiveServer()
  try {
    const code = await runRegisterCli(["--session", fixture.sessionDir, "--json"], {
      stdout: captureStream(),
      stderr: captureStream(),
      now: () => NOW,
      env: { MW_API_URL: legacy.url },
    })
    assert.equal(code, 0)
    assert.equal(legacy.requests.length, 1)
  } finally {
    await legacy.close()
    fs.rmSync(fixture.root, { recursive: true, force: true })
  }
  assert.equal(mwUrlFromEnv({ MW_API_URL: "  " }), undefined)
  assert.equal(mwUrlFromEnv({}), undefined)
})

test("--mw-url still wins over every wheel variable", async () => {
  const fixture = makeSession()
  const wheel = await makePerspectiveServer()
  const record = await makePerspectiveServer()
  try {
    const code = await runRegisterCli(
      ["--session", fixture.sessionDir, "--mw-url", wheel.url, "--json"],
      {
        stdout: captureStream(),
        stderr: captureStream(),
        now: () => NOW,
        env: { MIADI_CHRONICLE_MW_URL: record.url },
      },
    )
    assert.equal(code, 0)
    assert.equal(wheel.requests.length, 1)
    assert.equal(record.requests.length, 0)
  } finally {
    await wheel.close()
    await record.close()
    fs.rmSync(fixture.root, { recursive: true, force: true })
  }
})
