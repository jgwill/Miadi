/**
 * The one door from the factory's account to another account's tide
 * (jgwill/Miadi#1165, H8 = T1, decided by Guillaume on 2026-12-02).
 *
 * A local call is `sudo -n /usr/local/sbin/miadi-local-account tide-read|tide-act <user> <verb> …`,
 * as an argument array with no shell. The root-owned tool builds the command it runs as the
 * account and writes one line per call to the journal and to /var/log/miadi-local-account.log.
 * The sudoers line names these two verbs only (scripts/ops/miadi-tide-accounts.sudoers).
 * Nothing in this repository runs `sudo -u <user>`: a defect in a route would then run as any
 * user (the build brief's T3, refused).
 * Configured remote workers use SSH as the named account (jgwill/Miadi#1313).
 *
 * This file decides nothing about who may reach an account. Its callers resolve the viewer's
 * capability first (lib/session-gate.ts, lib/cockpit-accounts.ts), then come here.
 */

import { execFile } from "node:child_process"
import { existsSync } from "node:fs"
import { hostname } from "node:os"
import type { TideAccount } from "@miadi/tide-contract"

export const ACCOUNT_DOOR = "/usr/local/sbin/miadi-local-account"
const SUDO = "/usr/bin/sudo"

const USER = /^[a-z_][a-z0-9_-]{0,31}$/
const HOST = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/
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
  | { verb: "usage"; now?: boolean }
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
    case "usage":
      return read.now ? [...head, "now"] : head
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

/** A string names a local account (the existing local team-start path). */
type DoorTarget = string | TideAccount

function remoteAccount(account: TideAccount): boolean {
  return account.host !== hostname().split(".")[0].toLowerCase()
}

/**
 * What the operator configured for one exact account on another host. MIADI_TIDE_SSH_ACCOUNTS names
 * the accounts the factory reads and steers over SSH, MIADI_TIDE_SSH_OBSERVE those it reads and
 * never types in (jgwill/Miadi#1321). An account named in both is observed: the narrower one holds.
 */
export function sshAccountMode(account: TideAccount, env: Record<string, string | undefined> = process.env): "steer" | "observe" | null {
  if (!remoteAccount(account) || !USER.test(account.user) || !HOST.test(account.host)) return null
  const names = (list: string | undefined) => (list ?? "").split(/[\s,]+/).includes(`${account.user}@${account.host}`)
  if (names(env.MIADI_TIDE_SSH_OBSERVE)) return "observe"
  return names(env.MIADI_TIDE_SSH_ACCOUNTS) ? "steer" : null
}

/** Only an operator-configured, exact account may use the factory's SSH credentials. */
export function sshAccountConfigured(account: TideAccount, env: Record<string, string | undefined> = process.env): boolean {
  return sshAccountMode(account, env) !== null
}

