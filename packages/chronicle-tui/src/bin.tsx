#!/usr/bin/env node
/**
 * miadi-chronicle — browse the Miadi Chronicle from a terminal.
 *
 *   miadi-chronicle                         the chronicle at $MIADI_CHRONICLE_ROOT
 *   miadi-chronicle --root <dir>            another checkout
 *   miadi-chronicle 352                     open on one episode (number, ep352 or folder name)
 *   miadi-chronicle --search "talking circle"   open in full-text mode
 *   miadi-chronicle --filter review         open with a title filter
 *   miadi-chronicle --env ~/.env.miadi      load the tokens, the root and the app's address first
 *   miadi-chronicle --attention             open on the chronicle's attention board
 *   miadi-chronicle --url "$MIADI_URL_BASE"  act through this app (here, the host's public front)
 *   miadi-chronicle teams …                 the factory's teams, and a tmux session on one (also `mct`)
 *
 * Exit codes: 0 ok, 2 usage (no root, no terminal).
 */

import React from "react"
import { readFileSync } from "node:fs"
import { render } from "ink"
import { App } from "./App.js"
import { ACCOUNT_TOKEN_ENV, ENV_FILE_KEYS, PERSON_TOKEN_ENV, TOKEN_ENV, loadEnvFile } from "./api.js"
import { STATE_DIR_ENV, stateDir } from "./resume.js"
import { teamsMain } from "./teams.js"

const USAGE = `miadi-chronicle [episode] [--root <dir>] [--search <text>] [--filter <text>] [--attention] [--new [team]] [--env <file>] [--url <url>] [--resume]
miadi-chronicle teams [<id> | new <id> <session>]   the factory's teams (also: mct; teams --help)

Browse the Miadi Chronicle: list and filter episodes, search their text, read a
vessel's files, and open the room, the wheel or the vessel.

  episode          open on it: a number, epNNN or a folder name
  --root <dir>     the chronicle (default: $MIADI_CHRONICLE_ROOT). With neither, and a token,
                   the episodes are read from the app at --url: a host with no chronicle
  --search <text>  start in full-text mode
  --filter <text>  start with a title filter
  --attention      open on the chronicle's attention board
  --new [team]     open on a new tmux session, on this team or a team you choose
  --env <file>     load these keys from a KEY=value file, nothing else:
                   ${ENV_FILE_KEYS.join(", ")}
  --url <url>      the Miadi app to act through (default: MIADI_WEB_URL or 127.0.0.1:3335,
                   then MIADI_URL_BASE_INTERNAL; the public front only when named here)
  --resume         come back where this pane was: the episode, the reply being marked,
                   the block, and the note not sent yet in its box. Kept in
                   ${STATE_DIR_ENV} (default ~/.local/state/miadi-chronicle)
  --version, --help

Keys: / filter · Tab title|full text · ↑↓ j k · Enter open · Esc back
      o doors · r QR · p five-stage proof · a attention · ! attention board
      v hold a review · T sessions · N new session on a team · ? all keys · q quit

${PERSON_TOKEN_ENV}, else ${ACCOUNT_TOKEN_ENV}, names you: the header says who is reading, and a ceremony
or circle shows what your seat allows. ${TOKEN_ENV} passes the write gate:
answering attention and holding a review. Without either, the browser shows
what a visitor of the web room sees.
`

function main(argv: string[]): number {
  // --env comes first, wherever it is written: everything below may read what it sets.
  const withheld: string[] = []
  for (let index = 0; index < argv.length; index++) {
    if (argv[index] !== "--env") continue
    const file = argv[index + 1]
    if (!file) {
      process.stderr.write("--env needs a file.\n")
      return 2
    }
    try {
      withheld.push(...loadEnvFile(file))
    } catch (error) {
      process.stderr.write(`Cannot read ${file}: ${(error as Error).message}\n`)
      return 2
    }
  }
  let root = process.env.MIADI_CHRONICLE_ROOT?.trim() || ""
  let url: string | undefined
  let search: string | undefined
  let filter: string | undefined
  let attention = false
  let newSession: boolean | string = false
  let episode: string | undefined
  let resume = false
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
    else if (arg === "--attention") attention = true
    else if (arg === "--new") {
      const team = argv[index + 1]
      newSession = team && !team.startsWith("-") ? (index++, team) : true
    }
    else if (arg === "--resume") resume = true
    else if (arg.startsWith("--")) {
      process.stderr.write(`Unknown option ${arg}\n\n${USAGE}`)
      return 2
    } else episode = arg
  }
  // No chronicle on this host: with a token, the browser reads the episodes from the app (S4).
  const token = [PERSON_TOKEN_ENV, ACCOUNT_TOKEN_ENV, TOKEN_ENV].some((name) => process.env[name]?.trim())
  if (!root && !token) {
    process.stderr.write(`No chronicle: set MIADI_CHRONICLE_ROOT or pass --root <dir>, or read the app's with --url and ${PERSON_TOKEN_ENV} (--env <file>).\n`)
    return 2
  }
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    process.stderr.write("miadi-chronicle needs a terminal. For a plain list, run: inquiry-weave catalog\n")
    return 2
  }
  render(
    <App
      root={root}
      search={search}
      query={filter}
      episode={episode}
      attention={attention}
      newSession={newSession}
      url={url}
      withheld={withheld}
      state={{ dir: stateDir(), argv, resume }}
    />,
    { alternateScreen: true },
  )
  return 0
}

const argv = process.argv.slice(2)
if (argv[0] === "teams") {
  // `miadi-chronicle teams T1 | head`: the reader left, nothing is wrong.
  process.stdout.on("error", (error: NodeJS.ErrnoException) => {
    if (error.code === "EPIPE") process.exit(0)
    throw error
  })
  teamsMain(argv.slice(1), {
    out: (text) => process.stdout.write(text),
    err: (text) => process.stderr.write(text),
    tty: Boolean(process.stdin.isTTY && process.stdout.isTTY),
  }).then((code) => {
    if (code !== 0) process.exitCode = code
  })
} else {
  const code = main(argv)
  if (code !== 0) process.exitCode = code
}
