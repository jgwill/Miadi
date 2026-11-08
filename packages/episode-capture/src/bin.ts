#!/usr/bin/env node
/**
 * `miadi-episode-capture` — the ceremony from a terminal.
 *
 * Deliberately thin. Everything it does is one library call, because the
 * point of the library is that a phone, a service and a test perform the same
 * act; a CLI that grew its own logic would be a fourth implementation.
 */

import { listEpisodeBundles, readBundle, unbindBundle, verifyBundle } from "./read.js"

const USAGE = `miadi-episode-capture — read and verify an episode's capture bundles

  miadi-episode-capture list   <episode-dir>              every bundle, and its registration status
  miadi-episode-capture show   <episode-dir> <filename>   one bundle's descriptor
  miadi-episode-capture verify <episode-dir> [filename]   re-hash and report drift
  miadi-episode-capture unbind <episode-dir> <filename> [--force]

Writing a bundle is storeCaptureBundle() — a recorder's act, not a shell's.
`

export async function runCli(argv: string[]): Promise<number> {
  const [command, episodeDir, filename] = argv
  if (command === undefined || command === "--help" || command === "-h") {
    process.stdout.write(USAGE)
    return command === undefined ? 1 : 0
  }
  if (episodeDir === undefined) {
    process.stderr.write(`miadi-episode-capture ${command}: an episode directory is required\n`)
    return 1
  }

  switch (command) {
    case "list": {
      const bundles = await listEpisodeBundles(episodeDir)
      if (bundles.length === 0) {
        process.stdout.write("no capture bundles in this episode\n")
        return 0
      }
      for (const bundle of bundles) {
        const status = bundle.descriptor.medicineWheel?.status ?? "unregistered"
        const outputs = bundle.descriptor.transcription?.outputs?.length ?? 0
        process.stdout.write(`${bundle.stem}  ${status.padEnd(12)} ${outputs} output(s)\n`)
      }
      return 0
    }

    case "show": {
      if (filename === undefined) {
        process.stderr.write("miadi-episode-capture show: a take filename is required\n")
        return 1
      }
      const bundle = await readBundle(episodeDir, filename)
      if (bundle === undefined) {
        process.stderr.write(`no bundle for '${filename}' in this episode\n`)
        return 1
      }
      process.stdout.write(`${JSON.stringify(bundle.descriptor, null, 2)}\n`)
      return 0
    }

    case "verify": {
      const bundles = filename === undefined
        ? await listEpisodeBundles(episodeDir)
        : [await readBundle(episodeDir, filename)].filter((b) => b !== undefined)

      let drifted = 0
      for (const bundle of bundles) {
        const verdict = await verifyBundle(bundle)
        for (const file of verdict.files) {
          if (file.status !== "ok") drifted += 1
          process.stdout.write(`${file.status.padEnd(9)} ${file.relativePath}\n`)
        }
      }
      process.stdout.write(
        drifted === 0
          ? `\n${bundles.length} bundle(s) intact\n`
          : `\n${drifted} file(s) not verified\n`,
      )
      return drifted === 0 ? 0 : 1
    }

    case "unbind": {
      if (filename === undefined) {
        process.stderr.write("miadi-episode-capture unbind: a take filename is required\n")
        return 1
      }
      const { removed } = await unbindBundle(episodeDir, filename, {
        force: argv.includes("--force"),
      })
      process.stdout.write(
        removed.length === 0 ? "nothing to unbind\n" : `removed ${removed[0]}\n`,
      )
      return 0
    }

    default:
      process.stderr.write(`miadi-episode-capture: unknown command '${command}'\n${USAGE}`)
      return 1
  }
}

const invokedDirectly = process.argv[1] !== undefined &&
  import.meta.url === new URL(`file://${process.argv[1]}`).href

if (invokedDirectly) {
  runCli(process.argv.slice(2))
    .then((code) => { process.exitCode = code })
    .catch((error: unknown) => {
      process.stderr.write(`miadi-episode-capture: ${(error as Error).message}\n`)
      process.exitCode = 1
    })
}
