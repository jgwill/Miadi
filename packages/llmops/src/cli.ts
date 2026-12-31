#!/usr/bin/env node
/**
 * llmops — read LLMOps addresses and reach the tracing domains from a terminal. No key is printed.
 *
 *   llmops address <address>...                                one JSON line per address
 *   llmops rehydrate [--domain d] [--trace T] [--with P | --mission M]
 *   llmops decisions [--home dir] [--ledger name] [--summary | --session id | --tmux name | <id or address> [--trace]]
 *                                                              the decisions a decision model's runner kept, read-only
 *   llmops decisions trace <id or address> [--home dir] [--ledger name] [--dry-run] [--verify]
 *                                                              send one instance's trace to the Engineering domain
 *   llmops send <session-trace.json> <statements.json> [--domain d] [--record] [--send]
 *                                                              a session's trace record from its assembly.session-trace.v1
 *                                                              record and the seat's reviewed statements; sends only with --send
 *   llmops migrate-prompts <person>/ --domain d [--exclude <prefix>]... [--ledger file] [--send]
 *                                                              copy a person's prompts to their /u/ system path, every version
 *                                                              in order; prints the plan, and copies only with --send
 *   llmops domains [--check] [--init]                          where each domain's keys come from
 *   llmops env <domain> -- <command>...                        run a command as that domain's client
 *   llmops episode-video [--render values.json] [--save --by <who> [--from file] [--note text] [--skill-version N]]
 *                                                              the prompt that names an episode video
 *   llmops screenwalk-questions [--type t] [--render values.json] [--save --by <who> [--note text]]
 *                                                              the prompts a screenwalk is questioned with
 */

import { spawnSync } from "node:child_process"
import { appendFileSync, readFileSync } from "node:fs"
import { parseAddress } from "./address.js"
import { decisionInstanceTrace, decisionTraceRecord, decisionsOfSession, findDecisionInstance, parseDecisionAddress, readDecisionLedger, readDecisionLedgers, readDecisionTrace, sendDecisionTrace, summarizeDecisionLedger } from "./decisions.js"
import { sendSessionTrace, sessionTraceRecord, summarizeSessionTrace, UnreviewedText, type AssemblySessionTrace, type ReviewedSession } from "./session-trace.js"
import { domainKeyStates, initUserTracingEnv, langfuseEnvFor, loadTracingEnv, tooOpen, tracingEnvFiles, userTracingEnvFile } from "./keys.js"
import { migratePrompts } from "./migrate.js"
import { resolveSessionRef } from "./rehydrate.js"
import { DEFAULT_EPISODE_VIDEO_TEMPLATE, currentEpisodeVideoTemplate, renderEpisodeVideoPrompt, saveEpisodeVideoTemplate, type EpisodeVideoValues } from "./episode-video.js"
import { SCREENWALK_QUESTIONS, currentScreenwalkQuestions, renderScreenwalkQuestion, saveScreenwalkQuestion, type ScreenwalkQuestionValues } from "./screenwalk-questions.js"
import { DOMAINS, type Domain } from "./vocabulary.js"

const USAGE = [
  "usage: llmops address <address>...",
  "       llmops rehydrate [--domain d] [--trace T] [--with P | --mission M]",
  "       llmops decisions [--home dir] [--ledger name] [--summary | --session id | --tmux name | <id or address> [--trace]]",
  "       llmops decisions trace <id or address> [--home dir] [--ledger name] [--dry-run] [--verify]",
  "       llmops send <session-trace.json> <statements.json> [--domain creative|ceremony|eng] [--record] [--send]",
  "       llmops migrate-prompts <person>/ --domain creative|ceremony|eng [--exclude <prefix>]... [--ledger file] [--send]",
  "       llmops domains [--check] [--init]",
  "       llmops env <creative|ceremony|eng> -- <command>...",
  "       llmops episode-video [--render values.json] [--save --by <who> [--from file] [--note text] [--skill-version N]]",
  "       llmops screenwalk-questions [--type t] [--render values.json] [--save --by <who> [--note text]]",
].join("\n")

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}

/**
 * Send one instance's trace to the Engineering domain, on demand. One instance at a time: several
 * names, or none, send nothing. `--dry-run` prints what would be sent. `--verify` waits for the
 * provider and prints what it kept.
 */
