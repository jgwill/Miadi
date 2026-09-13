// Annotate an agent's last reply from a non-terminal client, and deliver the
// review into its tmux pane — the web leg of the plannotator review loop.
//
// This module owns NO resolution and NO delivery logic of its own. Both belong
// to /opt/gaia/linux_migration/11-plannotator-tmux-review.sh (jgwill/gaia#80),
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
// Ref: jgwill/gaia#80 · foundations/annotation-as-coordination/

import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { mkdir, readdir, readFile, realpath } from "node:fs/promises"
import { dirname, isAbsolute, join, relative, resolve } from "node:path"
import { homedir } from "node:os"
import { randomBytes } from "node:crypto"
import { TideError } from "./errors"

const pExecFile = promisify(execFile)

export const DEFAULT_REVIEW_SCRIPT = "/opt/gaia/linux_migration/11-plannotator-tmux-review.sh"
export const REVIEW_SCRIPT_ENV = "PLANNOTATOR_TMUX_REVIEW_SCRIPT"
/** The script's own override for where run vessels live. Same name, same meaning. */
export const VESSEL_ROOT_ENV = "PLANNOTATOR_TMUX_REVIEW_DIR"
export const PLANNOTATOR_BIN_ENV = "PLANNOTATOR_TUI_BIN"
/** Web-made runs sit under `<root>/web/<stamp>/` so `cdtan` still lists terminal runs first. */
export const WEB_VESSEL_SUBDIR = "web"

/**
 * Anything tmux accepts as a target, minus anything that could read as an
 * option (no leading `-`) or reach a shell (there is no shell, but the script
 * hands it to `tmux -t`). `%56`, `56`, `trading-gold`, `sess:1.0` all pass.
 */
export const ANNOTATE_TARGET_PATTERN = /^[A-Za-z0-9%][A-Za-z0-9._:%-]{0,119}$/
export const ANNOTATE_HOSTS = ["claude", "codex", "pi", "omp", "copilot", "droid", "hermes", "opencode"] as const
export type AnnotateHost = (typeof ANNOTATE_HOSTS)[number]
export type MarkKind = "comment" | "looks_good" | "delete"
export const MARK_KINDS: readonly MarkKind[] = ["comment", "looks_good", "delete"]

export interface ReplyBlock {
  index: number
  kind: string
  /** 0-based first line of the block in the document, as `--blocks` reports it. */
  row: number
  text: string
}

export interface FetchedReply {
  target: string
  vessel: string
  doc: string
  text: string
  blocks: ReplyBlock[]
  /** The script's stderr, ANSI stripped — the `ok agent N`, `ok transcript host` lines. */
  log: string[]
}

export interface MarkInput {
  block?: number
  quote?: string
  text: string
  kind?: MarkKind
}

export interface ReviewExport {
  doc: string
  /** The numbered review exactly as `--export` prints it; empty when count is 0. */
  review: string
  count: number
}

export interface DeliverResult {
  target: string
  doc: string
  count: number
  delivered: boolean
  submitted: boolean
  /** The pane guard's verdict when it refused: "COMPOSING", "BUSY mid-turn", "gone". */
  held: string | null
  /** The exact terminal command that re-delivers this document later. */
  redeliver: string
  review: string
  log: string[]
}

export function resolveReviewScript(env: NodeJS.ProcessEnv = process.env): string {
  return env[REVIEW_SCRIPT_ENV]?.trim() || DEFAULT_REVIEW_SCRIPT
}

