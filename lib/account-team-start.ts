/**
 * A session on a team started in another account of this host (jgwill/Miadi#1301,
 * rispecs/community/11-account-choice-in-team-session-form.spec.md).
 *
 * `mct new` is the one path that starts a session on a team, and it starts it in the account it
 * runs as. So the account runs it: the factory opens a shell there, types one line and presses
 * Enter, with the verbs the door already gives (`session-new`, `type`, `key`, lib/account-door.ts;
 * jgwill/Miadi#1165, H8 = T1), as a Mission's brief reaches another account (jgwill/Miadi#1282).
 * The line ends with `exit`, so that shell closes once `mct` has answered. The session, its agent
 * and the helper that pastes the first prompt then belong to the account.
 *
 * What the line needs is in a folder made for this one start: the first prompt, and the file
 * `mct` answers into. The folder is open to the factory's account and to the one named, by an
 * access list. It is under the host's temporary folder, which every account enters, where the
 * factory's own folder is closed to most. It is removed when the start has answered or has been
 * given up, which also cancels a line that was typed and has not run: the shell finds no folder to
 * answer into.
 *
 * The plan is made here, by the same program from the same checkout, so the fingerprint `mct`
 * checks as the account is the one of the plan that was shown.
 *
 * This file decides nothing about who may start where. The route asks `startGate` first.
 */

import { execFile } from "node:child_process"
import { createHash, randomBytes } from "node:crypto"
import { existsSync } from "node:fs"
import fs from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { promisify } from "node:util"
import { startTeamSession, type TeamSessionAnswer, type TeamSessionOptions } from "@miadi/tide"
import { tideAccountAddress, type TideAccount } from "@miadi/tide-contract"
import { accountAct, accountRead, AccountDoorError } from "@/lib/account-door"
import { factoryAccount } from "@/lib/cockpit-accounts"
import { CODE_MODE_ENV } from "@/lib/tide-team-session"

const pExecFile = promisify(execFile)
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** How long the account's shell may take to come up: about ten seconds on gaia. */
const SHELL_WAIT_MS = 25_000
/** How long `mct` may take to answer once its line is typed, with a shell still coming up. */
const ANSWER_WAIT_MS = 60_000