async function decisionsTrace(args: string[]): Promise<number> {
  const valued = new Set(["--home", "--ledger"])
  const named = args.filter((a, i) => !a.startsWith("--") && !valued.has(args[i - 1] ?? ""))
  if (named.length !== 1) {
    console.error(named.length > 1 ? "llmops: one instance at a time: give one id or address" : USAGE)
    return 2
  }
  const home = flag(args, "--home")
  const only = flag(args, "--ledger")
  const instances = (only ? [readDecisionLedger(only, { home })] : readDecisionLedgers({ home })).flatMap((r) => r.instances)
  const view = findDecisionInstance(instances, named[0]!)
  if (!view) {
    console.error(`llmops: no ledger here holds the decision ${named[0]}`)
    return 1
  }
  if (args.includes("--dry-run")) {
    console.log(JSON.stringify(decisionTraceRecord(decisionInstanceTrace(view))))
    return 0
  }
  const env = loadTracingEnv()
  try {
    const sent = await sendDecisionTrace(view, { env })
    if (!args.includes("--verify")) {
      console.log(JSON.stringify(sent))
      return 0
    }
    // The provider answers a write before it can be read: ask for up to a minute.
    for (let attempt = 0; attempt < 12; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 5000))
      const kept = await readDecisionTrace(view, { env })
      if (kept && kept.observations.length >= sent.observations && kept.scores.length >= sent.scores) {
        console.log(JSON.stringify({ ...sent, kept: { observations: kept.observations.map((o) => o.name ?? o.id), scores: kept.scores.map((s) => ({ name: s.name, value: s.stringValue ?? s.value })) } }))
        return 0
      }
    }
    console.log(JSON.stringify(sent))
    console.error("llmops: sent, but the provider did not show the whole trace within a minute")
    return 1
  } catch (error) {
    console.error(`llmops: ${String((error as Error)?.message ?? error).slice(0, 300)}`)
    return 1
  }
}

/** Read the decision ledgers of a host. Nothing is written, and no input text is printed: a view holds hashes and lengths. */
function decisions(args: string[]): number | Promise<number> {
  if (args[0] === "trace") return decisionsTrace(args.slice(1))
  const home = flag(args, "--home")
  const only = flag(args, "--ledger")
  const readings = only ? [readDecisionLedger(only, { home })] : readDecisionLedgers({ home })
  if (args.includes("--summary")) {
    for (const reading of readings) console.log(JSON.stringify(summarizeDecisionLedger(reading)))
    return readings.length > 0 ? 0 : 1
  }
  const instances = readings.flatMap((r) => r.instances)
  const session = flag(args, "--session")
  const tmux = flag(args, "--tmux")
  if (session || tmux) {
    const found = decisionsOfSession(instances, { session_id: session, tmux })
    for (const decision of found) console.log(JSON.stringify(decision))
    return found.length > 0 ? 0 : 1
  }
  const valued = new Set(["--home", "--ledger"])
  const named = args.find((a, i) => !a.startsWith("--") && !valued.has(args[i - 1] ?? ""))
  if (!named) {
    console.error(USAGE)
    return 2
  }
  const view = findDecisionInstance(instances, named)
  if (!view) {
    console.error(`llmops: no ledger here holds the decision ${named}`)
    return 1
  }
  console.log(JSON.stringify(args.includes("--trace") ? decisionInstanceTrace(view) : view))
  return 0
}

/**
 * A session's trace: built from its assembly.session-trace.v1 record and the seat's reviewed
 * statements, printed as a summary (and the whole record with --record). Nothing leaves without
 * --send, and a text that holds a host path, a key or a media file name stops it before anything is built.
 */
