import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'

import { InvalidMelodyError, MissingUpstashError, Ava8ServerError } from './errors.js'

/**
 * Melody storage as an interface, not a vendor.
 *
 * `Ava8/app/api/melodies/route.ts` built an Upstash Redis client at module load
 * from `MELO_UPSTASH_REDIS_REST_URL` / `MELO_UPSTASH_REDIS_REST_TOKEN`, each
 * defaulted to `""` (lines 5-8). With no credentials the client still
 * constructed, every call then failed, and both handlers turned the failure into
 * `500 Failed to fetch melodies` (lines 50-53, 68-71). Saving a melody therefore
 * required a Redis account before it required a melody.
 *
 * The same four operations are declared here once. Three implementations
 * satisfy them; the server picks one at boot and none of them is required.
 */

export interface Melody {
  name: string
  abc: string
  /** ISO-8601. Set on save when the caller does not supply one. */
  updatedAt?: string
}

export interface MelodyStore {
  list(): Promise<Melody[]>
  get(name: string): Promise<Melody | null>
  save(melody: Melody): Promise<void>
  remove(name: string): Promise<void>
}

/** Which implementation is behind a `MelodyStore` — what `GET /api/health` reports. */
export type MelodyStoreKind = 'memory' | 'file' | 'upstash'

/**
 * Validate and copy an incoming melody.
 *
 * @throws {InvalidMelodyError} when `name` or `abc` is absent or not a non-empty string.
 */
export function normalizeMelody(input: unknown): Melody {
  const value = (input ?? {}) as Partial<Melody>

  if (typeof value.name !== 'string' || value.name.trim() === '') {
    throw new InvalidMelodyError('name', 'a melody needs a non-empty `name`.')
  }
  if (typeof value.abc !== 'string' || value.abc.trim() === '') {
    throw new InvalidMelodyError('abc', 'a melody needs non-empty `abc` notation.')
  }

  return {
    name: value.name,
    abc: value.abc,
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : new Date().toISOString(),
  }
}

function byName(a: Melody, b: Melody): number {
  return a.name.localeCompare(b.name)
}

/**
 * The default store: a `Map` that lives as long as the process.
 *
 * This is what makes `orpheus serve` runnable with no configuration at all — the
 * case the prototype could not serve.
 */
export function memoryStore(seed: Melody[] = []): MelodyStore {
  const melodies = new Map<string, Melody>()
  for (const melody of seed) {
    const normalized = normalizeMelody(melody)
    melodies.set(normalized.name, normalized)
  }

  return {
    async list(): Promise<Melody[]> {
      return [...melodies.values()].map((m) => ({ ...m })).sort(byName)
    },
    async get(name: string): Promise<Melody | null> {
      const found = melodies.get(name)
      return found ? { ...found } : null
    },
    async save(melody: Melody): Promise<void> {
      const normalized = normalizeMelody(melody)
      melodies.set(normalized.name, normalized)
    },
    async remove(name: string): Promise<void> {
      melodies.delete(name)
    },
  }
}

const MAX_SLUG = 60

/**
 * The on-disk file name for a melody.
 *
 * A melody name is user input; it is never a path. The readable part is a slug
 * of `[a-z0-9-]` only — no separator, no dot run, no drive letter can survive it
 * — and a truncated SHA-256 of the *original* name keeps two melodies that slug
 * identically (`My Tune` and `my/tune`) in two different files. The real name is
 * written inside the JSON, so nothing needs the file name to be reversible.
 *
 * Additive to the absorption contract, exported because it is the security
 * boundary of `fileStore` and a test asserts against it directly.
 */
export function melodyFileName(name: string): string {
  // Taken apart by NFKD, `é` is an `e` and its accent. The accent goes, and the `e` stays in its word.
  return nameOnDisk(name, name.normalize('NFKD').replace(/\p{M}+/gu, ''))
}

/** The name {@link melodyFileName} gave until 0.6.1, where an accent cut the word in two. */
function formerFileName(name: string): string {
  return nameOnDisk(name, name.normalize('NFKD'))
}

function nameOnDisk(name: string, readable: string): string {
  const slug = readable
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_SLUG)
    .toLowerCase()
  const digest = createHash('sha256').update(name).digest('hex').slice(0, 12)
  return `${slug === '' ? 'melody' : slug}-${digest}.json`
}

