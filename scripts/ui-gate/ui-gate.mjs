#!/usr/bin/env node
// The UI gate (jgwill/Miadi#868): a session's interface change, judged against the Miadi UI
// signature (skills/miadi-ui-signature/SKILL.md) before the session may end.
//
//   node scripts/ui-gate/ui-gate.mjs --session <id> --shots <dir> --critic <report.md> [--mission "<what was asked>"]
//   node scripts/ui-gate/ui-gate.mjs --files a.tsx,b.tsx --shots <dir> [--no-jev] [--json]
//   node scripts/ui-gate/ui-gate.mjs --rule <run id> <verdict> "<words>"
//
// The files are the session's UI files (the PostToolUse hook records each one edited), read
// against `origin/main`: static checks on the added lines, three literal Jev questions on the
// added JSX (lane-check's decider, jev-1.14.0; uncalibrated, so they are `look` items for the critic
// until policy.json's fail_at is set from rulings), at least two PNG shots newer than the newest
// file, and the critic's report (.claude/agents/miadi-ui-critic.md) written after them with no
// finding rated `breaks`. A pass is stamped for the files' current content; the Stop hook (stop-hook.mjs) lets the
// turn end when the stamp matches. Every run is a line in ~/.miadi/decisions/ui-gate.jsonl.
// Exit 0 pass, 1 fail, 2 usage.

import { execFileSync } from "node:child_process"
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { definedBy, ranIn } from "../lib/ran-in.mjs"
import { addedLines, contentHash, criticFindings, freshShots, gateQuestions, gateState, isUiPath, judgeAnswers, staticFindings } from "./lib.mjs"

export const STATE_DIR = process.env.UI_GATE_DIR || join(homedir(), ".miadi", "ui-gate")
export const LEDGER = process.env.UI_GATE_LEDGER || join(homedir(), ".miadi", "decisions", "ui-gate.jsonl")
const LANE_CHECK = process.env.LANE_CHECK_DIR || "/workspace/repos/jgwill/smcraft/examples/decision-gate/lane-check"
const MODEL = process.env.UI_GATE_MODEL || "jev-1.14.0"
/** `fail_at` stays null until Guillaume's rulings calibrate it (Episode 564, S5). */
const POLICY = (() => { try { return JSON.parse(readFileSync(new URL("./policy.json", import.meta.url), "utf8")) } catch { return { fail_at: null } } })()

export const sessionFile = (id) => join(STATE_DIR, "sessions", `${id}.json`)
export const passFile = (hash) => join(STATE_DIR, "pass", `${hash}.json`)

export function readSession(id) {
  try { return JSON.parse(readFileSync(sessionFile(id), "utf8")) } catch { return { files: [], blocks: 0 } }
}
export function writeSession(id, state) {
  mkdirSync(dirname(sessionFile(id)), { recursive: true })
  writeFileSync(sessionFile(id), JSON.stringify(state, null, 2))
}

/** The files as they stand now: UI paths that exist, with their bytes. */
export function currentFiles(paths) {
  return [...new Set(paths)].filter((p) => isUiPath(p) && existsSync(p)).map((path) => ({ path, text: readFileSync(path, "utf8"), mtimeMs: statSync(path).mtimeMs }))
}

const git = (cwd, ...args) => execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim()

/** The repository a file belongs to, or null. */
export function repoOf(path) {
  try { return git(dirname(path), "rev-parse", "--show-toplevel") } catch { return null }
}

/**
 * What the change added to a file, against `base`: the commit its repository was at when the
 * session first edited a UI file there (recorded by touch-hook.mjs), or `--base`, else the
 * merge-base with origin/main. Against origin/main alone, a session that merged and pushed before
 * stopping had nothing left to judge, and the gate passed hollow (2026-11-03, the run that found it).
 * The whole file when git does not track it.
 */
function addedOf(path, text, bases = {}) {
  const dir = dirname(path)
  try {
    git(dir, "ls-files", "--error-unmatch", path)
  } catch {
    return text.split("\n").map((t, i) => ({ line: i + 1, text: t }))
  }
  const top = repoOf(path)
  let base = (top && bases[top]) || null
  if (!base) {
    base = "HEAD"
    try { base = git(dir, "merge-base", "HEAD", "origin/main") } catch { /* no origin/main here: the working tree against HEAD */ }
  }
  try { return addedLines(execFileSync("git", ["-C", dir, "diff", "-U0", base, "--", path], { encoding: "utf8" })) } catch { return [] }
}

function args(argv) {
  const a = { _: [] }
  for (let i = 0; i < argv.length; i += 1) {
    const w = argv[i]
    if (w === "--no-jev" || w === "--json") a[w.slice(2)] = true
    else if (w.startsWith("--")) { a[w.slice(2)] = argv[i + 1]; i += 1 }
    else a._.push(w)
  }
  return a
}

async function askJev(requests) {
  const { buildRequest, decideJev } = await import(pathToFileURL(join(LANE_CHECK, "lib", "decider.mjs")).href)
  return Promise.all(requests.map(async (r) => {
    const result = await decideJev(buildRequest(r.state, gateQuestions(), MODEL), { report: () => {} })
    return { path: r.state.path, answers: result.answers ?? {}, model: result.model ?? MODEL, run_id: result.billing?.run_id ?? null }
  }))
}

