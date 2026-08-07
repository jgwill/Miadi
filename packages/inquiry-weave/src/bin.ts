#!/usr/bin/env node
import { runCli } from "./cli.js"

// `catalog` prints 175 lines against the live chronicle, so `| head` is ordinary
// use. A closed downstream pipe is a normal end, not a crash.
process.stdout.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code === "EPIPE") process.exit(0)
  throw error
})

process.exitCode = await runCli(process.argv.slice(2))
