// Targeted verification for the @miadi/tide daemon socket transport.
//
// Proves socket SELECTION and CLI FALLBACK without a live `tide daemon` and
// without a live `tide` binary, using:
//   • a fake Unix-socket daemon (net.createServer speaking hermes.navigator.daemon.v1)
//   • a fake `tide` executable (a shell script that prints a CLI snapshot)
//
// Run:  cd packages/tide && npm test
//   (compiles src+test to /tmp/miadi-tide-test, then `node --test`)

import { test } from "node:test"
import assert from "node:assert/strict"
import { createServer, type Server } from "node:net"
import { mkdtempSync, writeFileSync, chmodSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { resolveSocketPath, isSocketAvailable } from "../src/socket"
import { getContext, pingDaemon, describeTransport, resetTideBinCache } from "../src/client"

const ENV_KEYS = ["TIDE_SOCKET", "TIDE_BIN", "HNAVIG_HOME", "HERMES_HOME"] as const
type EnvSnapshot = Record<(typeof ENV_KEYS)[number], string | undefined>

function snapshotEnv(): EnvSnapshot {
  const snap = {} as EnvSnapshot
  for (const k of ENV_KEYS) snap[k] = process.env[k]
  return snap
}
function restoreEnv(snap: EnvSnapshot): void {
  for (const k of ENV_KEYS) {
    if (snap[k] === undefined) delete process.env[k]
    else process.env[k] = snap[k]
  }
  resetTideBinCache()
}

interface DaemonResponse {
  contract_version: string
  request_id: string | null
  ok: boolean
  data?: unknown
  error?: { code: string; message: string; retryable?: boolean }
}

/** Start a one-shot fake daemon: read a v1 request line, reply via `handler`. */
function startFakeDaemon(
  sockPath: string,
  handler: (req: { action: string; request_id: string | null }) => DaemonResponse,
): Promise<Server> {
  return new Promise((resolve, reject) => {
    const server = createServer((sock) => {
      let buf = ""
      sock.on("data", (chunk) => {
        buf += chunk.toString("utf8")
        const nl = buf.indexOf("\n")
        if (nl === -1) return
        const req = JSON.parse(buf.slice(0, nl))
        sock.write(JSON.stringify(handler(req)) + "\n")
      })
    })
    server.on("error", reject)
    server.listen(sockPath, () => resolve(server))
  })
}

function ok(reqId: string | null, data: unknown): DaemonResponse {
  return { contract_version: "hermes.navigator.daemon.v1", request_id: reqId, ok: true, data }
}

/** Write a fake `tide` binary that prints `snapshot` JSON regardless of args. */
function writeFakeTideBin(dir: string, snapshot: object): string {
  const binPath = join(dir, "fake-tide.sh")
  writeFileSync(binPath, `#!/bin/sh\nprintf '%s' '${JSON.stringify(snapshot)}'\n`)
  chmodSync(binPath, 0o755)
  return binPath
}

test("resolveSocketPath honors TIDE_SOCKET, else defaults under ~/.miadi/navigator", () => {
  const snap = snapshotEnv()
  try {
    process.env.TIDE_SOCKET = "/tmp/explicit-test.sock"
    assert.equal(resolveSocketPath(), "/tmp/explicit-test.sock")

    delete process.env.TIDE_SOCKET
    delete process.env.HNAVIG_HOME
    delete process.env.HERMES_HOME
    assert.ok(resolveSocketPath().endsWith("/.miadi/navigator/daemon.sock"))

    delete process.env.TIDE_SOCKET
    process.env.HNAVIG_HOME = "/tmp/state-x"
    assert.equal(resolveSocketPath(), "/tmp/state-x/daemon.sock")
  } finally {
    restoreEnv(snap)
  }
})

test("isSocketAvailable: false when missing, true when a socket is listening", async () => {
  const snap = snapshotEnv()
  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-"))
  const sockPath = join(dir, "daemon.sock")
  try {
    assert.equal(isSocketAvailable(sockPath), false)
    const server = await startFakeDaemon(sockPath, (req) => ok(req.request_id, "pong"))
    assert.equal(isSocketAvailable(sockPath), true)
    server.close()
  } finally {
    restoreEnv(snap)
    rmSync(dir, { recursive: true, force: true })
  }
})

test("describeTransport reflects socket availability (the /api/tide/health data source)", async () => {
  const snap = snapshotEnv()
  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-"))
  const sockPath = join(dir, "daemon.sock")
  let server: Server | undefined
  try {
    process.env.TIDE_SOCKET = sockPath
    let d = describeTransport()
    assert.equal(d.socketPath, sockPath)
    assert.equal(d.socketAvailable, false)
    assert.equal(d.transport, "cli")

    server = await startFakeDaemon(sockPath, (req) => ok(req.request_id, "pong"))
    d = describeTransport()
    assert.equal(d.socketAvailable, true)
    assert.equal(d.transport, "socket")
  } finally {
    server?.close()
    restoreEnv(snap)
    rmSync(dir, { recursive: true, force: true })
  }
})

test("getContext() uses the daemon socket when it is up", async () => {
  const snap = snapshotEnv()
  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-"))
  const sockPath = join(dir, "daemon.sock")
  let server: Server | undefined
  try {
    server = await startFakeDaemon(sockPath, (req) => {
      assert.equal(req.action, "get_context")
      return ok(req.request_id, { snapshot_id: "via-socket", timestamp: "t", domain_summary: {}, terminals: [] })
    })
    process.env.TIDE_SOCKET = sockPath
    const snapshot = await getContext()
    assert.equal(snapshot.snapshot_id, "via-socket")
    assert.equal(describeTransport().transport, "socket")
  } finally {
    server?.close()
    restoreEnv(snap)
    rmSync(dir, { recursive: true, force: true })
  }
})

test("getContext() falls back to the CLI when no daemon socket exists", async () => {
  const snap = snapshotEnv()
  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-"))
  try {
    process.env.TIDE_SOCKET = join(dir, "absent.sock") // never created
    process.env.TIDE_BIN = writeFakeTideBin(dir, { snapshot_id: "via-cli", timestamp: "t", domain_summary: {}, terminals: [] })
    resetTideBinCache()
    assert.equal(describeTransport().transport, "cli")
    const snapshot = await getContext()
    assert.equal(snapshot.snapshot_id, "via-cli")
  } finally {
    restoreEnv(snap)
    rmSync(dir, { recursive: true, force: true })
  }
})

test("getContext() falls back to the CLI when the daemon errors (ok:false)", async () => {
  const snap = snapshotEnv()
  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-"))
  const sockPath = join(dir, "daemon.sock")
  let server: Server | undefined
  try {
    server = await startFakeDaemon(sockPath, (req) => ({
      contract_version: "hermes.navigator.daemon.v1",
      request_id: req.request_id,
      ok: false,
      error: { code: "boom", message: "engine not ready", retryable: true },
    }))
    process.env.TIDE_SOCKET = sockPath
    process.env.TIDE_BIN = writeFakeTideBin(dir, { snapshot_id: "via-cli", timestamp: "t", domain_summary: {}, terminals: [] })
    resetTideBinCache()
    const snapshot = await getContext() // auto: socket up but errors → CLI
    assert.equal(snapshot.snapshot_id, "via-cli")
  } finally {
    server?.close()
    restoreEnv(snap)
    rmSync(dir, { recursive: true, force: true })
  }
})

test("getContext({transport:'socket'}) throws when the daemon is unavailable", async () => {
  const snap = snapshotEnv()
  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-"))
  try {
    process.env.TIDE_SOCKET = join(dir, "absent.sock")
    await assert.rejects(() => getContext({ transport: "socket" }))
  } finally {
    restoreEnv(snap)
    rmSync(dir, { recursive: true, force: true })
  }
})

test("pingDaemon: true against a ping-answering daemon, false when down", async () => {
  const snap = snapshotEnv()
  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-"))
  const sockPath = join(dir, "daemon.sock")
  let server: Server | undefined
  try {
    process.env.TIDE_SOCKET = join(dir, "absent.sock")
    assert.equal(await pingDaemon(500), false)

    server = await startFakeDaemon(sockPath, (req) => ok(req.request_id, "pong"))
    process.env.TIDE_SOCKET = sockPath
    assert.equal(await pingDaemon(500), true)
  } finally {
    server?.close()
    restoreEnv(snap)
    rmSync(dir, { recursive: true, force: true })
  }
})