/** Mirrors the script: `$PLANNOTATOR_TMUX_REVIEW_DIR` → `$XDG_STATE_HOME/…` → `~/.local/state/…`. */
export function resolveVesselRoot(env: NodeJS.ProcessEnv = process.env, home: string = homedir()): string {
  const fromEnv = env[VESSEL_ROOT_ENV]?.trim()
  if (fromEnv) return fromEnv
  const xdg = env.XDG_STATE_HOME?.trim()
  return join(xdg || join(home, ".local", "state"), "plannotator-tmux-review")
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
 * carry their FULL text. The tool truncates its preview column to one line;
 * the rows are exact, so each block is the slice from its row to the next.
 */
export function parseBlocks(blocksOutput: string, docText: string): ReplyBlock[] {
  const lines = docText.split("\n")
  const heads: Array<{ index: number; kind: string; row: number }> = []
  for (const line of blocksOutput.split("\n")) {
    const m = /^\s*(\d+)\s+(\S+)\s+row\s+(\d+)\b/.exec(line)
    if (m) heads.push({ index: Number(m[1]), kind: m[2], row: Number(m[3]) })
  }
  heads.sort((a, b) => a.row - b.row || a.index - b.index)
  return heads.map((h, i) => {
    const end = i + 1 < heads.length ? heads[i + 1].row : lines.length
    return { ...h, text: lines.slice(h.row, end).join("\n").replace(/\s+$/, "") }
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
export function buildMarkArgv(bin: string, doc: string, input: MarkInput): string[] {
  const kind = input.kind ?? "comment"
  if (input.quote !== undefined) return [bin, "--annotate", doc, input.quote, input.text, kind]
  if (input.block !== undefined) return [bin, "--annotate-block", doc, String(input.block), input.text]
  throw new TideError("a mark needs a block index or a quote")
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
    realRoot = await realpath(root)
  } catch {
    throw new TideError(`review vessel root not found: ${root}`)
  }
  if (!isInsideRoot(real, realRoot)) throw new TideError("doc must live inside the review vessel root")
  return real
}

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

/**
 * Resolve the agent under `target`, read its last reply, and keep it in a fresh
 * vessel. Delivers nothing. The vessel root is set per call so the one directory
 * the script creates is found by listing, not by parsing its stderr.
 */
export async function fetchReply(target: string, opts: { pick?: number; host?: AnnotateHost } = {}): Promise<FetchedReply> {
  assertTarget(target)
  const script = resolveReviewScript()
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\..+$/, "").replace("T", "-")
  const webRoot = join(resolveVesselRoot(), WEB_VESSEL_SUBDIR, `${stamp}-${randomBytes(3).toString("hex")}`)
  await mkdir(webRoot, { recursive: true })
  const env = { ...(await childEnv()), [VESSEL_ROOT_ENV]: webRoot }
  const r = await run(buildFetchArgv(script, target, opts), { env, timeoutMs: 90_000 })
  if (r.code !== 0) throw exitError("review script", r)
  const children = (await readdir(webRoot, { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name)
  if (children.length !== 1) throw new TideError(`expected one run vessel under ${webRoot}, found ${children.length}`)
  const vessel = join(webRoot, children[0])
  const doc = join(vessel, "reply.md")
  const text = await readFile(doc, "utf8")
  const blocks = await listBlocks(doc, text)
  return { target, vessel, doc, text, blocks, log: logLines(r.stderr) }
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

/** Add one mark and return the review as it now stands. */
export async function mark(doc: string, input: MarkInput): Promise<ReviewExport> {
  if (typeof input.text !== "string" || input.text.trim().length === 0) throw new TideError("mark text required")
  const kind = input.kind ?? "comment"
  if (!MARK_KINDS.includes(kind)) throw new TideError(`kind must be one of ${MARK_KINDS.join(", ")}`)
  if (input.quote === undefined && kind !== "comment") {
    throw new TideError("looks_good and delete marks need a quote — a block mark is always a comment")
  }
  const bin = await resolvePlannotatorBin()
  const r = await run(buildMarkArgv(bin, doc, { ...input, kind }), { timeoutMs: 20_000 })
  if (r.code !== 0) throw exitError("plannotator-tui --annotate", r)
  return exportReview(doc)
}

/**
 * Paste the document's marks into `target` through the script's `--from-file`
 * leg: it exports, runs the pane guard, pastes bracketed, and presses Enter only
 * on `submit`. A guard refusal is a RESULT here (`held`), not an error — the marks
 * are safe in the vessel and `redeliver` is the command that sends them later.
 */
export async function deliver(target: string, doc: string, opts: { submit?: boolean } = {}): Promise<DeliverResult> {
  assertTarget(target)
  const submit = opts.submit === true
  const script = resolveReviewScript()
  const argv = buildDeliverArgv(script, target, doc, submit)
  const exported = await exportReview(doc)
  const base = { target, doc, count: exported.count, submitted: false, review: exported.review, redeliver: argv.join(" ") }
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
