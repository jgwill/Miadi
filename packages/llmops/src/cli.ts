#!/usr/bin/env node
/**
 * llmops — read LLMOps addresses from a terminal. No key is read or printed.
 *
 *   llmops address <address>...                                one JSON line per address
 *   llmops rehydrate [--domain d] [--trace T] [--with P | --mission M]
 */

import { parseAddress, parseSkillAddress } from "./address.js"
import { resolveSessionRef } from "./rehydrate.js"
import type { Domain } from "./vocabulary.js"

const USAGE = "usage: llmops address <address>... | llmops rehydrate [--domain d] [--trace T] [--with P | --mission M]"

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}

function main(argv: string[]): number {
  const [command, ...args] = argv
  if (command === "address" && args.length > 0) {
    let unknown = 0
    for (const input of args) {
      const parsed = parseAddress(input) ?? parseSkillAddress(input)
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
  console.error(USAGE)
  return 2
}

process.exitCode = main(process.argv.slice(2))
