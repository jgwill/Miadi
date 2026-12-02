// Annotate an agent's last reply from a non-terminal client, and deliver the
// review into its tmux pane — the web leg of the plannotator review loop.
//
// This module owns NO resolution and NO delivery logic of its own. Both belong
// to this package's scripts/plannotator-tmux-review.sh (installed by miadi-tide
// in /usr/lib/miadi-tide),
// which already proves the reply belongs to the pane, keeps every run in a
// durable vessel, refuses to paste while a human is typing, and pastes with
// bracketed paste so a multi-line review does not submit itself line by line.
// A second implementation of any of that would drift from the first. So this
// is an adapter: it runs the script's two non-interactive legs (`--no-tui` to
// fetch, `--from-file … --no-tui` to deliver) and `plannotator-tui` headlessly
// for marks and exports, through execFile argument arrays (no shell).
//
// Marks made here land in the same store the terminal TUI reads
// (~/.plannotator/clients/plannotator-tui/annotations/…, keyed by document
// path), so a review begun in the browser can be finished in `tan`, and the
// other way round. Measured 2026-09-12 on gaia: `--annotate-block`,
// `--annotate` and `--export` all return 0 from a process with no TTY.
//
// Second pass, 2026-09-12, from Mia's marks on the first account (Episode 339):
//   • A vessel remembers the pane it was fetched from (`source.json`), and
//     deliver() refuses any other pane. Root containment and the pane guard
//     never bound a document to its source, and the script's `--from-file` leg
//     skips agent resolution — so before this, a reply read from pane A could
//     be pasted into pane B by anyone holding the writer token.
//   • Every mark made through this module carries a stable principal id and a
//     readable name (`author` / `author_name` on the record — both fields exist
//     in plannotator-tui 0.6.0's struct and survive export and further marks).
//     Marks made earlier stay unattributed; nothing here assigns an author
//     after the fact. A mark made in the terminal TUI through the review script
//     carries the person the script verified (jgwill/Miadi#937).
//
// Ref: jgwill/gaia#80 · foundations/annotation-as-coordination/

import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { mkdir, readdir, readFile, realpath, rm, writeFile } from "node:fs/promises"
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path"
import { homedir } from "node:os"
import { existsSync } from "node:fs"
import { randomBytes } from "node:crypto"
import { TideError } from "./errors"
import { AUTHOR_BASES, isMarkAuthor, MARK_KINDS, resolveQuote } from "@miadi/annotate-core"
import type {
  AnnotateBlock,
  AnnotateDocument,
  AuthorBasis,
  DeliverOutcome,
  MarkAuthor,
  MarkKind,
  QuoteSelector,
  StoredMark,
} from "@miadi/annotate-core"

const pExecFile = promisify(execFile)

/** The copy the miadi-tide package installs, beside its pane-write guard. */
export const PACKAGED_REVIEW_SCRIPT = "/usr/lib/miadi-tide/plannotator-tmux-review.sh"
/** The canonical source checkout, used when miadi-tide is not installed. */
export const DEFAULT_REVIEW_SCRIPT = "/a/src/Miadi/packages/tide/scripts/plannotator-tmux-review.sh"
export const REVIEW_SCRIPT_ENV = "PLANNOTATOR_TMUX_REVIEW_SCRIPT"
/** The script's own override for where run vessels live. Same name, same meaning. */
export const VESSEL_ROOT_ENV = "PLANNOTATOR_TMUX_REVIEW_DIR"
export const PLANNOTATOR_BIN_ENV = "PLANNOTATOR_TUI_BIN"
/** Where plannotator-tui keeps its records; override for tests. */
export const STORE_ROOT_ENV = "PLANNOTATOR_STORE_DIR"
/** Web-made runs sit under `<root>/web/<stamp>/` so `cdtan` still lists terminal runs first. */
export const WEB_VESSEL_SUBDIR = "web"
/** The vessel's memory of where its document came from. */
export const SOURCE_FILE = "source.json"

/**
 * Anything tmux accepts as a target, minus anything that could read as an
 * option (no leading `-`) or reach a shell (there is no shell, but the script
 * hands it to `tmux -t`). `%56`, `56`, `trading-gold`, `sess:1.0` all pass.
 */
export const ANNOTATE_TARGET_PATTERN = /^[A-Za-z0-9%][A-Za-z0-9._:%-]{0,119}$/
export const ANNOTATE_HOSTS = ["claude", "codex", "pi", "omp", "copilot", "droid", "hermes", "opencode"] as const
export type AnnotateHost = (typeof ANNOTATE_HOSTS)[number]
// The vocabulary any annotated document shares lives in @miadi/annotate-core,
// so a page without this Node adapter (a browser, gmtermux) speaks the same
// types. The names this module always exported stay exported, as aliases.
export { AUTHOR_ID_PATTERN, MARK_KINDS, isMarkAuthor } from "@miadi/annotate-core"
export type { MarkAuthor, MarkKind, QuoteSelector } from "@miadi/annotate-core"

/** One block of the reply. `row` is its 0-based first line in the document. */
export type ReplyBlock = AnnotateBlock

/** The pane identity tmux itself reports for a target. `pane_id` holds for one tmux server: a restart gives the ids out again. */
export interface PaneIdentity {
  pane_id: string
  session_name: string
  window_index: string
  pane_index: string
  pane_pid: string
}

export interface SourceIdentity extends PaneIdentity {
  /** The target as it was requested (`%64`, `56`, `session:0.0`). */
  target: string
  agent_pid: string | null
  host: string | null
  cwd: string | null
  fetched_at: string
}

