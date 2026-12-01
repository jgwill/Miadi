#!/usr/bin/env node
/**
 * llmops — read LLMOps addresses and reach the tracing domains from a terminal. No key is printed.
 *
 *   llmops address <address>...                                one JSON line per address
 *   llmops rehydrate [--domain d] [--trace T] [--with P | --mission M]
 *   llmops decisions [--home dir] [--ledger name] [--summary | --session id | --tmux name | <id or address> [--trace]]
 *                                                              the decisions a decision model's runner kept, read-only
 *   llmops domains [--check] [--init]                          where each domain's keys come from
 *   llmops env <domain> -- <command>...                        run a command as that domain's client
 *   llmops episode-video [--render values.json] [--save --by <who> [--from file] [--note text] [--skill-version N]]
 *                                                              the prompt that names an episode video
 *   llmops screenwalk-questions [--type t] [--render values.json] [--save --by <who> [--note text]]
 *                                                              the prompts a screenwalk is questioned with
 */

import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { parseAddress } from "./address.js"
import { decisionInstanceTrace, decisionsOfSession, findDecisionInstance, parseDecisionAddress, readDecisionLedger, readDecisionLedgers, summarizeDecisionLedger } from "./decisions.js"
import { domainKeyStates, initUserTracingEnv, langfuseEnvFor, loadTracingEnv, tooOpen, tracingEnvFiles, userTracingEnvFile } from "./keys.js"
import { resolveSessionRef } from "./rehydrate.js"
import { DEFAULT_EPISODE_VIDEO_TEMPLATE, currentEpisodeVideoTemplate, renderEpisodeVideoPrompt, saveEpisodeVideoTemplate, type EpisodeVideoValues } from "./episode-video.js"
import { SCREENWALK_QUESTIONS, currentScreenwalkQuestions, renderScreenwalkQuestion, saveScreenwalkQuestion, type ScreenwalkQuestionValues } from "./screenwalk-questions.js"
import { DOMAINS, type Domain } from "./vocabulary.js"

const USAGE = [
  "usage: llmops address <address>...",
  "       llmops rehydrate [--domain d] [--trace T] [--with P | --mission M]",
  "       llmops decisions [--home dir] [--ledger name] [--summary | --session id | --tmux name | <id or address> [--trace]]",
  "       llmops domains [--check] [--init]",
  "       llmops env <creative|ceremony|eng> -- <command>...",
  "       llmops episode-video [--render values.json] [--save --by <who> [--from file] [--note text] [--skill-version N]]",
  "       llmops screenwalk-questions [--type t] [--render values.json] [--save --by <who> [--note text]]",
].join("\n")

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}

/** Read the decision ledgers of a host. Nothing is written, and no input text is printed: a view holds hashes and lengths. */
function decisions(args: string[]): number {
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
  if (command === "domains") return domains(args)
  if (command === "env") return runAs(args)
  if (command === "episode-video") return episodeVideo(args)
  if (command === "screenwalk-questions") return screenwalkQuestions(args)
  console.error(USAGE)
  return 2
}

main(process.argv.slice(2)).then((code) => { process.exitCode = code })
