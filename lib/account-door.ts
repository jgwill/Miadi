/**
 * The one door from the factory's account to another account's tide on this host
 * (jgwill/Miadi#1165, H8 = T1, decided by Guillaume on 2026-12-02).
 *
 * Every call is `sudo -n /usr/local/sbin/miadi-local-account tide-read|tide-act <user> <verb> …`,
 * as an argument array with no shell. The root-owned tool builds the command it runs as the
 * account and writes one line per call to the journal and to /var/log/miadi-local-account.log.
 * The sudoers line names these two verbs only (scripts/ops/miadi-tide-accounts.sudoers).
 * Nothing in this repository runs `sudo -u <user>`: a defect in a route would then run as any
 * user (the build brief's T3, refused).
 *
 * This file decides nothing about who may reach an account. Its callers resolve the viewer's
 * capability first (lib/session-gate.ts, lib/cockpit-accounts.ts), then come here.
 */

import { execFile } from "node:child_process"
import { existsSync } from "node:fs"

export const ACCOUNT_DOOR = "/usr/local/sbin/miadi-local-account"
const SUDO = "/usr/bin/sudo"

const USER = /^[a-z_][a-z0-9_-]{0,31}$/
const PANE = /^%\d{1,7}$/
const NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/

/** What the tool types in one call. A longer text is typed in parts (`typeParts`). */
export const DOOR_TYPE_BYTES = 8000
export const DOOR_KEYS = ["Up", "Down", "Enter"] as const
export type DoorKey = (typeof DOOR_KEYS)[number]

export type DoorRead =
  | { verb: "context" }
  | { verb: "terminals"; domain?: string }
  | { verb: "peek"; pane: string; lines?: number }
  | { verb: "transcript"; pane: string; limit?: number }
  | { verb: "drafts" }
  | { verb: "pane-session"; pane: string }

export type DoorAct =
  | { verb: "type"; pane: string; text: string }
  | { verb: "key"; pane: string; key: DoorKey }
  | { verb: "session-new"; name: string }

export class AccountDoorError extends Error {
  constructor(
    message: string,
    /** `shape`: the call was not one the door takes, and nothing ran. `absent`: no tool on this host. `refused`: sudo or the tool said no. `timeout` and `failed`: the command ran and did not answer. */
    readonly kind: "shape" | "absent" | "refused" | "timeout" | "failed",
  ) {
    super(message)
    this.name = "AccountDoorError"
  }
}

const shape = (message: string) => new AccountDoorError(message, "shape")

/** `12` or `%12` as the tmux pane id `%12`. */
export function doorPane(pane: string): string {
  const id = pane.trim().startsWith("%") ? pane.trim() : `%${pane.trim()}`
  if (!PANE.test(id)) throw shape(`not a tmux pane id: ${pane}`)
  return id
}

function doorUser(user: string): string {
  if (!USER.test(user)) throw shape(`not a user name: ${user}`)
  return user
}

const count = (n: number | undefined, fallback: number, max: number) => String(Math.min(max, Math.max(0, Math.trunc(Number.isFinite(n) ? (n as number) : fallback))))

/** The arguments of one read, after the tool's path. Pure: a test reads them. */
export function readArgv(user: string, read: DoorRead): string[] {
  const head = ["tide-read", doorUser(user), read.verb]
  switch (read.verb) {
    case "context":
    case "drafts":
      return head
    case "terminals": {
      const domain = read.domain?.trim()
      if (domain && !NAME.test(domain)) throw shape(`not a domain name: ${domain}`)
      return domain ? [...head, domain] : head
    }
    case "peek":
      return [...head, doorPane(read.pane), count(read.lines, 30, 2000)]
    case "transcript":
      return [...head, doorPane(read.pane), count(read.limit, 0, 9999)]
    case "pane-session":
      return [...head, doorPane(read.pane)]
  }
}

/** The arguments of one act, after the tool's path. The text of `type` goes on stdin, never here. */
export function actArgv(user: string, act: DoorAct): string[] {
  const head = ["tide-act", doorUser(user), act.verb]
  switch (act.verb) {
    case "type":
      return [...head, doorPane(act.pane)]
    case "key":
      if (!DOOR_KEYS.includes(act.key)) throw shape(`key is one of ${DOOR_KEYS.join(", ")}`)
      return [...head, doorPane(act.pane), act.key]
    case "session-new":
      if (!NAME.test(act.name)) throw shape("a session name is letters, digits, _ and -, at most 80, and starts with a letter or a digit")
      return [...head, act.name]
  }
}