/** A reply fetched from a pane: core's document (`id` is the vessel's reply.md) plus where it came from. */
export interface FetchedReply extends AnnotateDocument {
  target: string
  vessel: string
  doc: string
  blocks: ReplyBlock[]
  source: SourceIdentity
  /** The script's stderr, ANSI stripped — the `ok agent N`, `ok transcript host` lines. */
  log: string[]
}

/** A mark as this adapter takes it: the author is required here; a host resolves it first. */
export interface MarkInput {
  block?: number
  /** Exact words, or core's selector with context that names one occurrence. */
  quote?: string | QuoteSelector
  text: string
  kind?: MarkKind
  author: MarkAuthor
  /** How the author was known, from `resolveAuthor`. Recorded on the mark as `author_basis`. */
  basis?: AuthorBasis
  /** Whose request carried the mark, from `resolveAuthor`. Recorded as `author_by` / `author_by_name`. */
  by?: MarkAuthor | null
}

export interface ReviewExport {
  doc: string
  /** The numbered review exactly as `--export` prints it; empty when count is 0. */
  review: string
  count: number
}

export interface MarkResult extends ReviewExport {
  /** How many new records received the author. 1 on the normal path. */
  stamped: number
  author: MarkAuthor
  basis?: AuthorBasis
  by?: MarkAuthor | null
}

export interface DeliverResult extends DeliverOutcome {
  target: string
  doc: string
  source: SourceIdentity
  /** The exact terminal command that re-delivers this document later, to its source pane. */
  redeliver: string
  review: string
  log: string[]
}

/** `$PLANNOTATOR_TMUX_REVIEW_SCRIPT` → miadi-tide's installed copy → this package's source. */
export function resolveReviewScript(
  env: NodeJS.ProcessEnv = process.env,
  exists: (p: string) => boolean = existsSync,
): string {
  return env[REVIEW_SCRIPT_ENV]?.trim() || (exists(PACKAGED_REVIEW_SCRIPT) ? PACKAGED_REVIEW_SCRIPT : DEFAULT_REVIEW_SCRIPT)
}

/** Mirrors the script: `$PLANNOTATOR_TMUX_REVIEW_DIR` → `$XDG_STATE_HOME/…` → `~/.local/state/…`. */
export function resolveVesselRoot(env: NodeJS.ProcessEnv = process.env, home: string = homedir()): string {
  const fromEnv = env[VESSEL_ROOT_ENV]?.trim()
  if (fromEnv) return fromEnv
  const xdg = env.XDG_STATE_HOME?.trim()
  return join(xdg || join(home, ".local", "state"), "plannotator-tmux-review")
}

/** plannotator-tui's data dir, in the binary's own order (plannotator-tui-schema `data_dir`). */
export const DATA_DIR_ENV = "PLANNOTATOR_DATA_DIR"

/**
 * plannotator-tui's record root: `$PLANNOTATOR_STORE_DIR` (tide's override), else
 * `<data dir>/clients/plannotator-tui/annotations`, where the data dir is found as
 * the binary finds it: `$PLANNOTATOR_DATA_DIR` (a leading `~` is home) → an existing
 * `~/.plannotator` → an absolute `$XDG_DATA_HOME/plannotator` → `~/.plannotator`.
 * A host that shares annotations sets PLANNOTATOR_DATA_DIR, and the marks the
 * binary writes there are the ones read here (jgwill/gaia#87).
 */
export function resolveStoreRoot(
  env: NodeJS.ProcessEnv = process.env,
  home: string = homedir(),
  exists: (p: string) => boolean = existsSync,
): string {
  const fromEnv = env[STORE_ROOT_ENV]?.trim()
  if (fromEnv) return fromEnv
  const dataDir = (): string => {
    const set = env[DATA_DIR_ENV]?.trim()
    if (set) return set === "~" ? home : set.startsWith("~/") ? join(home, set.slice(2)) : set
    const dot = join(home, ".plannotator")
    if (exists(dot)) return dot
    const xdg = env.XDG_DATA_HOME?.trim()
    if (xdg && isAbsolute(xdg)) return join(xdg, "plannotator")
    return dot
  }
  return join(dataDir(), "clients", "plannotator-tui", "annotations")
}

function resolveTmuxBin(env: NodeJS.ProcessEnv = process.env): string {
  return env.TIDE_TMUX_BIN?.trim() || "tmux"
}

let cachedPlannotator: Promise<string> | null = null

/**
 * `PLANNOTATOR_TUI_BIN` → `which plannotator-tui` → `~/.cargo/bin/plannotator-tui`.
 * The last resort is real: the Next server on gaia is launched with a PATH that
 * has pnpm and /usr/bin on it and not cargo's install dir (read from
 * /proc/<pid>/environ, 2026-09-12), while the binary lives there for the same user.
 */
export function resolvePlannotatorBin(env: NodeJS.ProcessEnv = process.env, home: string = homedir()): Promise<string> {
  if (cachedPlannotator) return cachedPlannotator
  cachedPlannotator = (async () => {
    const fromEnv = env[PLANNOTATOR_BIN_ENV]?.trim()
    if (fromEnv) return fromEnv
    try {
      const { stdout } = await pExecFile("which", ["plannotator-tui"], { timeout: 3000 })
      const found = stdout.trim().split("\n")[0]?.trim()
      if (found) return found
    } catch {
      // not on PATH — fall through
    }
    return join(home, ".cargo", "bin", "plannotator-tui")
  })()
  return cachedPlannotator
}

export function resetPlannotatorBinCache(): void {
  cachedPlannotator = null
}

export function stripAnsi(s: string): string {
  return s.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "")
}

