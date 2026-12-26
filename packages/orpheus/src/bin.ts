#!/usr/bin/env node
/**
 * The `orpheus` executable.
 *
 * It supersedes the prototype's `bin/chaosophia.js`, whose `start` verb shelled
 * out to `npx next build` in the user's working directory before it could play
 * anything. Nothing here spawns a build: every verb answers from the packages.
 */

import { runCli } from './cli/run.js'

// Standard output is the answer and nothing else. abcjs prints its remarks with
// `console.log`, and one of them in front of a MIDI file or an SVG breaks the file.
console.log = console.error

const code = await runCli(process.argv.slice(2))
process.exitCode = code
