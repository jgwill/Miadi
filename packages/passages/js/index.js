#!/usr/bin/env node
"use strict"

/**
 * passages — the chronicle→book edge.
 *
 * `mkepisode` owns birth. `sketch` owns the modality switch that
 * rispecs/episode-to-book.spec.md §S3 named and never built: read a vessel,
 * emit .twee source, emit nothing else. `validate` holds a book to the vessel
 * it claims to come from.
 *
 * The chronicle is canonical and READ-ONLY to all of it.
 */

const USAGE = `Usage: passages <command> [flags]

Commands:
  sketch     derive Twee source from a Chronicle episode vessel
  validate   compare a book's stamps against the vessel and walk every link
  attention  what needs a human — add/answer/list/sync (file + wheel + receipt)
  help       this message

  mkepisode is a separate bin of this same package (episode birth).

Run 'passages <command> --help' for a command's flags.
`

async function main(argv) {
  const [command, ...rest] = argv
  switch (command) {
    case "sketch": {
      const { runSketch } = require("./lib/sketch.js")
      return runSketch(rest)
    }
    case "validate": {
      const { runValidate } = require("./lib/validate.js")
      return runValidate(rest)
    }
    case "attention": {
      const { runAttention } = require("./lib/attention.js")
      return runAttention(rest)
    }
    case undefined:
    case "help":
    case "-h":
    case "--help":
      process.stdout.write(USAGE)
      return command === undefined ? 2 : 0
    default:
      process.stderr.write(`passages: unknown command '${command}'\n${USAGE}`)
      return 2
  }
}

if (require.main === module) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code
  })
}

module.exports = { main, USAGE }
