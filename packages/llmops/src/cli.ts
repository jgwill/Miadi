#!/usr/bin/env node
/**
 * llmops — read LLMOps addresses and reach the tracing domains from a terminal. No key is printed.
 *
 *   llmops address <address>...                                one JSON line per address
 *   llmops rehydrate [--domain d] [--trace T] [--with P | --mission M]
 *   llmops domains [--check] [--init]                          where each domain's keys come from
 *   llmops env <domain> -- <command>...                        run a command as that domain's client
 */

import { spawnSync } from "node:child_process"
import { parseAddress } from "./address.js"
import { domainKeyStates, initUserTracingEnv, langfuseEnvFor, loadTracingEnv, tooOpen, tracingEnvFiles, userTracingEnvFile } from "./keys.js"
import { resolveSessionRef } from "./rehydrate.js"
import { DOMAINS, type Domain } from "./vocabulary.js"

const USAGE = [
  "usage: llmops address <address>...",
  "       llmops rehydrate [--domain d] [--trace T] [--with P | --mission M]",
  "       llmops domains [--check] [--init]",
  "       llmops env <creative|ceremony|eng> -- <command>...",
].join("\n")

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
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

async function main(argv: string[]): Promise<number> {
  const [command, ...args] = argv
  if (command === "address" && args.length > 0) {
    let unknown = 0
    for (const input of args) {
      const parsed = parseAddress(input)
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
  if (command === "domains") return domains(args)
  if (command === "env") return runAs(args)
  console.error(USAGE)
  return 2
}

main(process.argv.slice(2)).then((code) => { process.exitCode = code })
