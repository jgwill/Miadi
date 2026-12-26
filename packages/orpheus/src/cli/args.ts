/**
 * A small argument reader.
 *
 * The CLI has eight verbs and a dozen flags; that is not enough surface to earn
 * a dependency. `chaosophia.js` read `process.argv` positionally and could not
 * express `-o`, so this is the smallest thing that can.
 */

/**
 * Flags that consume the next token when written as `--flag value`.
 *
 * A boolean flag is deliberately **not** in here: `--responsive` followed by a
 * file name must not swallow the file name. Booleans take a value only in the
 * `--flag=value` form, which the parser reads without needing this set.
 */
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
  'scale',
  'staff-width',
  'padding',
  'tune-index',
  'selection-color',
  'fps',
  'from',
  'to',
  'cursor-class',
  // `verify` — every one of these carries a claim, and a claim with no value
  // is the failure mode this whole verb exists to prevent.
  'empty',
  'mode',
  'min-purity',
  'tempo-tolerance',
  'kick',
  'seconds',
  'tolerance',
  'source',
  'keeps',
  'notes',
  // `acted` — the record's path, and the two claims only a caller can make.
  // `--min-rms-db -50` has to read: a floor in dBFS is a negative number.
  'record',
  'tags',
  'min-rms-db',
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

const TRUE_WORDS = new Set(['', 'true', 'yes', 'on', '1'])
const FALSE_WORDS = new Set(['false', 'no', 'off', '0'])

/**
 * A three-state boolean: `--flag`, `--flag=false` and `--no-flag` all read here.
 *
 * `undefined` means the user said nothing, which is what lets the library's own
 * default apply instead of this CLI restating it. Before 0.2.0 the display flags
 * parsed into a `Map` that no verb ever read, so `--no-responsive` and
 * `--responsive=false` produced byte-identical output with no warning.
 */
export function booleanFlag(args: ParsedArgs, name: string): boolean | undefined {
  if (args.flags.has(`no-${name}`)) {
    const negated = args.flags.get(`no-${name}`)
    if (typeof negated === 'string') {
      throw new CliUsageError(`--no-${name} takes no value — write --${name}=${negated} instead`)
    }
    if (args.flags.has(name)) {
      throw new CliUsageError(`--${name} and --no-${name} contradict each other`)
    }
    return false
  }

  if (!args.flags.has(name)) return undefined

  const value = args.flags.get(name)
  if (value === true) return true
  const word = String(value).toLowerCase()
  if (TRUE_WORDS.has(word)) return true
  if (FALSE_WORDS.has(word)) return false
  throw new CliUsageError(`--${name} expects true or false, got ${JSON.stringify(value)}`)
}

/** A number flag that must also be a non-negative integer. */
export function integerFlag(args: ParsedArgs, name: string): number | undefined {
  const value = numberFlag(args, name)
  if (value === undefined) return undefined
  if (!Number.isInteger(value) || value < 0) {
    throw new CliUsageError(`--${name} expects a whole number 0 or greater, got ${value}`)
  }
  return value
}

/**
 * Refuse a flag this verb does not implement.
 *
 * An ignored flag is the worst of the three outcomes — the user believes the
 * option took effect and the output never says otherwise. `--scale` on
 * `orpheus render` was accepted and discarded for the whole of 0.1.0.
 */
export function assertKnownFlags(args: ParsedArgs, verb: string, allowed: readonly string[]): void {
  const known = new Set(allowed)
  for (const name of args.flags.keys()) {
    if (known.has(name)) continue
    // `--no-x` is spelled by the user, never stored under `x`.
    if (name.startsWith('no-') && known.has(name.slice(3))) continue
    const near = [...known].filter((candidate) => candidate.length > 1 && candidate.startsWith(name.slice(0, 2)))
    const hint = near.length > 0 ? ` — did you mean ${near.map((n) => `--${n}`).join(', ')}?` : ''
    throw new CliUsageError(`${verb} does not take --${name}${hint}`)
  }
}

/** Refuse trailing junk, which is how `--responsive false` used to disappear. */
export function assertPositionals(args: ParsedArgs, verb: string, max: number): void {
  if (args.positionals.length <= max) return
  const extra = args.positionals.slice(max).map((value) => JSON.stringify(value)).join(', ')
  throw new CliUsageError(
    `${verb} takes ${max === 0 ? 'no' : `at most ${max}`} positional argument${max === 1 ? '' : 's'}; got extra: ${extra}`,
  )
}