/** A text cut into parts of at most `maxBytes` UTF-8 bytes, never inside a character. */
export function typeParts(text: string, maxBytes = DOOR_TYPE_BYTES): string[] {
  const parts: string[] = []
  let current = ""
  let bytes = 0
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0
    const size = cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4
    if (current && bytes + size > maxBytes) {
      parts.push(current)
      current = ""
      bytes = 0
    }
    current += ch
    bytes += size
  }
  parts.push(current)
  return parts
}

/** Runs the tool with these arguments and answers its stdout. A test passes its own. */
export type DoorRunner = (argv: string[], options: { stdin?: string; timeoutMs: number }) => Promise<string>

/** Whether this host has the tool. It reads nothing of any account. */
export function doorPresent(): boolean {
  return existsSync(ACCOUNT_DOOR)
}

const sudoRunner: DoorRunner = (argv, { stdin, timeoutMs }) =>
  new Promise((resolve, reject) => {
    if (!doorPresent()) return reject(new AccountDoorError(`${ACCOUNT_DOOR} is not installed on this host`, "absent"))
    const child = execFile(SUDO, ["-n", ACCOUNT_DOOR, ...argv], { timeout: timeoutMs, maxBuffer: 16 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (!err) return resolve(stdout)
      const said = String(stderr ?? "").trim().split("\n").pop() ?? ""
      const e = err as { killed?: boolean; code?: unknown; message: string }
      if (e.killed) return reject(new AccountDoorError(`${argv.slice(0, 3).join(" ")} did not answer within ${Math.round(timeoutMs / 1000)} s`, "timeout"))
      // The tool exits 2 with one line when it refuses. sudo exits 1 with "a password is required" when no rule admits the call.
      const refused = e.code === 2 || /a password is required|not allowed to execute/.test(said)
      reject(new AccountDoorError(said || e.message, refused ? "refused" : "failed"))
    })
    child.stdin?.end(stdin ?? "")
  })

/** How long one read may take. `terminals` walks every pane (packages/tide, TERMINALS_TIMEOUT_MS). */
const READ_TIMEOUT_MS: Record<DoorRead["verb"], number> = { context: 20_000, terminals: 240_000, peek: 15_000, transcript: 25_000, drafts: 20_000, "pane-session": 10_000 }

/** One read of another account's tide, as that account. Answers the tool's stdout. */
export function accountRead(user: string, read: DoorRead, runner: DoorRunner = sudoRunner): Promise<string> {
  let argv: string[]
  try {
    argv = readArgv(user, read)
  } catch (err) {
    return Promise.reject(err)
  }
  return runner(argv, { timeoutMs: READ_TIMEOUT_MS[read.verb] })
}

/** One act on another account's session, as that account. */
export function accountAct(user: string, act: DoorAct, runner: DoorRunner = sudoRunner): Promise<string> {
  let argv: string[]
  try {
    argv = actArgv(user, act)
  } catch (err) {
    return Promise.reject(err)
  }
  return runner(argv, { stdin: act.verb === "type" ? act.text : undefined, timeoutMs: 15_000 })
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Types a message into a pane of another account, then presses Enter when `submit` is true.
 * The order and the pauses are those of the factory's own path (`sendKeys`, packages/tide):
 * the text in parts, a pause, Enter, and Enter once more for an agent that took the burst as a paste.
 */
export async function accountSteer(user: string, pane: string, message: string, submit: boolean, runner: DoorRunner = sudoRunner): Promise<{ target: string; parts: number; submitted: boolean; sent_at: string }> {
  const target = doorPane(pane)
  const parts = typeParts(message)
  for (const [index, text] of parts.entries()) {
    await accountAct(user, { verb: "type", pane: target, text }, runner)
    if (index < parts.length - 1) await pause(40)
  }
  if (submit) {
    await pause(200)
    await accountAct(user, { verb: "key", pane: target, key: "Enter" }, runner)
    await pause(150)
    await accountAct(user, { verb: "key", pane: target, key: "Enter" }, runner).catch(() => undefined)
  }
  return { target, parts: parts.length, submitted: submit, sent_at: new Date().toISOString() }
}
