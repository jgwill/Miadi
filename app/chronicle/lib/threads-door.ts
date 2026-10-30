// The threads door: open a plot thread, append a beat or set a state in an episode's
// threads.yaml, after checking each beat's ref, and land that one file. A beat refused by its
// check writes nothing. Ref: jgwill/Miadi#780 (Episode 560,
// desk-plot-threads-for-every-episode-261026.md, P1).
import { execFile } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { promisify } from "node:util"
import { JSON_SCHEMA, load } from "js-yaml"
import { resolveEpisodeDir } from "@miadi/episode-vessel"
import { chronicleGitRoot, landPaths, preflightChronicle, withChronicleLock } from "@miadi/inquiry-weave"
import { chronicleRoot } from "./getManifest"
import { findTakeEpisode } from "./takes"
import { resolveDeskEpisode } from "@/app/ncp/desk/lib/desk-store"
import { appendBeat, isThreadState, openThread, setState, THREAD_DOMAINS, threadCodes, ThreadTextError, type ThreadInput, type ThreadState } from "./threads-text"
import { readDesk } from "@/app/ncp/desk/lib/desk-store"

const run = promisify(execFile)

export class ThreadDoorError extends Error {
  constructor(public readonly status: 400 | 404 | 409 | 422, message: string) {
    super(message)
    this.name = "ThreadDoorError"
  }
}

export type ThreadAct =
  | { act: "open"; thread: ThreadInput; keeper?: string }
  | { act: "beat"; code: string; ref: string; at: string; what: string }
  | { act: "state"; code: string; state: ThreadState; note?: string }

export interface RefCheck {
  ok: boolean
  kind: "commit" | "repo-commit" | "take" | "review" | "card" | "unknown"
  reason: string
}

const CODE = /^PT\d{1,3}$/
const DAY = /^\d{4}-\d{2}-\d{2}$/
const REVIEW_BASE = () => (process.env.MIADI_REVIEW_BASE_URL ?? "https://miadi-review-service.vercel.app").replace(/\/+$/, "")

async function isCommit(repo: string, sha: string): Promise<boolean> {
  try {
    await run("git", ["-C", repo, "cat-file", "-e", `${sha}^{commit}`], { timeout: 10_000 })
    return true
  } catch {
    return false
  }
}

/** Where `owner/repo` is checked out on this host: the env map first, then the usual places, each with a matching origin. */
async function checkoutOf(slug: string): Promise<string | null> {
  const map = (() => {
    try {
      return JSON.parse(process.env.MIADI_REPO_CHECKOUTS ?? "{}") as Record<string, string>
    } catch {
      return {} as Record<string, string>
    }
  })()
  const [owner, repo] = slug.split("/")
  const candidates = [map[slug], path.join("/workspace/repos", owner!, repo!), path.join("/a/src", repo!), slug === "jgwill/Miadi" ? process.cwd() : undefined].filter(
    (p): p is string => !!p,
  )
  for (const dir of candidates) {
    try {
      const { stdout } = await run("git", ["-C", dir, "remote", "get-url", "origin"], { timeout: 5_000 })
      if (stdout.trim().replace(/\.git$/, "").toLowerCase().endsWith(slug.toLowerCase())) return dir
    } catch {}
  }
  return null
}