/** One word of a shell line, as the account's shell reads it back. */
export const shellWord = (s: string) => (/^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`)

/** The plan's fingerprint with the account in it: a plan shown for one account starts in no other. */
export function accountFingerprint(address: string, fingerprint: string): string {
  return createHash("sha256").update(JSON.stringify([address, fingerprint])).digest("hex").slice(0, 16)
}

/** How the account runs `mct`: the program @miadi/tide runs for the factory's own account, on the account's own node. */
export function accountMct(env: NodeJS.ProcessEnv = process.env, cwd: string = process.cwd()): string[] {
  const named = env.MIADI_MCT_BIN?.trim()
  if (named) return [named]
  const checkout = path.join(cwd, "packages", "chronicle-tui", "dist", "mct.js")
  return existsSync(/*turbopackIgnore: true*/ checkout) ? ["node", checkout] : ["mct"]
}

export interface StartLine {
  mct: string[]
  opts: TeamSessionOptions
  /** `mct`'s own fingerprint of the plan, without the account. */
  fingerprint: string
  files: { prompt: string | null; answer: string; said: string }
}

/** The line the account's shell runs. Pure: a test reads it. The options are those of `startTeamSession` in @miadi/tide. */
export function startLine({ mct, opts, fingerprint, files }: StartLine): string {
  const words = [...mct, "new", opts.team, opts.session, "--cwd", opts.cwd, "--json"]
  if (opts.launch === null) words.push("--no-launch")
  else words.push("--launch", opts.launch)
  if (opts.codeMode && opts.launch !== null) words.push("--env", `${CODE_MODE_ENV}=1`, "--no-remote")
  else if (opts.remote && opts.launch !== null) words.push("--remote")
  if (files.prompt) words.push("--prompt-file", files.prompt)
  words.push("--expect", fingerprint)
  return `${words.map(shellWord).join(" ")} >${shellWord(files.answer)} 2>${shellWord(files.said)}; exit`
}

/** What the start needs of the host. A test passes its own. */
export interface AccountStartDeps {
  plan: (opts: TeamSessionOptions) => Promise<TeamSessionAnswer>
  act: typeof accountAct
  read: typeof accountRead
  /** Opens a folder of this start to the account: to enter it, to read the prompt, to write the answer. */
  share: (user: string, folder: string, files: StartLine["files"]) => Promise<void>
  /** Makes the folder of this start, which only the service's account enters until it is shared. */
  folder: () => Promise<string>
  mct: () => string[]
  pause: (ms: number) => Promise<unknown>
  now: () => number
}

const share: AccountStartDeps["share"] = async (user, folder, files) => {
  // The modes come first: a chmod after an access list would narrow what the list gives.
  await pExecFile("setfacl", ["-m", `u:${user}:x`, folder])
  if (files.prompt) await pExecFile("setfacl", ["-m", `u:${user}:r`, files.prompt])
  await pExecFile("setfacl", ["-m", `u:${user}:rw`, files.answer, files.said])
}

const hostDeps: AccountStartDeps = {
  plan: startTeamSession,
  act: accountAct,
  read: accountRead,
  share,
  folder: () => fs.mkdtemp(path.join(tmpdir(), "miadi-account-start-")),
  mct: accountMct,
  pause,
  now: Date.now,
}

const doorSaid = (err: unknown) => (err instanceof Error ? err.message : String(err)).replace(/^miadi-local-account: /, "")

/**
 * The plan to start a session on a team in `account`, or with `run` the session started there and
 * its pane. The answers are those of `startTeamSession`, with the fingerprint of the plan and the
 * account together.
 */
export async function startTeamSessionInAccount(account: TideAccount, opts: TeamSessionOptions, over: Partial<AccountStartDeps> = {}): Promise<TeamSessionAnswer> {
  const deps = { ...hostDeps, ...over }
  const address = tideAccountAddress(account)
  // `~` is the home of whoever reads it, and the plan is read by two accounts.
  if (opts.cwd.startsWith("~")) return { state: "refused", reason: `In ${address} the folder is a full path, not one that starts with ~.` }
  const { run, expect, ...asked } = opts
  const plan = await deps.plan({ ...asked, run: false })
  if (plan.state === "refused") {
    // The plan looks for the name in this service's own tmux. Whether it is free in the other account, `mct` answers there, when it starts.
    if (/already exists/.test(plan.reason ?? "")) return { ...plan, reason: `A session named ${opts.session} already runs in ${tideAccountAddress(factoryAccount())}, where the plan is made. Give this one another name.` }
    return plan
  }
  if (!plan.fingerprint) return { state: "refused", reason: "The plan came without its fingerprint, so nothing starts." }
  const shown = { ...plan, fingerprint: accountFingerprint(address, plan.fingerprint) }
  if (!run) return shown
  if (expect !== shown.fingerprint) return { ...shown, state: "changed" }
  const answer = await runInAccount(account, asked, plan.fingerprint, deps)
  // What `mct` answers as the account carries its own fingerprint: the caller knows the one that was shown.
  return { ...answer, ...(answer.fingerprint ? { fingerprint: accountFingerprint(address, answer.fingerprint) } : {}) }
}

async function runInAccount(account: TideAccount, opts: TeamSessionOptions, fingerprint: string, deps: AccountStartDeps): Promise<TeamSessionAnswer> {
  const address = tideAccountAddress(account)
  const id = randomBytes(4).toString("hex")
  const folder = await deps.folder()
  const prompt = opts.launch !== null && opts.prompt ? opts.prompt : null
  const files = { prompt: prompt !== null ? path.join(folder, "prompt.md") : null, answer: path.join(folder, "answer.json"), said: path.join(folder, "said.txt") }
  // The shell that runs the line. It closes by itself.
  const shell = `miadi-start-${id}`
  let opened = false
  try {
    if (files.prompt && prompt !== null) await fs.writeFile(files.prompt, prompt, { mode: 0o600 })
    for (const file of [files.answer, files.said]) await fs.writeFile(file, "", { mode: 0o600 })
    await deps.share(account.user, folder, files)

    await deps.act(account.user, { verb: "session-new", name: shell })
    opened = true
    const rows = JSON.parse(await deps.read(account.user, { verb: "terminals" })) as { session_name?: string; pane_id?: string }[]
    const pane = rows.find((row) => row.session_name === shell)?.pane_id
    if (!pane) return { state: "refused", reason: `The shell ${shell} was opened in ${address} and its pane is not listed there, so nothing was started.` }

    await shellSettled(account.user, pane, deps)
    await deps.act(account.user, { verb: "type", pane, text: startLine({ mct: deps.mct(), opts, fingerprint, files }) })
    await deps.act(account.user, { verb: "key", pane, key: "Enter" })

    const until = deps.now() + ANSWER_WAIT_MS
    while (deps.now() < until) {
      await deps.pause(400)
      const answer = await answered(files.answer)
      if (answer) return answer
      // `mct` writes its answer, then the shell writes nothing more: words here with no answer are why it did not run.
      const said = (await fs.readFile(files.said, "utf8").catch(() => "")).trim()
      if (said) {
        await deps.pause(600)
        return (await answered(files.answer)) ?? { state: "refused", reason: `${address} could not run the start: ${said.split("\n").pop()?.slice(0, 300)}` }
      }
    }
    return { state: "refused", reason: `The start was typed in ${address} and did not answer within ${ANSWER_WAIT_MS / 1000} s. It was given up. The shell it was typed in is ${shell}, in that account.` }
  } catch (err) {
    if (err instanceof AccountDoorError && err.kind === "refused" && !opened) return { state: "refused", reason: doorSaid(err) }
    throw err
  } finally {
    await fs.rm(folder, { recursive: true, force: true }).catch((err) => console.error(`[account-team-start] ${folder} was not removed`, err))
  }
}

/** `mct`'s answer, or null while it is not whole. */
async function answered(file: string): Promise<TeamSessionAnswer | null> {
  try {
    const answer = JSON.parse(await fs.readFile(file, "utf8")) as TeamSessionAnswer
    return typeof answer?.state === "string" ? answer : null
  } catch {
    return null
  }
}

/** Waits until the shell's screen holds something and has held still, so the line is typed at a prompt. A shell that never settles is typed into all the same: the terminal keeps the line for it. */
async function shellSettled(user: string, pane: string, deps: AccountStartDeps): Promise<void> {
  const until = deps.now() + SHELL_WAIT_MS
  let last = ""
  let still = 0
  while (deps.now() < until) {
    await deps.pause(700)
    const screen = await deps
      .read(user, { verb: "peek", pane, lines: 20 })
      .then((out) => String((JSON.parse(out) as { content?: unknown }).content ?? "").trim())
      .catch(() => "")
    still = screen && screen === last ? still + 1 : 0
    if (still >= 2) return
    last = screen
  }
}