async function send(args: string[]): Promise<number> {
  const valued = new Set(["--domain"])
  const files = args.filter((a, i) => !a.startsWith("--") && !valued.has(args[i - 1] ?? ""))
  if (files.length !== 2) {
    console.error(USAGE)
    return 2
  }
  const domain = (flag(args, "--domain") ?? "ceremony") as Domain
  if (!(DOMAINS as readonly string[]).includes(domain)) {
    console.error(`llmops: no domain ${domain}: ${DOMAINS.join(", ")}`)
    return 2
  }
  let record
  try {
    const session = JSON.parse(readFileSync(files[0]!, "utf8")) as AssemblySessionTrace
    const reviewed = JSON.parse(readFileSync(files[1]!, "utf8")) as ReviewedSession
    record = sessionTraceRecord(session, reviewed)
  } catch (error) {
    console.error(`llmops: ${error instanceof UnreviewedText || error instanceof SyntaxError ? error.message : String(error)}`)
    return 1
  }
  if (args.includes("--record")) console.log(JSON.stringify(record))
  if (!args.includes("--send")) {
    console.log(JSON.stringify({ dryRun: true, ...summarizeSessionTrace(domain, record) }))
    return 0
  }
  try {
    console.log(JSON.stringify({ sent: true, ...(await sendSessionTrace(domain, record, { env: loadTracingEnv() })) }))
    return 0
  } catch (error) {
    console.error(`llmops: ${error instanceof Error ? error.message : String(error)}`)
    return 1
  }
}

/**
 * A person's prompts copied to their system path. Without --send nothing is written at the provider:
 * the rows say what would be. With it, each verified row is printed, and added to --ledger, as it is
 * made. Exits 1 when a name stopped, and says why; the others are copied all the same.
 */
async function migrate(args: string[]): Promise<number> {
  const valued = new Set(["--domain", "--exclude", "--ledger"])
  const named = args.filter((a, i) => !a.startsWith("--") && !valued.has(args[i - 1] ?? ""))
  const domain = flag(args, "--domain")
  if (named.length !== 1 || !(DOMAINS as readonly string[]).includes(domain ?? "")) {
    console.error(USAGE)
    return 2
  }
  const env = loadTracingEnv()
  const { LangfuseProvider, LangfuseWriter } = await import("@miadi/tracing-langfuse")
  const ledger = flag(args, "--ledger")
  const send = args.includes("--send")
  try {
    const report = await migratePrompts(
      { provider: new LangfuseProvider({ env }), writer: new LangfuseWriter({ env }) },
      {
        domain: domain as Domain,
        prefix: named[0]!,
        exclude: args.flatMap((a, i) => (args[i - 1] === "--exclude" ? [a] : [])),
        send,
        onRow: (row) => {
          console.log(JSON.stringify(row))
          if (send && ledger) appendFileSync(ledger, `${JSON.stringify(row)}\n`)
        },
      },
    )
    const by = (state: string) => report.rows.filter((r) => r.state === state).length
    console.error(`llmops: ${report.prompts} prompts, ${report.rows.length} versions: ${by("copied")} copied, ${by("already-copied")} already copied, ${by("to-copy")} to copy${send ? "" : " (nothing was written: add --send)"}`)
    for (const s of report.stopped) console.error(`llmops: ${s.name} stopped: ${s.reason}`)
    return report.stopped.length === 0 ? 0 : 1
  } catch (error) {
    console.error(`llmops: ${error instanceof Error ? error.message : String(error)}`)
    return 1
  }
}

async function domains(args: string[]): Promise<number> {
  if (args.includes("--init")) {
    const { file, written } = initUserTracingEnv()
    console.error(written ? `llmops: wrote ${file} (mode 0600): fill in each domain's keys` : `llmops: ${file} exists; nothing written`)
  }
  const userFile = userTracingEnvFile()
  if (tooOpen(userFile)) console.error(`llmops: ${userFile} can be read by others: chmod 600 ${userFile}`)
  const check = args.includes("--check")
  const env = loadTracingEnv()
  let ok = true
  for (const state of domainKeyStates()) {
    const sources = Object.fromEntries(Object.entries(state.sources).map(([name, s]) => [name, s ? (s.kind === "file" ? s.file : "environment") : null]))
    const line: Record<string, unknown> = { domain: state.domain, label: state.label, configured: state.configured, sources }
    if (!state.configured) ok = false
    else if (check) {
      try {
        // Imported here so `domains` without --check never loads the provider's SDK.
        const { LangfuseProvider } = await import("@miadi/tracing-langfuse")
        const project = await new LangfuseProvider({ env }).project(state.domain)
        line.project = project
        if (!project) ok = false
      } catch (error) {
        line.error = String((error as Error)?.message ?? error).slice(0, 200)
        ok = false
      }
    }
    console.log(JSON.stringify(line))
  }
  if (!ok) console.error(`llmops: read in order: the environment, ${tracingEnvFiles().join(", ")}`)
  return ok ? 0 : 1
}

