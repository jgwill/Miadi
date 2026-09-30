#!/usr/bin/env node
/**
 * miadi-chronicle — browse the Miadi Chronicle from a terminal.
 *
 *   miadi-chronicle                         the chronicle at $MIADI_CHRONICLE_ROOT
 *   miadi-chronicle --root <dir>            another checkout
 *   miadi-chronicle 352                     open on one episode (number, ep352 or folder name)
 *   miadi-chronicle --search "talking circle"   open in full-text mode
 *   miadi-chronicle --filter review         open with a title filter
 *
 * Exit codes: 0 ok, 2 usage (no root, no terminal).
 */

import React from "react"
import { readFileSync } from "node:fs"
import { render } from "ink"
import { App } from "./App.js"

const USAGE = `miadi-chronicle [episode] [--root <dir>] [--search <text>] [--filter <text>]

Browse the Miadi Chronicle: list and filter episodes, search their text, read a
vessel's files, and open the room, the wheel or the vessel.

  episode          open on it: a number, epNNN or a folder name
  --root <dir>     the chronicle (default: $MIADI_CHRONICLE_ROOT)
  --search <text>  start in full-text mode
  --filter <text>  start with a title filter
  --version, --help

Keys: / filter · Tab title|full text · ↑↓ j k · Enter open · Esc back
      o doors · r QR · p five-stage proof · ? all keys · q quit
`

function main(argv: string[]): number {
  let root = process.env.MIADI_CHRONICLE_ROOT?.trim() || ""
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
    if (arg === "--root") root = argv[++index] ?? ""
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
  render(<App root={root} search={search} query={filter} episode={episode} />, { alternateScreen: true })
  return 0
}

const code = main(process.argv.slice(2))
if (code !== 0) process.exitCode = code