/** One JSON file per melody, in `dir`. The directory is created on first write. */
export function fileStore(dir: string): MelodyStore {
  const root = resolve(dir)

  function pathFor(name: string, fileName = melodyFileName(name)): string {
    const file = resolve(root, fileName)
    // Defence in depth: `melodyFileName` cannot emit a separator, so this can
    // only fire if that function is ever changed carelessly.
    if (dirname(file) !== root) {
      throw new InvalidMelodyError('name', `melody ${JSON.stringify(name)} resolved outside the data directory.`)
    }
    return file
  }

  async function readMelody(file: string): Promise<Melody | null> {
    let raw: string
    try {
      raw = await readFile(file, 'utf8')
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw new Ava8ServerError(`Could not read ${file}.`, { cause: err })
    }
    try {
      const parsed = JSON.parse(raw) as Partial<Melody>
      if (typeof parsed?.name !== 'string' || typeof parsed?.abc !== 'string') return null
      return { name: parsed.name, abc: parsed.abc, ...(parsed.updatedAt ? { updatedAt: parsed.updatedAt } : {}) }
    } catch {
      // A file somebody else dropped in the directory is not a melody. Skip it
      // rather than failing the whole listing.
      return null
    }
  }

  return {
    async list(): Promise<Melody[]> {
      let entries: string[]
      try {
        entries = await readdir(root)
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') return []
        throw new Ava8ServerError(`Could not list ${root}.`, { cause: err })
      }

      const melodies: Melody[] = []
      for (const entry of entries) {
        if (!entry.endsWith('.json')) continue
        const melody = await readMelody(join(root, entry))
        if (melody) melodies.push(melody)
      }
      return melodies.sort(byName)
    },

    async get(name: string): Promise<Melody | null> {
      return (await readMelody(pathFor(name))) ?? readMelody(pathFor(name, formerFileName(name)))
    },

    async save(melody: Melody): Promise<void> {
      const normalized = normalizeMelody(melody)
      const file = pathFor(normalized.name)
      await mkdir(root, { recursive: true })
      await writeFile(file, `${JSON.stringify(normalized, null, 2)}\n`, 'utf8')
      const former = pathFor(normalized.name, formerFileName(normalized.name))
      if (former !== file) await rm(former, { force: true })
    },

    async remove(name: string): Promise<void> {
      await rm(pathFor(name), { force: true })
      await rm(pathFor(name, formerFileName(name)), { force: true })
    },
  }
}

/** The slice of `@upstash/redis`'s client this store uses. */
export interface UpstashClientLike {
  keys(pattern: string): Promise<string[]>
  get(key: string): Promise<unknown>
  set(key: string, value: unknown): Promise<unknown>
  del(...keys: string[]): Promise<unknown>
}

export interface UpstashStoreOptions {
  url: string
  token: string
  /**
   * Module specifier to import the client from. Default `'@upstash/redis'`.
   * Additive to the contract: it is what lets the absent-dependency path be
   * exercised on a machine that happens to have the dependency installed.
   */
  module?: string
  /** An already-constructed client. When supplied nothing is imported. Additive. */
  client?: UpstashClientLike
}

interface UpstashModule {
  Redis?: new (options: { url: string; token: string }) => UpstashClientLike
}

const MELODY_PREFIX = 'melody:'

/**
 * Upstash Redis, exactly as the prototype used it — `melody:<name>` keys holding
 * `{name, abc}` — but as an **optional** dependency.
 *
 * The client module is imported the first time an operation runs, not when the
 * store is constructed, so `import('@miadi/orpheus')` and `createAva8Server()` both
 * work in a bare node with `@upstash/redis` absent. When it really is absent and
 * really is needed, the failure is a `MissingUpstashError` naming the specifier
 * — not the prototype's `500 Failed to fetch melodies`.
 *
 * @throws {Ava8ServerError} immediately when `url` or `token` is empty. The
 * prototype defaulted both to `""` and discovered the consequence one request later.
 */
export function upstashStore(opts: UpstashStoreOptions): MelodyStore {
  if (typeof opts.url !== 'string' || opts.url.trim() === '') {
    throw new Ava8ServerError('upstashStore needs a non-empty `url`.')
  }
  if (typeof opts.token !== 'string' || opts.token.trim() === '') {
    throw new Ava8ServerError('upstashStore needs a non-empty `token`.')
  }

  const specifier = opts.module ?? '@upstash/redis'
  let clientPromise: Promise<UpstashClientLike> | null = null

  function client(): Promise<UpstashClientLike> {
    if (opts.client) return Promise.resolve(opts.client)
    if (clientPromise) return clientPromise

    clientPromise = (async () => {
      let loaded: UpstashModule
      try {
        loaded = (await import(specifier)) as UpstashModule
      } catch (err) {
        throw new MissingUpstashError(specifier, `\`import("${specifier}")\` failed.`, { cause: err })
      }
      const Redis = loaded.Redis
      if (typeof Redis !== 'function') {
        throw new MissingUpstashError(specifier, `\`${specifier}\` exports no \`Redis\` constructor.`)
      }
      return new Redis({ url: opts.url, token: opts.token })
    })().catch((err: unknown) => {
      // A failed load must not poison the store: a later call retries.
      clientPromise = null
      throw err
    })

    return clientPromise
  }

  function toMelody(value: unknown): Melody | null {
    const raw = typeof value === 'string' ? safeParse(value) : value
    const melody = raw as Partial<Melody> | null
    if (!melody || typeof melody.name !== 'string' || typeof melody.abc !== 'string') return null
    return { name: melody.name, abc: melody.abc, ...(melody.updatedAt ? { updatedAt: melody.updatedAt } : {}) }
  }

  return {
    async list(): Promise<Melody[]> {
      const redis = await client()
      const keys = await redis.keys(`${MELODY_PREFIX}*`)
      const melodies: Melody[] = []
      for (const key of keys) {
        const melody = toMelody(await redis.get(key))
        if (melody) melodies.push(melody)
      }
      return melodies.sort(byName)
    },

    async get(name: string): Promise<Melody | null> {
      const redis = await client()
      return toMelody(await redis.get(`${MELODY_PREFIX}${name}`))
    },

    async save(melody: Melody): Promise<void> {
      const normalized = normalizeMelody(melody)
      const redis = await client()
      await redis.set(`${MELODY_PREFIX}${normalized.name}`, normalized)
    },

    async remove(name: string): Promise<void> {
      const redis = await client()
      await redis.del(`${MELODY_PREFIX}${name}`)
    },
  }
}

function safeParse(value: string): unknown {
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}
