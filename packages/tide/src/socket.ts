// Daemon transport for `@miadi/tide` — speaks the running `tide daemon`'s
// versioned Unix-domain-socket protocol so the web layer can read live context
// without paying a Python interpreter spawn per request.
//
// Wire protocol (mirrors hermes_navigator/daemon.py):
//   contract: "hermes.navigator.daemon.v1"
//   transport: newline-delimited JSON over a Unix domain socket
//   request:  {contract_version, request_id, action, payload}
//   response: {contract_version, request_id, ok, data}        (success)
//             {contract_version, request_id, ok:false, error:{code,message,retryable}}
//   actions:  "ping" -> "pong" | "get_context" -> snapshot | "detect" -> match|null
//
// Socket path resolution mirrors the runtime's get_config_dir():
//   TIDE_SOCKET (explicit full path)
//   else  ${HNAVIG_HOME || HERMES_HOME || ~/.miadi/navigator}/daemon.sock
//
// This module never throws synchronously for "daemon absent" — callers test
// `isSocketAvailable()` and fall back to the CLI transport (see client.ts).

import { connect } from "node:net"
import { randomUUID } from "node:crypto"
import { statSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"

export const DAEMON_CONTRACT_VERSION = "hermes.navigator.daemon.v1"

const DEFAULT_DAEMON_TIMEOUT_MS = 5_000

function expandHome(p: string): string {
  if (p === "~") return homedir()
  if (p.startsWith("~/")) return join(homedir(), p.slice(2))
  return p
}

/** Resolve the daemon socket path: `TIDE_SOCKET` → `${HNAVIG_HOME|HERMES_HOME|~/.miadi/navigator}/daemon.sock`. */
export function resolveSocketPath(): string {
  const explicit = process.env.TIDE_SOCKET?.trim()
  if (explicit) return expandHome(explicit)
  const home = process.env.HNAVIG_HOME?.trim() || process.env.HERMES_HOME?.trim()
  const dir = home ? expandHome(home) : join(homedir(), ".miadi", "navigator")
  return join(dir, "daemon.sock")
}

/** True only if `path` exists and is a Unix domain socket (the daemon is plausibly up). */
export function isSocketAvailable(path: string = resolveSocketPath()): boolean {
  try {
    return statSync(path).isSocket()
  } catch {
    return false
  }
}

export interface DaemonEnvelope<T> {
  contract_version?: string
  request_id?: string | null
  ok: boolean
  data?: T
  error?: { code: string; message: string; retryable?: boolean }
}

export class TideDaemonError extends Error {
  readonly code: string
  readonly retryable: boolean
  constructor(message: string, code = "daemon_error", retryable = false) {
    super(message)
    this.name = "TideDaemonError"
    this.code = code
    this.retryable = retryable
  }
}

export interface DaemonRequestOptions {
  socketPath?: string
  timeoutMs?: number
}

/**
 * Send one request to the daemon and resolve its `data`, or reject with a
 * `TideDaemonError`. One request → one newline-delimited response.
 */
export function daemonRequest<T = unknown>(
  action: string,
  payload: Record<string, unknown> = {},
  opts: DaemonRequestOptions = {},
): Promise<T> {
  const socketPath = opts.socketPath ?? resolveSocketPath()
  const timeoutMs = opts.timeoutMs ?? DEFAULT_DAEMON_TIMEOUT_MS
  const envelope = {
    contract_version: DAEMON_CONTRACT_VERSION,
    request_id: randomUUID(),
    action,
    payload,
  }

  return new Promise<T>((resolve, reject) => {
    const sock = connect(socketPath)
    let buf = ""
    let settled = false

    const finish = (fn: () => void): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      sock.destroy()
      fn()
    }
    const fail = (err: TideDaemonError): void => finish(() => reject(err))

    const timer = setTimeout(
      () => fail(new TideDaemonError(`daemon request '${action}' timed out after ${timeoutMs}ms`, "timeout", true)),
      timeoutMs,
    )

    sock.on("connect", () => {
      sock.write(JSON.stringify(envelope) + "\n")
    })
    sock.on("data", (chunk: Buffer) => {
      buf += chunk.toString("utf8")
      const nl = buf.indexOf("\n")
      if (nl === -1) return
      let resp: DaemonEnvelope<T>
      try {
        resp = JSON.parse(buf.slice(0, nl)) as DaemonEnvelope<T>
      } catch {
        return fail(new TideDaemonError(`daemon '${action}' returned non-JSON`, "bad_response"))
      }
      if (!resp.ok) {
        return fail(
          new TideDaemonError(
            resp.error?.message ?? `daemon '${action}' failed`,
            resp.error?.code ?? "error",
            resp.error?.retryable ?? false,
          ),
        )
      }
      finish(() => resolve(resp.data as T))
    })
    sock.on("error", (err: Error) => fail(new TideDaemonError(`daemon socket error: ${err.message}`, "socket_error", true)))
    sock.on("close", () => fail(new TideDaemonError(`daemon closed before responding to '${action}'`, "closed", true)))
  })
}