function logLines(stderr: string): string[] {
  return stripAnsi(stderr)
    .split("\n")
    .map(l => l.trimEnd())
    .filter(l => l.trim().length > 0)
}

/**
 * Turn `plannotator-tui --blocks` output plus the document into blocks that
 * carry their FULL text.
 *
 * The tool's `row` is NOT a document line. It is a position on the tool's own
 * rendered view: runs of blank lines collapse, and on 2026-09-13 a reply of
 * three one-line paragraphs (document lines 0, 2, 4) came back as rows 0, 4, 8.
 * Slicing the document by row put two paragraphs in block 0 and left block 2
 * past the end of the file, empty. What the tool does keep exact is the ORDER
 * of blocks and the first line of each block's source in its preview column
 * (truncated). So each block starts at the first line, at or after the
 * previous block, whose text begins with its preview, and runs to the next
 * block's start. A fenced code block is skipped whole before the next search,
 * so a matching line inside the code cannot be taken for the next block. A
 * preview that matches nothing falls back to the next non-blank line.
 *
 * `row` on the result is the matched document line (0-based). Marks never use
 * it; they address blocks by `index`.
 */
export function parseBlocks(blocksOutput: string, docText: string): ReplyBlock[] {
  const lines = docText.split("\n")
  const heads: Array<{ index: number; kind: string; toolRow: number; preview: string }> = []
  for (const line of blocksOutput.split("\n")) {
    const m = /^\s*(\d+)\s+(\S+)\s+row\s+(\d+)(?: {2}(.*))?$/.exec(line)
    if (m) heads.push({ index: Number(m[1]), kind: m[2], toolRow: Number(m[3]), preview: m[4] ?? "" })
  }
  heads.sort((a, b) => a.index - b.index)

  const norm = (t: string) => t.replace(/\s+/g, " ").trim()
  const starts: number[] = []
  let cursor = 0
  for (const h of heads) {
    const want = norm(h.preview)
    let at = -1
    if (want) {
      for (let i = cursor; i < lines.length; i++) {
        if (norm(lines[i]).startsWith(want)) { at = i; break }
      }
    }
    if (at === -1) {
      at = cursor
      while (at < lines.length - 1 && lines[at].trim() === "") at++
    }
    starts.push(at)
    cursor = Math.min(at + 1, lines.length)
    const fence = /^\s*(```|~~~)/.exec(lines[at] ?? "")
    if (h.kind === "CodeBlock" && fence) {
      for (let j = at + 1; j < lines.length; j++) {
        if (lines[j].trimStart().startsWith(fence[1])) { cursor = j + 1; break }
      }
    }
  }

  return heads.map((h, i) => {
    const start = starts[i]
    const end = i + 1 < heads.length ? Math.max(starts[i + 1], start) : lines.length
    return { index: h.index, kind: h.kind, row: start, text: lines.slice(start, end).join("\n").replace(/\s+$/, "") }
  })
}

/** `--export` prints `No annotations.` for zero, else one `## Annotation N` per mark. */
export function countAnnotations(review: string): number {
  return (review.match(/^## Annotation\b/gm) ?? []).length
}

export function buildFetchArgv(script: string, target: string, opts: { pick?: number; host?: AnnotateHost } = {}): string[] {
  const argv = [script, target, "--no-tui", "--pick", String(opts.pick ?? 1)]
  if (opts.host) argv.push("--host", opts.host)
  return argv
}

export function buildDeliverArgv(script: string, target: string, doc: string, submit: boolean): string[] {
  const argv = [script, target, "--from-file", doc, "--no-tui"]
  if (submit) argv.push("--submit")
  return argv
}

/**
 * A quote mark carries a kind; a block mark is always a comment — plannotator-tui
 * 0.6.0's `--annotate-block` takes no kind and ignores a fourth argument
 * (measured 2026-09-12). Callers wanting looks_good/delete pass a quote.
 */
export function buildMarkArgv(
  bin: string,
  doc: string,
  input: Pick<MarkInput, "block" | "quote" | "text" | "kind">,
  occurrence = 1,
): string[] {
  const kind = input.kind ?? "comment"
  if (input.quote !== undefined) {
    const argv = [bin, "--annotate", doc, quoteExact(input.quote), input.text, kind]
    // plannotator-tui marks the first occurrence unless told otherwise.
    if (occurrence > 1) argv.push("--occurrence", String(occurrence))
    return argv
  }
  if (input.block !== undefined) return [bin, "--annotate-block", doc, String(input.block), input.text]
  throw new TideError("a mark needs a block index or a quote")
}

function quoteExact(quote: string | QuoteSelector): string {
  return typeof quote === "string" ? quote : quote.exact
}

/**
 * For a plannotator-tui without `--occurrence`, which anchors a quote on its
 * FIRST occurrence (`source.find(quote)`). A quote whose context names a later occurrence would
 * be marked on the wrong sentence, so it is refused with a way forward. A
 * phrase that appears once, or whose context names the first occurrence,
 * passes. Ref: jgwill/Miadi#683 (D3).
 */
export function assertQuoteAnchors(text: string, quote: string | QuoteSelector): void {
  const selector: QuoteSelector = typeof quote === "string" ? { exact: quote } : quote
  const r = resolveQuote(text, selector)
  if ("missing" in r) throw new TideError("those words are not in the reply: select them again inside one block")
  if ("ambiguous" in r) throw new TideError(`these words appear ${r.ambiguous} times in the reply; select a longer phrase`)
  if (r.start !== text.indexOf(selector.exact)) {
    throw new TideError(
      `these words appear ${r.occurrences} times in the reply and only the first can be marked for now; select a longer phrase`,
    )
  }
}

/**
 * Which occurrence of its exact words a quote names, counted as plannotator-tui
 * counts them (1-based, non-overlapping, `str::match_indices`), for
 * `--annotate … --occurrence N`. Missing words and a phrase whose context
 * cannot pick one occurrence are refused with a way forward.
 */
export function quoteOccurrence(text: string, quote: string | QuoteSelector): number {
  const selector: QuoteSelector = typeof quote === "string" ? { exact: quote } : quote
  const r = resolveQuote(text, selector)
  if ("missing" in r) throw new TideError("those words are not in the reply: select them again inside one block")
  if ("ambiguous" in r) throw new TideError(`these words appear ${r.ambiguous} times in the reply; select a longer phrase`)
  let n = 0
  for (let at = text.indexOf(selector.exact); at !== -1; at = text.indexOf(selector.exact, at + selector.exact.length)) {
    n++
    if (at === r.start) return n
    if (at > r.start) break
  }
  // The words overlap themselves ("haha" in "hahaha") and the match sits between two counted ones.
  throw new TideError("these words overlap another occurrence of themselves; select a longer phrase")
}

/**
 * Whether the installed plannotator-tui takes `--occurrence` (added in
 * miadisabelle/mia-plannotator-tui#1). Its usage text says so. An older binary
 * would ignore the flag and mark the first occurrence, so marks on a later one
 * are refused there instead (`assertQuoteAnchors`).
 */
const occurrenceSupport = new Map<string, Promise<boolean>>()
export function plannotatorTakesOccurrence(bin: string): Promise<boolean> {
  let known = occurrenceSupport.get(bin)
  if (!known) {
    known = run([bin, "--usage-probe"], { timeoutMs: 10_000 })
      .then(r => `${r.stdout}\n${r.stderr}`.includes("--occurrence"))
      .catch(() => false)
    occurrenceSupport.set(bin, known)
  }
  return known
}

/** Pure containment check; `assertVesselDoc` adds symlink resolution. */
export function isInsideRoot(doc: string, root: string): boolean {
  const rel = relative(resolve(root), resolve(doc))
  return rel.length > 0 && !rel.startsWith("..") && !isAbsolute(rel)
}

/**
 * The only documents this module will mark or paste are Markdown files inside
 * the review vessel root. `doc` arrives from an HTTP body and ends up in an argv
 * that pastes the file's marks into a live pane; without this line any readable
 * file on the host could be annotated and typed into a terminal.
 */
export async function assertVesselDoc(doc: unknown, root: string = resolveVesselRoot()): Promise<string> {
  if (typeof doc !== "string" || !doc.endsWith(".md") || !isAbsolute(doc)) {
    throw new TideError("doc must be an absolute .md path inside the review vessel root")
  }
  let real: string
  try {
    real = await realpath(doc)
  } catch {
    throw new TideError(`doc not found: ${doc}`)
  }
  let realRoot: string
  try {
    realRoot = await realpath(/*turbopackIgnore: true*/ root)
  } catch {
    throw new TideError(`review vessel root not found: ${root}`)
  }
  if (!isInsideRoot(real, realRoot)) throw new TideError("doc must live inside the review vessel root")
  return real
}

// ------------------------------------------------------------ pane identity --

/** The `tmux display-message -p` format that yields one PaneIdentity per line. */
export const TMUX_IDENTITY_FORMAT = "#{pane_id}\t#{session_name}\t#{window_index}\t#{pane_index}\t#{pane_pid}"

export function parsePaneIdentity(line: string): PaneIdentity | null {
  const parts = line.trim().split("\t")
  if (parts.length !== 5 || !/^%\d+$/.test(parts[0])) return null
  const [pane_id, session_name, window_index, pane_index, pane_pid] = parts
  return { pane_id, session_name, window_index, pane_index, pane_pid }
}

/** The script names the agent it resolved; keep that beside the pane identity when present. */
export function parseAgentFromLog(log: string[]): { agent_pid: string | null; host: string | null; cwd: string | null } {
  let agent_pid: string | null = null
  let host: string | null = null
  let cwd: string | null = null
  for (const line of log) {
    const a = /\bok agent (\d+) \(([^)]+)\)/.exec(line)
    if (a) agent_pid = a[1]
    const h = /\btranscript host (\S+), cwd (.+)$/.exec(line)
    if (h) {
      host = h[1]
      cwd = h[2].trim()
    }
  }
  return { agent_pid, host, cwd }
}

/**
 * One tmux pane, unbroken: the same id and the same first process. It holds through a renamed
 * session or a moved pane, and whatever the agent answered since. An id alone proves nothing:
 * tmux gives the ids out again after a restart, and %115 went from one agent to another
 * (jgwill/Miadi#938).
 */
export function samePaneLife(a: Pick<PaneIdentity, "pane_id" | "pane_pid">, b: Pick<PaneIdentity, "pane_id" | "pane_pid">): boolean {
  return a.pane_id === b.pane_id && Boolean(a.pane_pid) && a.pane_pid === b.pane_pid
}

type PanePlace = Pick<PaneIdentity, "session_name" | "window_index" | "pane_index">

/**
 * The same session, window and pane index: where a tmux restore puts a pane back, under a new id
 * and a new process. It says where, not who: only the reply the agent there holds can say that.
 */
export function samePanePlace(a: PanePlace, b: PanePlace): boolean {
  return Boolean(a.session_name) && a.session_name === b.session_name && a.window_index === b.window_index && a.pane_index === b.pane_index
}

export function describePane(p: PaneIdentity): string {
  return `${p.pane_id} (${p.session_name}:${p.window_index}.${p.pane_index})`
}

/** Ask tmux who `target` is right now; null when there is no such pane. */
export async function resolvePaneIdentity(target: string): Promise<PaneIdentity | null> {
  const r = await run([resolveTmuxBin(), "display-message", "-p", "-t", target, TMUX_IDENTITY_FORMAT], { timeoutMs: 5_000 })
  if (r.code !== 0) return null
  return parsePaneIdentity(r.stdout)
}

export async function readSourceIdentity(doc: string): Promise<SourceIdentity | null> {
  try {
    const raw = await readFile(join(dirname(doc), SOURCE_FILE), "utf8")
    const s = JSON.parse(raw) as Partial<SourceIdentity>
    if (typeof s.pane_id !== "string" || !/^%\d+$/.test(s.pane_id)) return null
    return s as SourceIdentity
  } catch {
    return null
  }
}

// ------------------------------------------------------------ author stamping --

/**
 * Locate the plannotator record for `doc`: `<store>/<slug>/<doc-slug>/annotations.json`
 * whose `path` is the document. The slug rule is the tool's own and not stable
 * across versions, so the record is found by its content, not by rebuilding
 * the slug.
 */
export async function findStoreFile(doc: string, root: string = resolveStoreRoot()): Promise<string | null> {
  let candidates: string[] = []
  try {
    const level1 = await readdir(/*turbopackIgnore: true*/ root, { withFileTypes: true })
    for (const a of level1) {
      if (!a.isDirectory()) continue
      const level2 = await readdir(join(root, a.name), { withFileTypes: true })
      for (const b of level2) {
        if (b.isDirectory()) candidates.push(join(root, a.name, b.name, "annotations.json"))
      }
    }
  } catch {
    return null
  }
  let realDoc = doc
  try {
    realDoc = await realpath(doc)
  } catch {
    // compare on the given path only
  }
  for (const file of candidates) {
    try {
      const rec = JSON.parse(await readFile(file, "utf8")) as { path?: unknown }
      if (rec.path === doc || rec.path === realDoc) return file
    } catch {
      // not a record — skip
    }
  }
  return null
}

interface StoreAnnotation {
  id?: unknown
  author?: unknown
  author_name?: unknown
  author_basis?: unknown
  author_by?: unknown
  author_by_name?: unknown
  [k: string]: unknown
}

/** How an author was known and whose request carried the mark; plannotator-tui keeps unknown fields on rewrite. */
export interface MarkAttribution {
  basis?: AuthorBasis
  by?: MarkAuthor | null
}
interface StoreRecord {
  path?: unknown
  annotations?: StoreAnnotation[]
  [k: string]: unknown
}

export function recordIds(rec: StoreRecord): Set<string> {
  return new Set((rec.annotations ?? []).map(a => (typeof a.id === "string" ? a.id : "")).filter(Boolean))
}

/**
 * Write the author onto exactly the records in `ids` that have none. Returns how
 * many were stamped. A record that already carries an author is left alone —
 * the rule is no assignment after the fact, in either direction. With an
 * attribution, the record also says how the author was known (`author_basis`)
 * and whose request carried it (`author_by`, `author_by_name`).
 */
export function stampAuthor(rec: StoreRecord, ids: Set<string>, author: MarkAuthor, attribution: MarkAttribution = {}): number {
  let n = 0
  for (const a of rec.annotations ?? []) {
    if (typeof a.id !== "string" || !ids.has(a.id)) continue
    if (a.author !== null && a.author !== undefined) continue
    a.author = author.id
    a.author_name = author.name
    if (attribution.basis) {
      a.author_basis = attribution.basis
      a.author_by = attribution.by ? attribution.by.id : null
      a.author_by_name = attribution.by ? attribution.by.name : null
    }
    n++
  }
  return n
}

// --------------------------------------------------------------- processes --

interface RunResult {
  code: number
  stdout: string
  stderr: string
}

async function run(argv: string[], opts: { env?: NodeJS.ProcessEnv; timeoutMs?: number } = {}): Promise<RunResult> {
  const [file, ...args] = argv
  const timeout = opts.timeoutMs ?? 60_000
  try {
    const { stdout, stderr } = await pExecFile(file, args, { env: opts.env, timeout, maxBuffer: 8 * 1024 * 1024 })
    return { code: 0, stdout: String(stdout), stderr: String(stderr) }
  } catch (err) {
    const e = err as { code?: number | string | null; stdout?: string | Buffer; stderr?: string | Buffer; killed?: boolean; message?: string }
    const command = argv.join(" ")
    if (e.code === "ENOENT") throw new TideError(`not found: ${file}`, err, { kind: "binary_missing", command })
    if (e.code === "EACCES") throw new TideError(`not executable: ${file}`, err, { kind: "binary_not_executable", command })
    if (e.killed) throw new TideError(`timed out after ${timeout / 1000}s: ${file}`, err, { kind: "timeout", command, timeoutMs: timeout })
    if (typeof e.code === "number") return { code: e.code, stdout: String(e.stdout ?? ""), stderr: String(e.stderr ?? "") }
    throw new TideError(e.message ?? `failed: ${file}`, err, { kind: "spawn", command })
  }
}

function exitError(what: string, r: RunResult): TideError {
  const tail = logLines(r.stderr).slice(-3).join(" | ")
  return new TideError(tail || `${what} exited ${r.code}`, undefined, { kind: "exit", exitCode: r.code, stderr: r.stderr })
}

/** The script finds `plannotator-tui` by name (`command -v`); put its directory on the child's PATH. */
async function childEnv(): Promise<NodeJS.ProcessEnv> {
  const dir = dirname(await resolvePlannotatorBin())
  const path = process.env.PATH ?? ""
  return { ...process.env, PATH: path.split(":").includes(dir) ? path : `${dir}:${path}` }
}

function assertTarget(target: string): void {
  if (typeof target !== "string" || !ANNOTATE_TARGET_PATTERN.test(target)) {
    throw new TideError("target must be a tmux pane id (%56), a pane index, or session:window.pane")
  }
}

// -------------------------------------------------------------------- verbs --

/**
 * Earlier vessels of a pane holding exactly this reply, newest fetch first (the search
 * findMarkedVessel describes). The pane is the one unbroken pane, or the same place after a
 * restart: the reply is compared here, so a place holding this very reply is that pane.
 */
async function sameReplyVessels(
  here: PaneIdentity,
  text: string,
  opts: { root?: string; exclude?: string } = {},
): Promise<{ vessel: string; doc: string; source: SourceIdentity }[]> {
  const root = opts.root ?? resolveVesselRoot()
  const webDir = join(root, WEB_VESSEL_SUBDIR)
  const dirs = async (dir: string) =>
    (await readdir(dir, { withFileTypes: true }).catch(() => [])).filter(d => d.isDirectory()).map(d => d.name)
  // Run directories are stamped, so within one layout name order is time order.
  const newest = (names: string[]) => names.sort().reverse().slice(0, 200)
  const vessels: string[] = []
  for (const run of newest(await dirs(webDir))) {
    const runDir = join(webDir, run)
    if (runDir === opts.exclude) continue
    for (const child of await dirs(runDir)) vessels.push(join(runDir, child))
  }
  for (const run of newest((await dirs(root)).filter(name => name !== WEB_VESSEL_SUBDIR))) vessels.push(join(/*turbopackIgnore: true*/ root, run))
  const matches: { vessel: string; doc: string; source: SourceIdentity }[] = []
  for (const vessel of vessels) {
    const doc = join(vessel, "reply.md")
    try {
      const source = JSON.parse(await readFile(join(vessel, SOURCE_FILE), "utf8")) as SourceIdentity
      if (!samePaneLife(source, here) && !samePanePlace(source, here)) continue
      if ((await readFile(doc, "utf8")) !== text) continue
      matches.push({ vessel, doc, source })
    } catch {
      // not a complete vessel (a terminal run from before source.json) — skip
    }
  }
  // Stable: vessels without fetched_at keep their name order.
  matches.sort((a, b) => String(b.source.fetched_at ?? "").localeCompare(String(a.source.fetched_at ?? "")))
  return matches
}

/**
 * The newest earlier vessel that holds this very reply from this very pane and
 * has marks on it. Fetching reopens it instead of keeping a fresh copy, so
 * marks another person made on the reply are there when it is fetched again
 * (Episode 339: William opens an agent in the cockpit and finds Mia's marks).
 * Two layouts are searched: web runs at `<root>/web/<run>/<vessel>/` and
 * terminal `tan` runs at `<root>/<stamp>-<target>/`, which the review script
 * gives a `source.json` since jgwill/gaia#87. Their stamps are not comparable
 * (UTC vs local time), so matches are ordered by `fetched_at`.
 * Null when the reply changed since, or nobody marked it.
 */
export async function findMarkedVessel(
  here: PaneIdentity,
  text: string,
  opts: { root?: string; storeRoot?: string; exclude?: string } = {},
): Promise<{ vessel: string; doc: string; source: SourceIdentity } | null> {
  for (const m of await sameReplyVessels(here, text, opts)) if ((await listMarks(m.doc, opts.storeRoot)).length > 0) return m
  return null
}

/**
 * The vessel a fetch of this reply reopens: the newest one already marked,
 * else the newest one holding the same reply. So the cockpit and every
 * terminal that fetch the same reply share one document from the first fetch:
 * their marks meet on it, and so does who is writing there (jgwill/Miadi#643).
 * Null when nobody fetched this reply from this pane before.
 */
export async function findReplyVessel(
  here: PaneIdentity,
  text: string,
  opts: { root?: string; storeRoot?: string; exclude?: string } = {},
): Promise<{ vessel: string; doc: string; source: SourceIdentity; marked: boolean } | null> {
  const matches = await sameReplyVessels(here, text, opts)
  for (const m of matches) if ((await listMarks(m.doc, opts.storeRoot)).length > 0) return { ...m, marked: true }
  return matches[0] ? { ...matches[0], marked: false } : null
}

/**
 * Resolve the agent under `target`, read its last reply, and keep it in a fresh
 * vessel together with the pane's identity. When an earlier vessel already holds
 * the same reply with marks on it, that vessel is returned (`reopened`) and the
 * fresh copy is removed. Delivers nothing. The vessel root is
 * set per call so the one directory the script creates is found by listing, not
 * by parsing its stderr.
 */
export async function fetchReply(target: string, opts: { pick?: number; host?: AnnotateHost } = {}): Promise<FetchedReply> {
  assertTarget(target)
  const here = await resolvePaneIdentity(target)
  if (!here) throw new TideError(`no such tmux pane: ${target}`)
  const { webRoot, vessel, doc, log } = await readReplyIntoVessel(target, opts)
  const source: SourceIdentity = { target, ...here, ...parseAgentFromLog(log), fetched_at: new Date().toISOString() }
  await writeFile(join(vessel, SOURCE_FILE), JSON.stringify(source, null, 2) + "\n", "utf8")
  const text = await readFile(doc, "utf8")
  // The same reply fetched before keeps its document: everyone's marks and presence meet on one copy.
  const earlier = await findReplyVessel(here, text, { exclude: webRoot })
  if (earlier) {
    await rm(webRoot, { recursive: true, force: true })
    const blocks = await listBlocks(earlier.doc, text)
    // A restart moved the pane: the vessel now names it, so a delivery needs no further proof.
    const bound = samePaneLife(earlier.source, here) ? earlier.source : await rebindVessel(earlier.vessel, earlier.source, here, target)
    return { id: earlier.doc, target, vessel: earlier.vessel, doc: earlier.doc, text, blocks, source: bound, log, ...(earlier.marked ? { reopened: true } : {}) }
  }
  const blocks = await listBlocks(doc, text)
  return { id: doc, target, vessel, doc, text, blocks, source, log }
}

/** Run the script's fetch leg in a fresh directory of its own. A failed fetch leaves nothing behind. */
async function readReplyIntoVessel(
  target: string,
  opts: { pick?: number; host?: AnnotateHost } = {},
): Promise<{ webRoot: string; vessel: string; doc: string; log: string[] }> {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\..+$/, "").replace("T", "-")
  const webRoot = join(resolveVesselRoot(), WEB_VESSEL_SUBDIR, `${stamp}-${randomBytes(3).toString("hex")}`)
  await mkdir(webRoot, { recursive: true })
  try {
    const env = { ...(await childEnv()), [VESSEL_ROOT_ENV]: webRoot }
    const r = await run(buildFetchArgv(resolveReviewScript(), target, opts), { env, timeoutMs: 90_000 })
    if (r.code !== 0) throw exitError("review script", r)
    const children = (await readdir(webRoot, { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name)
    if (children.length !== 1) throw new TideError(`expected one run vessel under ${webRoot}, found ${children.length}`)
    const vessel = join(webRoot, children[0])
    return { webRoot, vessel, doc: join(vessel, "reply.md"), log: logLines(r.stderr) }
  } catch (err) {
    await rm(webRoot, { recursive: true, force: true })
    throw err
  }
}

/** How far back a pane's replies are read to prove a restart: the agent may have answered again since. */
export const RESTART_PROOF_REPLIES = 5

/** Does the agent now in `target` hold this reply among its latest? No agent there answers false. */
async function paneHoldsReply(target: string, text: string): Promise<boolean> {
  for (let pick = 1; pick <= RESTART_PROOF_REPLIES; pick++) {
    let fetched: { webRoot: string; doc: string }
    try {
      fetched = await readReplyIntoVessel(target, { pick })
    } catch {
      return false
    }
    const held = await readFile(fetched.doc, "utf8")
    await rm(fetched.webRoot, { recursive: true, force: true })
    if (held === text) return true
  }
  return false
}

/** The vessel names the pane as it is now. When it was fetched stays as it was. */
async function rebindVessel(vessel: string, source: SourceIdentity, here: PaneIdentity, target: string): Promise<SourceIdentity> {
  const bound: SourceIdentity = { ...source, ...here, target }
  await writeFile(join(vessel, SOURCE_FILE), JSON.stringify(bound, null, 2) + "\n", "utf8")
  return bound
}

export async function listBlocks(doc: string, text?: string): Promise<ReplyBlock[]> {
  const bin = await resolvePlannotatorBin()
  const r = await run([bin, "--blocks", doc], { timeoutMs: 20_000 })
  if (r.code !== 0) throw exitError("plannotator-tui --blocks", r)
  return parseBlocks(r.stdout, text ?? (await readFile(doc, "utf8")))
}

export async function exportReview(doc: string): Promise<ReviewExport> {
  const bin = await resolvePlannotatorBin()
  const r = await run([bin, "--export", doc], { timeoutMs: 20_000 })
  if (r.code !== 0) throw exitError("plannotator-tui --export", r)
  const count = countAnnotations(r.stdout)
  return { doc, review: count > 0 ? r.stdout : "", count }
}

/** One mark as the store holds it. A mark made before attribution, or in a TUI nobody named a person to, answers null for its author. */
export type MarkRecord = StoredMark

/** The block index plannotator-tui stored with a mark (`anchor.plannotator_tui.block`), or null. */
function blockIndexOf(anchor: unknown): number | null {
  const block = (anchor as { plannotator_tui?: { block?: unknown } } | undefined)?.plannotator_tui?.block
  return typeof block === "number" && Number.isSafeInteger(block) && block >= 0 ? block : null
}

/** The marks on a document with their authors, oldest first, so a reader can see whose each one is. */
export async function listMarks(doc: string, storeRoot?: string): Promise<MarkRecord[]> {
  const file = await findStoreFile(doc, storeRoot)
  if (!file) return []
  const rec = JSON.parse(await readFile(/*turbopackIgnore: true*/ file, "utf8")) as StoreRecord
  const text = (v: unknown) => (typeof v === "string" ? v : "")
  return (rec.annotations ?? [])
    .map(a => ({
      id: text(a.id),
      author: typeof a.author === "string" && a.author ? a.author : null,
      author_name: typeof a.author_name === "string" && a.author_name ? a.author_name : null,
      author_basis: (AUTHOR_BASES as readonly unknown[]).includes(a.author_basis) ? (a.author_basis as AuthorBasis) : null,
      author_by: typeof a.author_by === "string" && a.author_by ? a.author_by : null,
      author_by_name: typeof a.author_by_name === "string" && a.author_by_name ? a.author_by_name : null,
      text: text(a.body),
      quote: text((a.anchor as { originalText?: unknown } | undefined)?.originalText),
      // plannotator-tui records the block it anchored on; the words alone repeat across blocks.
      block: blockIndexOf(a.anchor),
      created_at: typeof a.created_at === "string" ? a.created_at : null,
    }))
    .filter(m => m.id)
}

/**
 * Add one mark, attributed. plannotator-tui has no author flag, so the record
 * is stamped after the fact: the ids present before the call are read, the
 * mark is made, and the ids that appeared receive `author` / `author_name`.
 * Two clients marking the same document in the same instant could cross-stamp;
 * the store is one file per document and this module holds no lock on it.
 */
export async function mark(doc: string, input: MarkInput): Promise<MarkResult> {
  if (typeof input.text !== "string" || input.text.trim().length === 0) throw new TideError("mark text required")
  if (!isMarkAuthor(input.author)) throw new TideError("mark author required: { id, name } — a stable principal id and a readable name")
  const kind = input.kind ?? "comment"
  if (!MARK_KINDS.includes(kind)) throw new TideError(`kind must be one of ${MARK_KINDS.join(", ")}`)
  if (input.quote === undefined && kind !== "comment") {
    throw new TideError("looks_good and delete marks need a quote — a block mark is always a comment")
  }
  const bin = await resolvePlannotatorBin()
  let occurrence = 1
  if (input.quote !== undefined) {
    const text = await readFile(doc, "utf8")
    if (await plannotatorTakesOccurrence(bin)) occurrence = quoteOccurrence(text, input.quote)
    else assertQuoteAnchors(text, input.quote)
  }
  const storeRoot = resolveStoreRoot()
  const before = await findStoreFile(doc, storeRoot)
  const idsBefore = before ? recordIds(JSON.parse(await readFile(/*turbopackIgnore: true*/ before, "utf8")) as StoreRecord) : new Set<string>()

  const r = await run(buildMarkArgv(bin, doc, { ...input, kind }, occurrence), { timeoutMs: 20_000 })
  if (r.code !== 0) throw exitError("plannotator-tui --annotate", r)

  const store = before ?? (await findStoreFile(doc, storeRoot))
  if (!store) throw new TideError("the mark was written but its record was not found in the plannotator store; author not stamped")
  const rec = JSON.parse(await readFile(/*turbopackIgnore: true*/ store, "utf8")) as StoreRecord
  const fresh = new Set([...recordIds(rec)].filter(id => !idsBefore.has(id)))
  const attribution: MarkAttribution = input.basis ? { basis: input.basis, by: input.by ?? null } : {}
  const stamped = stampAuthor(rec, fresh, input.author, attribution)
  if (stamped > 0) await writeFile(store, JSON.stringify(rec, null, 2) + "\n", "utf8")
  const exported = await exportReview(doc)
  return { ...exported, stamped, author: input.author, ...attribution }
}

/**
 * Paste the document's marks into `target` through the script's `--from-file`
 * leg: it exports, runs the pane guard, pastes bracketed, and presses Enter only
 * on `submit`. Before any of that, the target must BE the pane the document was
 * fetched from: the vessel's `source.json` names it and tmux is asked who `target`
 * is now. The same id and process is that pane. After a tmux restart, the same
 * session, window and pane index is that pane when the agent there still holds this
 * reply, and the vessel is rebound to it. A document without a source identity was
 * not fetched through this module and is not delivered by it. A guard refusal is
 * a RESULT (`held`), not an error — the marks are safe in the vessel and
 * `redeliver` is the command that sends them later.
 */
export async function deliver(target: string, doc: string, opts: { submit?: boolean } = {}): Promise<DeliverResult> {
  assertTarget(target)
  const submit = opts.submit === true
  const script = resolveReviewScript()
  const source = await readSourceIdentity(doc)
  if (!source) {
    throw new TideError(
      `refusing: ${basename(dirname(doc))}/reply.md carries no source identity — it was not fetched through this surface. ` +
        `Deliver it from the terminal: ${script} <its pane> --from-file ${doc} --no-tui`,
    )
  }
  const here = await resolvePaneIdentity(target)
  if (!here) throw new TideError(`refusing: target ${target} is gone`)
  let bound = source
  if (!samePaneLife(source, here)) {
    if (!samePanePlace(source, here)) {
      throw new TideError(`refusing: this reply was fetched from ${describePane(source)}; ${target} is ${describePane(here)}`)
    }
    if (!(await paneHoldsReply(here.pane_id, await readFile(doc, "utf8")))) {
      throw new TideError(
        `refusing: ${describePane(here)} is where this reply was fetched, and the agent there does not hold it among its last ${RESTART_PROOF_REPLIES} replies. ` +
          `If it is the same agent, deliver from the terminal: ${script} ${here.pane_id} --from-file ${doc} --no-tui`,
      )
    }
    bound = await rebindVessel(dirname(doc), source, here, target)
  }
  const argv = buildDeliverArgv(script, here.pane_id, doc, submit)
  const exported = await exportReview(doc)
  const base = { target, doc, source: bound, count: exported.count, submitted: false, review: exported.review, redeliver: argv.join(" ") }
  if (exported.count === 0) {
    return { ...base, delivered: false, held: null, log: ["no annotations on that document — nothing to deliver"] }
  }
  const r = await run(argv, { env: await childEnv(), timeoutMs: 60_000 })
  const log = logLines(r.stderr)
  if (r.code === 0) return { ...base, delivered: true, submitted: submit, held: null, log }
  const heldLine = log.find(l => /pane-write-guard: .* is /.test(l))
  if (r.code === 1 && heldLine) {
    const held = heldLine.replace(/^.*pane-write-guard:\s*\S+\s+is\s+/, "").replace(/\.\s*Not writing\.?\s*$/, "")
    return { ...base, delivered: false, held, log }
  }
  throw exitError("review script", r)
}
