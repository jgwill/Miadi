/**
 * A drawing kept in a repository, read for Weaverbird (rispecs/weaverbird/SPEC.md).
 *
 * An agent names a drawing by its `rise://` address, the address a specification already
 * has (`@miadi/inquiry-weave`, rise-dsl.ts), and pins it when it wants to:
 *
 *   rise://jgwill/Miadi/rispecs/shorts-registration/shorts-registration.erdf.json@feature/shorts-registration-spec
 *   rise://jgwill/Miadi/rispecs/shorts-registration/shorts-registration.erdf.json@pull/1195
 *   rise://jgwill/Miadi/rispecs/shorts-registration/shorts-registration.erdf.json
 *
 * `@<branch|tag|commit>` reads there; `@pull/<n>` reads the pull request's head, in its fork
 * when it has one; no pin reads where the drawing lives now, in the order the rise:// door
 * uses (default branch, then an open pull request's branch: `resolveRiseLocation`, #888).
 * Every answer carries the commit it read, so the same drawing can be asked for again.
 *
 * The factory reads with its own GitHub token, so a private repository's drawing reaches
 * whoever the gate admits (`lib/weaverbird/access.ts`). Two limits keep that narrow: only
 * the repositories `WEAVERBIRD_REPOSITORIES` lists (default jgwill/Miadi), and only drawing
 * files. A repository outside the list answers as one that does not exist.
 *
 * Server-only. Never logs or returns the token.
 */

import { resolveRiseLocation } from "@miadi/inquiry-weave"
import { parseRiseUri, type ParsedRiseUri } from "@miadi/inquiry-weave/references"

export type WeaverbirdKind = "machine" | "erd" | "sequence" | "decision" | "system"

/** A drawing's file name: a state machine, an ERD, a scenario, a decision model or a system. */
export const WEAVERBIRD_FILE = /^[A-Za-z0-9][A-Za-z0-9._-]*\.(smdf|erdf|sqdf|dmdf|sysdf)\.json$/
const SUFFIX_KIND: Record<string, WeaverbirdKind> = { smdf: "machine", erdf: "erd", sqdf: "sequence", dmdf: "decision", sysdf: "system" }

/** The same ceiling as the episode room's drawings (app/chronicle/lib/drawings.ts). */
export const MAX_DRAWING_BYTES = 1_500_000
export const DEFAULT_REPOSITORIES: readonly string[] = ["jgwill/Miadi"]
export const ADDRESS_HINT = "rise://<owner>/<repo>/<path>.(smdf|erdf|sqdf|dmdf|sysdf).json, pinned with @<branch>, @pull/<n> or @<commit> when you want one, or miadi-chronicle://<episode>/diagrams/<file> for a drawing an episode keeps"

type Env = Record<string, string | undefined>

export function weaverbirdKind(path: string): WeaverbirdKind | null {
  const m = WEAVERBIRD_FILE.exec(path.split("/").pop() ?? "")
  return m ? SUFFIX_KIND[m[1]!]! : null
}

/** The repositories Weaverbird reads from, lower-cased: `WEAVERBIRD_REPOSITORIES` (comma or space separated), else jgwill/Miadi. */
export function weaverbirdRepositories(env: Env = process.env): string[] {
  const raw = env.WEAVERBIRD_REPOSITORIES?.trim()
  const list = raw ? raw.split(/[\s,]+/).filter(Boolean) : DEFAULT_REPOSITORIES
  return [...new Set(list.map((r) => r.toLowerCase()))]
}

/** The GitHub token the factory reads with: its own account first, then the tokens the rise:// door reads. */
export function weaverbirdGithubToken(env: Env = process.env): string | undefined {
  for (const name of ["WEAVERBIRD_GITHUB_TOKEN", "MIADI_FACTORY_GITHUB_TOKEN", "MIADI_GH_TOKEN", "GITHUB_TOKEN", "GITHUB_PERSONAL_ACCESS_TOKEN"]) {
    const value = env[name]?.trim()
    if (value) return value
  }
  return undefined
}

export type DrawingRef = { kind: "pull"; number: number } | { kind: "ref"; name: string } | { kind: "where-it-lives" }

/** What the address's `@` pins: a pull request, a branch, tag or commit, or nothing. Null for a name git refuses. */
export function drawingRefOf(pin: string | undefined): DrawingRef | null {
  if (!pin) return { kind: "where-it-lives" }
  const pull = /^(?:pull|pr)\/(\d{1,7})$/i.exec(pin)
  if (pull) return { kind: "pull", number: Number(pull[1]) }
  if (pin.split("/").some((s) => !s || s.startsWith(".") || s.endsWith(".lock")) || pin.includes("..")) return null
  return { kind: "ref", name: pin }
}

