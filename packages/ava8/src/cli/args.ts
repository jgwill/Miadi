/**
 * A small argument reader.
 *
 * The CLI has eight verbs and a dozen flags; that is not enough surface to earn
 * a dependency. `chaosophia.js` read `process.argv` positionally and could not
 * express `-o`, so this is the smallest thing that can.
 */

/** Flags that consume the next token when written as `--flag value`. */
const VALUE_FLAGS = new Set([
  'o',
  'out',
  'port',
  'host',
  'data',
  'glyphs',
  'tempo',
  'title',
  'instrument',
  'music-data',
])

export interface ParsedArgs {
  /** The verb, or `undefined` when the command line held only flags. */
  verb?: string
  /** Everything that was not a flag or a flag value, in order. */
  positionals: string[]
  flags: Map<string, string | true>
}

export class CliUsageError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CliUsageError'
  }
}

export function parseArgs(argv: string[]): ParsedArgs {
  const positionals: string[] = []
  const flags = new Map<string, string | true>()

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i] as string

    if (token === '--') {
      positionals.push(...argv.slice(i + 1))
      break
    }

    if (token.startsWith('--')) {
      const body = token.slice(2)
      const eq = body.indexOf('=')
      if (eq !== -1) {
        flags.set(body.slice(0, eq), body.slice(eq + 1))
        continue
      }
      if (VALUE_FLAGS.has(body)) {
        const value = argv[i + 1]
        if (value === undefined) throw new CliUsageError(`--${body} needs a value`)
        flags.set(body, value)
        i += 1
        continue
      }
      flags.set(body, true)
      continue
    }

    // `-` on its own is the stdin sentinel, a positional.
    if (token.startsWith('-') && token.length > 1) {
      const body = token.slice(1)
      if (VALUE_FLAGS.has(body)) {
        const value = argv[i + 1]
        if (value === undefined) throw new CliUsageError(`-${body} needs a value`)
        flags.set(body, value)
        i += 1
        continue
      }
      flags.set(body, true)
      continue
    }

    positionals.push(token)
  }

  const verb = positionals.shift()
  return verb === undefined ? { positionals, flags } : { verb, positionals, flags }
}

/** First of `names` that is present, as a string. */
export function flagValue(args: ParsedArgs, ...names: string[]): string | undefined {
  for (const name of names) {
    const value = args.flags.get(name)
    if (typeof value === 'string') return value
    if (value === true) throw new CliUsageError(`--${name} needs a value`)
  }
  return undefined
}

export function flagPresent(args: ParsedArgs, ...names: string[]): boolean {
  return names.some((name) => args.flags.has(name))
}

/** A flag that must parse as a finite number. */
export function numberFlag(args: ParsedArgs, ...names: string[]): number | undefined {
  const raw = flagValue(args, ...names)
  if (raw === undefined) return undefined
  const value = Number(raw)
  if (!Number.isFinite(value)) throw new CliUsageError(`--${names[0]} expects a number, got ${JSON.stringify(raw)}`)
  return value
}