export async function runGate({ session, files: explicit, shots: shotsDir, critic, mission, base, jev = true, now = new Date() }) {
  const state = session ? readSession(session) : { files: [], bases: {} }
  const paths = explicit?.length ? explicit.map((p) => resolve(p)) : state.files
  const files = currentFiles(paths)
  const hash = contentHash(files)
  const bases = { ...(state.bases ?? {}) }
  if (base) for (const f of files) { const top = repoOf(f.path); if (top) bases[top] = base }
  const judged = files.map((f) => ({ ...f, added: addedOf(f.path, f.text, bases) })).filter((f) => f.added.length)
  const findings = judged.flatMap((f) => staticFindings(f.path, f.text, f.added))
  const notes = []

  let jevAnswers = []
  if (jev && judged.some((f) => /\.(tsx|jsx)$/.test(f.path))) {
    try {
      jevAnswers = await askJev(judged.filter((f) => /\.(tsx|jsx)$/.test(f.path)).map((f) => ({ state: gateState({ mission, path: f.path, added: f.added }) })))
      for (const j of jevAnswers) findings.push(...judgeAnswers(j.answers, { failAt: POLICY.fail_at ?? null }).map((x) => ({ ...x, path: j.path, detail: `Jev ${x.code.slice(4)} at ${x.p.toFixed(2)}` })))
    } catch (error) {
      notes.push(`Jev unavailable: ${error.message.split("\n")[0]}`)
    }
  }

  const newest = Math.max(0, ...files.map((f) => f.mtimeMs))
  let fresh = []
  if (shotsDir && existsSync(shotsDir)) {
    fresh = freshShots(readdirSync(shotsDir).map((n) => ({ path: join(shotsDir, n), mtimeMs: statSync(join(shotsDir, n)).mtimeMs })), newest)
  }
  if (judged.length && fresh.length < 2) {
    findings.push({ level: "fail", code: "not_looked_at", detail: `${fresh.length} PNG shot${fresh.length === 1 ? "" : "s"} newer than the last UI edit${shotsDir ? ` in ${shotsDir}` : " (no --shots)"}; walk it at 1280 and 400 wide and save at least two` })
  }

  if (judged.length) {
    const report = critic && existsSync(critic) ? { text: readFileSync(critic, "utf8"), mtimeMs: statSync(critic).mtimeMs } : null
    findings.push(...criticFindings(report, newest))
  }

  const passed = !findings.some((f) => f.level === "fail")
  const record = {
    id: `ui-gate-${now.toISOString().replace(/[-:.TZ]/g, "").slice(0, 14)}-${hash.slice(0, 6)}`,
    at: now.toISOString(),
    session: session ?? null,
    hash,
    files: files.map((f) => f.path),
    judged: judged.map((f) => ({ path: f.path, added: f.added.length })),
    shots: fresh.map((s) => s.path),
    findings,
    jev: jevAnswers,
    notes,
    verdict: passed ? "pass" : "fail",
    ...ranIn(),
    ...definedBy(fileURLToPath(new URL("./lib.mjs", import.meta.url)), { name: "ui-gate", file: "scripts/ui-gate/lib.mjs" }),
    outcomes: { verdict: passed ? "pass" : "fail" },
  }
  mkdirSync(dirname(LEDGER), { recursive: true })
  appendFileSync(LEDGER, `${JSON.stringify(record)}\n`)
  if (passed) {
    mkdirSync(dirname(passFile(hash)), { recursive: true })
    writeFileSync(passFile(hash), JSON.stringify({ id: record.id, at: record.at, session: record.session, files: record.files }, null, 2))
  }
  return record
}

function print(record) {
  console.log(`${record.verdict === "pass" ? "PASS" : "FAIL"} ${record.id} · ${record.judged.length} file(s) with additions · ${record.shots.length} fresh shot(s)`)
  for (const f of record.findings) console.log(`  ${f.level.padEnd(4)} ${f.code}${f.path ? ` ${f.path}${f.line ? `:${f.line}` : ""}` : ""}${f.detail ? `: ${f.detail}` : ""}`)
  for (const n of record.notes) console.log(`  note ${n}`)
  if (record.verdict === "pass") console.log("  stamped: the Stop hook lets the turn end for this content")
}

async function main() {
  const a = args(process.argv.slice(2))
  if (a.rule) {
    const [verdict, ...words] = a._
    if (!verdict) { console.error("usage: --rule <run id> <verdict> \"<words>\""); process.exit(2) }
    appendFileSync(LEDGER, `${JSON.stringify({ ruling: a.rule, verdict, words: words.join(" "), at: new Date().toISOString() })}\n`)
    console.log(`ruling on ${a.rule}: ${verdict}`)
    return
  }
  if (!a.session && !a.files) { console.error("usage: ui-gate.mjs --session <id> | --files a,b [--shots <dir>] [--critic <report.md>] [--base <commit>] [--mission \"…\"] [--no-jev] [--json]"); process.exit(2) }
  const record = await runGate({ session: a.session, files: a.files?.split(",").filter(Boolean), shots: a.shots, critic: a.critic, mission: a.mission, base: a.base, jev: !a["no-jev"] })
  if (a.json) console.log(JSON.stringify(record, null, 2))
  else print(record)
  process.exit(record.verdict === "pass" ? 0 : 1)
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) await main()