export interface DrawingAddress {
  /** The address as rise-dsl writes it back. */
  address: string
  parsed: ParsedRiseUri
  /** `<owner>/<repo>` as written. */
  repository: string
  path: string
  ref: DrawingRef
  kind: WeaverbirdKind
}

export interface Refusal {
  ok: false
  status: number
  error: string
  hint?: string
  /** What was looked at, in order, when nothing was found. */
  checked?: string[]
  /** The episode's room, when the episode was found and the drawing was not. */
  room?: { url: string; number: number }
}

export function parseDrawingAddress(address: string): { ok: true; value: DrawingAddress } | Refusal {
  const parsed = parseRiseUri(address)
  if (!parsed) return { ok: false, status: 400, error: "Not a rise:// address", hint: ADDRESS_HINT }
  const kind = weaverbirdKind(parsed.path)
  if (!kind) return { ok: false, status: 400, error: "Not a drawing: a drawing's path ends in .smdf.json, .erdf.json, .sqdf.json, .dmdf.json or .sysdf.json", hint: ADDRESS_HINT }
  const ref = drawingRefOf(parsed.commit)
  if (!ref) return { ok: false, status: 400, error: `Not a branch, tag, commit or pull/<n>: ${parsed.commit}`, hint: ADDRESS_HINT }
  return { ok: true, value: { address: parsed.canonical, parsed, repository: `${parsed.owner}/${parsed.repo}`, path: parsed.path, ref, kind } }
}

export type FoundBy = "asked" | "pull-request" | "default-branch" | "recorded-commit"

export interface RepoDrawing {
  /** Where the drawing is kept: a repository here, an episode in ./episode-drawing.ts. */
  from: "repository"
  address: string
  kind: WeaverbirdKind
  /** The drawing's own name (`settings.name`), else the file's stem. */
  name: string
  /** The document as the canvases draw it. */
  definition: unknown
  bytes: number
  source: {
    /** Where the file was read: the fork, for a pull request from one. */
    repository: string
    path: string
    /** The branch, tag or commit asked for, or the branch where it was found. */
    ref: string
    /** The commit read: ask for `@<commit>` to read the same drawing again. */
    commit: string
    found: FoundBy
    pull?: { number: number; url: string; title?: string }
    /** The file's page on GitHub at that commit. */
    url: string
  }
}

export interface ReadOptions {
  token?: string
  fetchImpl?: typeof fetch
  apiBase?: string
  /** Per request. Default 6000 ms. */
  timeoutMs?: number
  repositories?: readonly string[]
}

class Unreachable extends Error {}

const segments = (p: string) => p.split("/").map(encodeURIComponent).join("/")
const COMMIT = /^[0-9a-f]{40}$/

/** A state machine may be written wrapped (`{ stateMachine }`); the canvas draws the machine itself (as drawings.ts). */
export function unwrapDrawing(kind: WeaverbirdKind, raw: unknown): unknown {
  if (kind !== "machine" || !raw || typeof raw !== "object") return raw
  const o = raw as Record<string, unknown>
  return o.stateMachine ?? o.definition ?? raw
}

/** The drawing's own name (`settings.name`), else its file's stem. */
export function drawingNameOf(definition: unknown, path: string): string {
  const name = (definition as { settings?: { name?: unknown } } | null)?.settings?.name
  if (typeof name === "string" && name.trim()) return name.trim()
  return (path.split("/").pop() ?? path).replace(/\.(smdf|erdf|sqdf|dmdf|sysdf)\.json$/, "")
}