function runAs(args: string[]): number {
  const [domain, sep, command, ...rest] = args
  if (!DOMAINS.includes(domain as Domain) || sep !== "--" || !command) {
    console.error(USAGE)
    return 2
  }
  const env = langfuseEnvFor(domain as Domain)
  if (!env) {
    console.error(`llmops: the ${domain} domain has no public or secret key (llmops domains says where it looked)`)
    return 1
  }
  const r = spawnSync(command, rest, { env, stdio: "inherit" })
  if (r.error) {
    console.error(`llmops: ${command}: ${r.error.message}`)
    return 127
  }
  return r.status ?? 1
}

async function episodeVideo(args: string[]): Promise<number> {
  const env = loadTracingEnv()
  if (args.includes("--save")) {
    const by = flag(args, "--by")
    if (!by) {
      console.error("llmops: --save needs --by <who>")
      return 2
    }
    const from = flag(args, "--from")
    const text = from ? readFileSync(from, "utf8") : DEFAULT_EPISODE_VIDEO_TEMPLATE
    const skill = flag(args, "--skill-version")
    const saved = await saveEpisodeVideoTemplate(text, by, flag(args, "--note"), { env }, skill ? Number(skill) : undefined)
    console.log(JSON.stringify(saved))
    return 0
  }
  const current = await currentEpisodeVideoTemplate({ env })
  console.error(`llmops: ${current.name} ${current.version === null ? "built-in" : `v${current.version}`}${current.note ? ` (${current.note})` : ""}`)
  const values = flag(args, "--render")
  console.log(values ? renderEpisodeVideoPrompt(current.text, JSON.parse(readFileSync(values, "utf8")) as EpisodeVideoValues) : current.text)
  return 0
}

async function screenwalkQuestions(args: string[]): Promise<number> {
  const env = loadTracingEnv()
  const only = flag(args, "--type")
  const types = only ? [only] : SCREENWALK_QUESTIONS.map((q) => q.type)
  if (only && !SCREENWALK_QUESTIONS.some((q) => q.type === only)) {
    console.error(`llmops: no screenwalk question of type ${only}; types: ${SCREENWALK_QUESTIONS.map((q) => q.type).join(", ")}`)
    return 2
  }
  if (args.includes("--save")) {
    const by = flag(args, "--by")
    if (!by) {
      console.error("llmops: --save needs --by <who>")
      return 2
    }
    for (const type of types) console.log(JSON.stringify(await saveScreenwalkQuestion(type, by, { env, note: flag(args, "--note") })))
    return 0
  }
  const values = flag(args, "--render")
  const filled = values ? (JSON.parse(readFileSync(values, "utf8")) as ScreenwalkQuestionValues) : null
  for (const q of await currentScreenwalkQuestions({ env })) {
    if (!types.includes(q.type)) continue
    console.error(`llmops: ${q.name} ${q.version === null ? "built-in" : `v${q.version}`}${q.note ? ` (${q.note})` : ""}`)
    console.log(`## ${q.type}\n\n${filled ? renderScreenwalkQuestion(q.text, filled) : q.text}`)
  }
  return 0
}

async function main(argv: string[]): Promise<number> {
  const [command, ...args] = argv
  if (command === "address" && args.length > 0) {
    let unknown = 0
    for (const input of args) {
      const parsed = parseAddress(input) ?? parseDecisionAddress(input)
      if (!parsed) unknown++
      console.log(JSON.stringify(parsed ? { input, ...parsed } : { input, address: null }))
    }
    return unknown === 0 ? 0 : 1
  }
  if (command === "rehydrate") {
    const result = resolveSessionRef(
      { trace: flag(args, "--trace"), rehydrate_with: flag(args, "--with"), mission: flag(args, "--mission") },
      { domain: flag(args, "--domain") as Domain | undefined },
    )
    console.log(JSON.stringify(result))
    return result.trace || result.rehydrate_with ? 0 : 1
  }
  if (command === "decisions") return decisions(args)
  if (command === "send") return send(args)
  if (command === "migrate-prompts") return migrate(args)
  if (command === "domains") return domains(args)
  if (command === "env") return runAs(args)
  if (command === "episode-video") return episodeVideo(args)
  if (command === "screenwalk-questions") return screenwalkQuestions(args)
  console.error(USAGE)
  return 2
}

main(process.argv.slice(2)).then((code) => { process.exitCode = code })
