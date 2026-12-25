import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** The package root — `test/helpers/` is two levels down. */
export const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/** The built executable, spawned exactly as `npx orpheus` would run it. */
export const binPath = resolve(packageRoot, 'dist/bin.js')

/**
 * Run the CLI in a child process and collect everything it produced.
 *
 * stdout stays a `Buffer` — `orpheus midi` writes binary there and decoding it as
 * UTF-8 would corrupt the bytes the tests assert on.
 */
export function runAva8(args, options = {}) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(process.execPath, [binPath, ...args], {
      cwd: options.cwd ?? packageRoot,
      env: { ...process.env, ...(options.env ?? {}) },
    })

    const out = []
    const err = []
    child.stdout.on('data', (chunk) => out.push(chunk))
    child.stderr.on('data', (chunk) => err.push(chunk))
    child.on('error', reject)
    child.on('close', (code, signal) => {
      const stdout = Buffer.concat(out)
      resolvePromise({
        code,
        signal,
        stdout,
        text: stdout.toString('utf8'),
        stderr: Buffer.concat(err).toString('utf8'),
      })
    })

    child.stdin.end(options.input ?? '')
  })
}

/** A throwaway directory, removed by the caller's `after()`. */
export async function tempDir(label) {
  return mkdtemp(join(tmpdir(), `orpheus-${label}-`))
}

export async function removeDir(dir) {
  await rm(dir, { recursive: true, force: true })
}
