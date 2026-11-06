#!/usr/bin/env node
/**
 * mct — `miadi-chronicle teams`, shorter.
 *
 *   mct                          every team, its leads and its live tmux sessions
 *   mct T1                       one team
 *   mct new T1 <session>         a tmux session on T1, an agent waiting for your prompt
 *   mct new                      on a terminal: the browser's form to choose it
 *
 * Exit codes: 0 ok, 1 failed, 2 usage.
 */

import { teamsMain } from "./teams.js"

// `mct T1 | head`: the reader left, nothing is wrong.
process.stdout.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code === "EPIPE") process.exit(0)
  throw error
})

teamsMain(process.argv.slice(2), {
  out: (text) => process.stdout.write(text),
  err: (text) => process.stderr.write(text),
  tty: Boolean(process.stdin.isTTY && process.stdout.isTTY),
}).then((code) => {
  if (code !== 0) process.exitCode = code
})