/** A beat's ref must name something that exists: a chronicle commit, a commit in a checked-out repository, a take, or a review. */
export async function checkRef(ref: string): Promise<RefCheck> {
  const value = ref.trim()
  let m: RegExpExecArray | null
  if ((m = /^([\w.-]+\/[\w.-]+)@([0-9a-f]{7,40})$/i.exec(value))) {
    const repo = await checkoutOf(m[1]!)
    if (!repo) return { ok: false, kind: "repo-commit", reason: `No checkout of ${m[1]} on this host, so ${m[2]} cannot be checked.` }
    return (await isCommit(repo, m[2]!))
      ? { ok: true, kind: "repo-commit", reason: `a commit in ${m[1]}` }
      : { ok: false, kind: "repo-commit", reason: `${m[2]} is not a commit in ${m[1]}.` }
  }
  if (/^[0-9a-f]{7,40}$/i.test(value)) {
    const gitRoot = await chronicleGitRoot(chronicleRoot())
    return (await isCommit(gitRoot, value))
      ? { ok: true, kind: "commit", reason: "a commit in the chronicle" }
      : { ok: false, kind: "commit", reason: `${value} is not a commit in the chronicle.` }
  }
  if ((m = /^take\s+(\d{12})$/i.exec(value))) {
    const holder = findTakeEpisode(m[1]!)
    return holder
      ? { ok: true, kind: "take", reason: `a take in ${holder.address}` }
      : { ok: false, kind: "take", reason: `No episode holds take ${m[1]}.` }
  }
  // A card at an Author's Desk (Episode 560, B2): the desk file must hold that card.
  if ((m = /^miadi-chronicle:([^/#\s]+)\/desk\/([a-z0-9][a-z0-9._-]{0,79})\.desk\.json#([A-Za-z0-9._-]+)$/.exec(value))) {
    let episode
    try {
      episode = resolveDeskEpisode(m[1]!)
    } catch {
      return { ok: false, kind: "card", reason: `No single episode answers to ${m[1]}.` }
    }
    const { desk } = readDesk(episode, m[2]!)
    if (!desk) return { ok: false, kind: "card", reason: `There is no desk ${m[2]} in ${episode.address}.` }
    const card = desk.cards.find((c) => c.id === m![3])
    return card
      ? { ok: true, kind: "card", reason: `a card at ${desk.author}'s desk in ${episode.address}` }
      : { ok: false, kind: "card", reason: `${desk.author}'s desk in ${episode.address} has no card ${m[3]}.` }
  }
  if ((m = /^miadi-review:([0-9a-f-]{36})$/i.exec(value))) {
    try {
      const res = await fetch(`${REVIEW_BASE()}/review/${m[1]}/raw`, { signal: AbortSignal.timeout(10_000) })
      return res.ok ? { ok: true, kind: "review", reason: "a published review" } : { ok: false, kind: "review", reason: `The review service answered ${res.status} for ${m[1]}.` }
    } catch (error) {
      return { ok: false, kind: "review", reason: `The review service could not be reached: ${(error as Error).message}` }
    }
  }
  return {
    ok: false,
    kind: "unknown",
    reason: `"${value}" is not a ref this door can check: use a chronicle commit, owner/repo@sha, "take <12 digits>", miadi-review:<uuid> or a desk card (miadi-chronicle:<episode>/desk/<key>.desk.json#<card>).`,
  }
}

function parsed(text: string): { threads: Array<Record<string, unknown>> } {
  const value = load(text, { schema: JSON_SCHEMA }) as { threads?: unknown }
  if (!value || !Array.isArray(value.threads)) throw new ThreadDoorError(422, "The record would not read back as a list of threads, so nothing was written.")
  return value as { threads: Array<Record<string, unknown>> }
}

function nonEmpty(value: unknown, name: string, max = 2000): string {
  if (typeof value !== "string" || !value.trim()) throw new ThreadDoorError(400, `\`${name}\` is required.`)
  if (value.length > max) throw new ThreadDoorError(400, `\`${name}\` is longer than ${max} characters.`)
  return value.trim()
}

/** Apply one act to an episode's threads.yaml and land it. `by` names who made the act. */
export async function threadDoor(episodeRef: string, act: ThreadAct, by: string, options: { dryRun?: boolean; land?: boolean } = {}) {
  let episode
  try {
    episode = resolveDeskEpisode(episodeRef)
  } catch (error) {
    throw new ThreadDoorError(404, (error as Error).message)
  }
  const root = chronicleRoot()
  const dir = resolveEpisodeDir(episode.name, { root }).dir
  const file = path.join(dir, "threads.yaml")
  const gitRoot = await chronicleGitRoot(root)
  const relative = path.relative(gitRoot, file)

  const change = async () => {
    const text = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null
    let next: string
    let code: string
    let summary: string
    let check: RefCheck | null = null
    try {
      if (act.act === "open") {
        const t = act.thread
        // A thread opened without a code takes the next free one, read under the lock.
        code = t.code?.trim() ? nonEmpty(t.code, "code", 8) : `PT${Math.max(0, ...(text ? threadCodes(text) : []).map((c) => Number(c.slice(2)) || 0)) + 1}`
        if (!CODE.test(code)) throw new ThreadDoorError(400, "`code` is PT followed by a number, for example PT4.")
        if (!isThreadState(t.state)) throw new ThreadDoorError(400, "`state` is one of emerging, active, resolved, deferred, blocked, superseded.")
        if (!DAY.test(t.opened_at ?? "")) throw new ThreadDoorError(400, "`opened_at` is a day, YYYY-MM-DD.")
        if (t.domain !== undefined && !(THREAD_DOMAINS as readonly string[]).includes(t.domain)) {
          throw new ThreadDoorError(400, "`domain` is creative, ceremony or engineering.")
        }
        next = openThread(text, { episode: episode.name, keeper: act.keeper?.trim() || by, openedBy: by }, {
          ...t,
          code,
          thread: nonEmpty(t.thread, "thread", 200),
          wanted_result: nonEmpty(t.wanted_result, "wanted_result"),
          current_reality: nonEmpty(t.current_reality, "current_reality"),
        })
        summary = `opened ${code}, ${t.thread}`
      } else {
        if (text === null) throw new ThreadDoorError(404, `${episode.name} has no threads.yaml yet: open a thread first.`)
        code = nonEmpty(act.code, "code", 8)
        if (act.act === "beat") {
          const ref = nonEmpty(act.ref, "ref", 200)
          if (!DAY.test(act.at ?? "")) throw new ThreadDoorError(400, "`at` is the day of the record, YYYY-MM-DD.")
          const what = nonEmpty(act.what, "what", 500)
          check = await checkRef(ref)
          if (!check.ok) throw new ThreadDoorError(422, `The beat was not written: ${check.reason}`)
          next = appendBeat(text, code, { ref, at: act.at, by, what })
          summary = `a beat on ${code}: ${what.slice(0, 80)}`
        } else {
          if (!isThreadState(act.state)) throw new ThreadDoorError(400, "`state` is one of emerging, active, resolved, deferred, blocked, superseded.")
          next = setState(text, code, act.state, act.note)
          summary = `${code} is ${act.state}`
        }
      }
    } catch (error) {
      if (error instanceof ThreadTextError) throw new ThreadDoorError(409, error.message)
      throw error
    }
    const record = parsed(next)
    const thread = record.threads.find((t) => t.code === code) ?? null
    if (options.dryRun) return { written: false, summary, thread, check }
    const temp = `${file}.${process.pid}.tmp`
    fs.writeFileSync(temp, next)
    fs.renameSync(temp, file)
    return { written: true, summary, thread, check }
  }

  // One writer at a time: the change and its landing hold the chronicle's lock together.
  return withChronicleLock(gitRoot, async () => {
    const result = await change()
    if (!result.written || options.land === false) return { episode, file: relative, dryRun: !!options.dryRun, ...result, landing: null }
    const preflight = await preflightChronicle(gitRoot)
    if (!preflight.ok) return { episode, file: relative, dryRun: false, ...result, landing: { state: "owed", observed: preflight.message ?? "the chronicle checkout is not ready" } }
    const landed = await landPaths({
      gitRoot,
      paths: [relative],
      subject: `ep${episode.number} threads: ${result.summary}`,
      body: `Through the threads door, by ${by}. Each beat's ref was checked before it was written.\n\nRef: jgwill/Miadi#780`,
    })
    // A merge with origin that conflicted is aborted, so the shared checkout is left as it was (as landDesk does).
    try {
      const { stdout } = await run("git", ["-C", gitRoot, "rev-parse", "--absolute-git-dir"], { timeout: 5_000 })
      if (fs.existsSync(path.join(stdout.trim(), "MERGE_HEAD"))) {
        await run("git", ["-C", gitRoot, "merge", "--abort"], { timeout: 10_000 }).catch(() => undefined)
        return { episode, file: relative, dryRun: false, ...result, landing: { state: "owed", observed: `the merge with origin/main conflicted and was aborted; ${landed.integration.observed}` } }
      }
    } catch {}
    const ok = (landed.commit.state === "committed" || /nothing to commit/i.test(landed.commit.observed)) && landed.push.state === "pushed"
    return {
      episode,
      file: relative,
      dryRun: false,
      ...result,
      landing: { state: ok ? "landed" : "owed", ...(landed.commit.sha ? { sha: landed.commit.sha } : {}), observed: `${landed.commit.observed}; ${landed.push.observed}` },
    }
  })
}