export async function readRepoDrawing(address: DrawingAddress, options: ReadOptions = {}): Promise<{ ok: true; drawing: RepoDrawing } | Refusal> {
  const repositories = (options.repositories ?? weaverbirdRepositories()).map((r) => r.toLowerCase())
  if (!repositories.includes(address.repository.toLowerCase())) return { ok: false, status: 404, error: "No such drawing" }

  const fetchImpl = options.fetchImpl ?? fetch
  const api = (options.apiBase ?? "https://api.github.com").replace(/\/$/, "")
  const token = options.token
  const call = async (route: string, accept = "application/vnd.github+json"): Promise<Response> => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 6000)
    try {
      return await fetchImpl(`${api}${route}`, {
        headers: { accept, "x-github-api-version": "2022-11-28", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        signal: controller.signal,
      })
    } catch (error) {
      throw new Unreachable(error instanceof Error ? error.message : String(error))
    } finally {
      clearTimeout(timer)
    }
  }
  const repo = address.repository

  try {
    let where: { repository: string; ref: string; commit?: string; found: FoundBy; pull?: RepoDrawing["source"]["pull"] }
    let checked: string[] | undefined
    if (address.ref.kind === "pull") {
      const n = address.ref.number
      const res = await call(`/repos/${repo}/pulls/${n}`)
      if (res.status === 404) return { ok: false, status: 404, error: `No such pull request: ${repo}#${n}` }
      if (!res.ok) throw new Unreachable(`GitHub answered ${res.status} for ${repo}#${n}`)
      const pull = (await res.json()) as { html_url?: string; title?: string; head?: { sha?: string; ref?: string; repo?: { full_name?: string } | null } }
      const headRepo = pull.head?.repo?.full_name
      const sha = pull.head?.sha
      if (!headRepo || !sha) return { ok: false, status: 404, error: `The branch of ${repo}#${n} is gone` }
      where = {
        repository: headRepo,
        ref: pull.head?.ref || sha,
        commit: sha,
        found: "pull-request",
        pull: { number: n, url: pull.html_url ?? `https://github.com/${repo}/pull/${n}`, ...(pull.title ? { title: pull.title } : {}) },
      }
    } else if (address.ref.kind === "ref") {
      where = { repository: repo, ref: address.ref.name, found: "asked" }
    } else {
      const location = await resolveRiseLocation(address.parsed, { token, fetchImpl, apiBase: options.apiBase, timeoutMs: options.timeoutMs ?? 6000 })
      checked = location.checked
      if (location.via === "unverified") return { ok: false, status: 502, error: "GitHub not reached", checked }
      if (!location.url || !location.repository || !location.ref) return { ok: false, status: 404, error: "No such drawing", checked }
      where = {
        repository: location.repository,
        ref: location.ref,
        found: location.via === "pull-request" || location.via === "default-branch" || location.via === "recorded-commit" ? location.via : "asked",
        ...(location.pull ? { pull: location.pull } : {}),
      }
    }

    // Pin it: the commit the ref names now.
    if (!where.commit) {
      const res = await call(`/repos/${where.repository}/commits/${segments(where.ref)}`, "application/vnd.github.sha")
      if (res.status === 404 || res.status === 422) return { ok: false, status: 404, error: `No such branch, tag or commit in ${where.repository}: ${where.ref}`, ...(checked ? { checked } : {}) }
      if (!res.ok) throw new Unreachable(`GitHub answered ${res.status} for ${where.repository}@${where.ref}`)
      const sha = (await res.text()).trim()
      if (!COMMIT.test(sha)) throw new Unreachable(`GitHub gave no commit for ${where.repository}@${where.ref}`)
      where.commit = sha
    }

    const res = await call(`/repos/${where.repository}/contents/${segments(address.path)}?ref=${where.commit}`, "application/vnd.github.raw+json")
    if (res.status === 404) return { ok: false, status: 404, error: `No such drawing in ${where.repository} at ${where.commit.slice(0, 8)}`, ...(checked ? { checked } : {}) }
    if (!res.ok) throw new Unreachable(`GitHub answered ${res.status} for ${address.path}`)
    const declared = Number(res.headers.get("content-length") ?? "")
    if (declared > MAX_DRAWING_BYTES) return { ok: false, status: 413, error: "The drawing is larger than 1.5 MB" }
    const text = await res.text()
    const bytes = Buffer.byteLength(text, "utf8")
    if (bytes > MAX_DRAWING_BYTES) return { ok: false, status: 413, error: "The drawing is larger than 1.5 MB" }
    let raw: unknown
    try {
      raw = JSON.parse(text)
    } catch {
      return { ok: false, status: 422, error: "The drawing does not parse as JSON" }
    }
    // A folder answers with its listing.
    if (Array.isArray(raw) || !raw || typeof raw !== "object") return { ok: false, status: 404, error: "No such drawing" }

    const definition = unwrapDrawing(address.kind, raw)
    return {
      ok: true,
      drawing: {
        from: "repository",
        address: address.address,
        kind: address.kind,
        name: drawingNameOf(definition, address.path),
        definition,
        bytes,
        source: {
          repository: where.repository,
          path: address.path,
          ref: where.ref,
          commit: where.commit,
          found: where.found,
          ...(where.pull ? { pull: where.pull } : {}),
          url: `https://github.com/${where.repository}/blob/${where.commit}/${segments(address.path)}`,
        },
      },
    }
  } catch (error) {
    if (!(error instanceof Unreachable)) throw error
    return { ok: false, status: 502, error: "GitHub not reached", checked: [error.message] }
  }
}