// OpenSSH passes its command through the remote login shell. Quote every word, including
// the fixed tmux format, and use stdin for typed text. A URI never supplies a shell command.
const shellWord = (word: string) => `'${word.replace(/'/g, `'\\''`)}'`

/** Build the same small verb surface as miadi-local-account, on an SSH-authenticated worker. */
export function sshDoorCommand(account: TideAccount, argv: string[]): string {
  const [kind, user, verb, pane, count] = argv
  if (user !== account.user || !USER.test(user) || !HOST.test(account.host)) {
    throw shape("invalid SSH account")
  }
  const verify = `[ "$(hostname -s | tr 'A-Z' 'a-z')" = ${shellWord(account.host)} ] && [ "$(id -un)" = ${shellWord(user)} ] || exit 2; unset TMUX TMUX_PANE; `
  let command: string[]
  if (kind === "tide-read") {
    switch (verb) {
      case "context": command = ["tide", "context", "--format", "json"]; break
      case "terminals": command = ["tide", "operator", "terminals", ...(pane ? ["--domain", pane] : []), "--format", "json"]; break
      case "peek": command = ["tide", "operator", "peek", pane, "--lines", count, "--format", "json"]; break
      case "transcript": command = ["tide", "operator", "transcript", pane, "--limit", count, "--format", "json"]; break
      case "drafts": command = ["tide", "drafts", "list", "--json"]; break
      case "usage": command = ["tide", "usage", ...(pane === "now" ? ["--refresh"] : []), "--json"]; break
      case "pane-session": command = ["tmux", "display-message", "-p", "-t", pane, "#{session_name}"]; break
      default: throw shape("unknown SSH read verb")
    }
  } else if (kind === "tide-act" && verb === "key") {
    command = ["tmux", "send-keys", "-t", pane, count]
  } else if (kind === "tide-act" && verb === "type") {
    return verify + `text=$(cat; printf x); text=\${text%x}; exec tmux send-keys -t ${shellWord(pane)} -l -- "$text"`
  } else {
    throw shape("only existing remote sessions can be read or steered")
  }
  return verify + `exec ${command.map(shellWord).join(" ")}`
}

function sshRunner(account: TideAccount): DoorRunner {
  return (argv, { stdin, timeoutMs }) => new Promise((resolve, reject) => {
    const mode = sshAccountMode(account)
    if (!mode) return reject(new AccountDoorError("SSH account is not configured", "absent"))
    if (mode === "observe" && argv[0] !== "tide-read") return reject(new AccountDoorError(`this factory observes ${account.user}@${account.host} and types nothing there`, "refused"))
    if (stdin !== undefined && (!stdin || Buffer.byteLength(stdin) > DOOR_TYPE_BYTES || /[\x00-\x1f\x7f]/.test(stdin))) {
      return reject(shape("invalid text for remote pane"))
    }
    const command = sshDoorCommand(account, argv)
    const child = execFile("/usr/bin/ssh", ["-T", "-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=yes", "-o", "ConnectTimeout=5", "-o", "ClearAllForwardings=yes", "--", `${account.user}@${account.host}`, command], { timeout: timeoutMs, maxBuffer: 16 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (!err) return resolve(stdout)
      // A tide older than the verb says so in these words. Nothing else the far side writes is repeated.
      const older = /No such command '[a-z-]+'/.exec(String(stderr ?? ""))?.[0]
      reject(new AccountDoorError(`SSH ${account.user}@${account.host} ${argv[2]} failed${older ? `: ${older}` : ""}`, err.killed ? "timeout" : "failed"))
    })
    child.stdin?.on("error", () => reject(new AccountDoorError("SSH input could not be delivered", "failed")))
    child.stdin?.end(stdin ?? "")
  })
}

function runnerFor(target: DoorTarget): DoorRunner {
  return typeof target !== "string" && remoteAccount(target) ? sshRunner(target) : sudoRunner
}

const userOf = (target: DoorTarget) => typeof target === "string" ? target : target.user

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
const READ_TIMEOUT_MS: Record<DoorRead["verb"], number> = { context: 20_000, terminals: 240_000, peek: 15_000, transcript: 25_000, drafts: 20_000, usage: 90_000, "pane-session": 10_000 }

/** One read of another account's tide, as that account. Answers the tool's stdout. */
export function accountRead(target: DoorTarget, read: DoorRead, runner: DoorRunner = runnerFor(target)): Promise<string> {
  let argv: string[]
  try {
    argv = readArgv(userOf(target), read)
  } catch (err) {
    return Promise.reject(err)
  }
  return runner(argv, { timeoutMs: READ_TIMEOUT_MS[read.verb] })
}

/** One act on another account's session, as that account. */
export function accountAct(target: DoorTarget, act: DoorAct, runner: DoorRunner = runnerFor(target)): Promise<string> {
  let argv: string[]
  try {
    argv = actArgv(userOf(target), act)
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
export async function accountSteer(account: DoorTarget, pane: string, message: string, submit: boolean, runner: DoorRunner = runnerFor(account)): Promise<{ target: string; parts: number; submitted: boolean; sent_at: string }> {
  const target = doorPane(pane)
  const parts = typeParts(message)
  for (const [index, text] of parts.entries()) {
    await accountAct(account, { verb: "type", pane: target, text }, runner)
    if (index < parts.length - 1) await pause(40)
  }
  if (submit) {
    await pause(200)
    await accountAct(account, { verb: "key", pane: target, key: "Enter" }, runner)
    await pause(150)
    await accountAct(account, { verb: "key", pane: target, key: "Enter" }, runner).catch(() => undefined)
  }
  return { target, parts: parts.length, submitted: submit, sent_at: new Date().toISOString() }
}
