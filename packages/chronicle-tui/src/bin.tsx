#!/usr/bin/env node
/**
 * miadi-chronicle — browse the Miadi Chronicle from a terminal.
 *
 *   miadi-chronicle                         the chronicle at $MIADI_CHRONICLE_ROOT
 *   miadi-chronicle --root <dir>            another checkout
 *   miadi-chronicle 352                     open on one episode (number, ep352 or folder name)
 *   miadi-chronicle --search "talking circle"   open in full-text mode
 *   miadi-chronicle --filter review         open with a title filter
 *   miadi-chronicle --env ~/.env.miadi      load MIADI_API_TOKEN_WRITER (and anything else) first
 *   miadi-chronicle --url https://miadi.tail3b11eb.ts.net   act through this app
 *
 * Exit codes: 0 ok, 2 usage (no root, no terminal).
 */

import React from "react"
import { readFileSync } from "node:fs"
import { render } from "ink"
import { App } from "./App.js"
import { TOKEN_ENV, loadEnvFile } from "./api.js"

const USAGE = `miadi-chronicle [episode] [--root <dir>] [--search <text>] [--filter <text>] [--env <file>] [--url <url>]

Browse the Miadi Chronicle: list and filter episodes, search their text, read a
vessel's files, and open the room, the wheel or the vessel.

  episode          open on it: a number, epNNN or a folder name
  --root <dir>     the chronicle (default: $MIADI_CHRONICLE_ROOT)
  --search <text>  start in full-text mode
  --filter <text>  start with a title filter
  --env <file>     load KEY=value lines first, e.g. ${TOKEN_ENV} and MIADI_CHRONICLE_ROOT
  --url <url>      the Miadi app to act through (default: the first of MIADI_WEB_URL,
                   MIADI_URL_BASE_INTERNAL, MIADI_URL_BASE that answers)
  --version, --help

Keys: / filter · Tab title|full text · ↑↓ j k · Enter open · Esc back
      o doors · r QR · p five-stage proof · a attention · v hold a review
      ? all keys · q quit

With ${TOKEN_ENV} set, the header names who is reading, ceremonies and
circles show what your seat allows, and attention items can be answered.
`

function main(argv: string[]): number {
  // --env comes first, wherever it is written: everything below may read what it sets.
  for (let index = 0; index < argv.length; index++) {
    if (argv[index] !== "--env") continue
    const file = argv[index + 1]
    if (!file) {
      process.stderr.write("--env needs a file.\n")
      return 2
    }
    try {
      loadEnvFile(file)
    } catch (error) {
      process.stderr.write(`Cannot read ${file}: ${(error as Error).message}\n`)
      return 2
    }
  }
  let root = process.env.MIADI_CHRONICLE_ROOT?.trim() || ""
  let url: string | undefined
  let search: string | undefined
  let filter: string | undefined
  let episode: string | undefined
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]!
    if (arg === "--help" || arg === "-h") {
      process.stdout.write(USAGE)
      return 0
    }
    if (arg === "--version" || arg === "-v") {
      const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string }
      process.stdout.write(`${pkg.version}\n`)
      return 0
    }
    if (arg === "--env") index++
    else if (arg === "--url") url = argv[++index]
    else if (arg === "--root") root = argv[++index] ?? ""
    else if (arg === "--search") search = argv[++index]
    else if (arg === "--filter") filter = argv[++index]
    else if (arg.startsWith("--")) {
      process.stderr.write(`Unknown option ${arg}\n\n${USAGE}`)
      return 2
    } else episode = arg
  }
  if (!root) {
    process.stderr.write("No chronicle: set MIADI_CHRONICLE_ROOT or pass --root <dir>.\n")
    return 2
  }
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    process.stderr.write("miadi-chronicle needs a terminal. For a plain list, run: inquiry-weave catalog\n")
    return 2
  }
  render(<App root={root} search={search} query={filter} episode={episode} url={url} />, { alternateScreen: true })
  return 0
}

const code = main(process.argv.slice(2))
if (code !== 0) process.exitCode = code
