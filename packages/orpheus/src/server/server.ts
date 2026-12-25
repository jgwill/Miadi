import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'

import { glyphs } from '@miadi/orpheus-core'

import { Ava8ServerError, InvalidMelodyError } from './errors.js'
import { playerPage } from './page.js'
import { seedIfEmpty } from './seed.js'
import { fileStore, memoryStore, upstashStore, type MelodyStore, type MelodyStoreKind } from './store.js'

/** The port `orpheus serve` uses when none is given. */
export const defaultAva8Port = 8480

/** Loopback by default: a symphony server is a workstation tool, not a public endpoint. */
export const defaultAva8Host = '127.0.0.1'

/** 1 MiB. An ABC tune is a few hundred bytes; this is three orders of magnitude of headroom. */
const MAX_BODY_BYTES = 1024 * 1024

export interface Ava8ServerOptions {
  /** Port for `listen()` when it is called without one. Default `8480`. */
  port?: number
  /** Interface to bind. Default `127.0.0.1`. */
  host?: string
  /** Directory for `fileStore`. Ignored when Upstash credentials are present. */
  dataDir?: string
  /** Bring your own store; store selection is skipped entirely. */
  store?: MelodyStore
  /** What `GET /api/health` reports for an injected `store`. Default `'memory'`. */
  storeKind?: MelodyStoreKind
  /** Environment consulted for Upstash credentials. Default `process.env`. */
  env?: Record<string, string | undefined>
  /** Seed the glyph cosmology into an empty store on the first listing. Default `true`. */
  seed?: boolean
  /** Where the boot line goes. `null` silences it. Default `null`. */
  logger?: ((message: string) => void) | null
}

export interface Ava8Server {
  /** The store the routes read and write. */
  readonly store: MelodyStore
  /** Which implementation was selected — the value `GET /api/health` reports. */
  readonly storeKind: MelodyStoreKind
  /** The underlying node server, for anyone who needs the raw handle. */
  readonly server: Server
  readonly host: string
  /** The bound port once listening, `null` before. */
  readonly port: number | null
  /** `http://host:port` once listening, `null` before. */
  readonly url: string | null
  /** Bind. Resolves once the socket is accepting. Pass `0` for an ephemeral port. */
  listen(port?: number): Promise<Ava8Server>
  /** Stop accepting, drop keep-alive sockets, resolve when closed. */
  close(): Promise<void>
  /** The request handler, usable inside another node server. */
  handle(req: IncomingMessage, res: ServerResponse): void
}

interface ResolvedStore {
  store: MelodyStore
  kind: MelodyStoreKind
}

/**
 * Choose a store.
 *
 * Upstash when both env vars are non-empty, else `fileStore` when a data
 * directory was given, else `memoryStore`. The prototype had no such ladder:
 * `app/api/melodies/route.ts` constructed a Redis client unconditionally with
 * `|| ""` fallbacks, so the only configuration that worked was the one with
 * credentials.
 */
export function resolveMelodyStore(opts: Ava8ServerOptions = {}): ResolvedStore {
  if (opts.store) {
    return { store: opts.store, kind: opts.storeKind ?? 'memory' }
  }

  const env = opts.env ?? process.env
  const url = (env['MELO_UPSTASH_REDIS_REST_URL'] ?? '').trim()
  const token = (env['MELO_UPSTASH_REDIS_REST_TOKEN'] ?? '').trim()
  if (url !== '' && token !== '') {
    return { store: upstashStore({ url, token }), kind: 'upstash' }
  }

  if (opts.dataDir) {
    return { store: fileStore(opts.dataDir), kind: 'file' }
  }

  return { store: memoryStore(), kind: 'memory' }
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(payload),
    'cache-control': 'no-store',
  })
  res.end(payload)
}

function sendHtml(res: ServerResponse, status: number, html: string): void {
  res.writeHead(status, {
    'content-type': 'text/html; charset=utf-8',
    'content-length': Buffer.byteLength(html),
  })
  res.end(html)
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  let size = 0

  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string)
    size += buffer.byteLength
    if (size > MAX_BODY_BYTES) {
      throw new Ava8ServerError(`Request body larger than ${MAX_BODY_BYTES} bytes.`)
    }
    chunks.push(buffer)
  }

  const raw = Buffer.concat(chunks).toString('utf8')
  if (raw.trim() === '') return {}
  try {
    return JSON.parse(raw)
  } catch (err) {
    throw new InvalidMelodyError('body', 'the request body is not valid JSON.')
  }
}

/**
 * A standalone symphony server on plain node `http`.
 *
 * No Next.js, no express, no build step in the consumer's working directory —
 * `chaosophia start` needed all three. Every route the prototype's
 * `app/api/melodies/route.ts` served is here, plus the glyph cosmology, a health
 * probe and a player page.
 */
export function createAva8Server(opts: Ava8ServerOptions = {}): Ava8Server {
  const { store, kind } = resolveMelodyStore(opts)
  const host = opts.host ?? defaultAva8Host
  const shouldSeed = opts.seed !== false
  const log = opts.logger ?? null

  let port: number | null = null

  async function handleMelodies(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (req.method === 'GET') {
      if (shouldSeed) await seedIfEmpty(store)
      sendJson(res, 200, await store.list())
      return
    }

    if (req.method === 'POST') {
      const body = (await readJsonBody(req)) as { name?: unknown; abc?: unknown }
      const name = typeof body?.name === 'string' ? body.name : ''
      const abc = typeof body?.abc === 'string' ? body.abc : ''
      if (name.trim() === '' || abc.trim() === '') {
        // The prototype's exact message and status for this case.
        sendJson(res, 400, { error: 'Name and ABC notation are required' })
        return
      }
      await store.save({ name, abc })
      sendJson(res, 200, { success: true, name })
      return
    }

    res.setHeader('allow', 'GET, POST')
    sendJson(res, 405, { error: `${req.method ?? 'unknown'} is not allowed on /api/melodies` })
  }

  async function route(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? host}`)
    const path = url.pathname.replace(/\/+$/, '') || '/'
    const method = req.method ?? 'GET'

    if (path === '/api/melodies') {
      await handleMelodies(req, res)
      return
    }

    if (path === '/api/glyphs' && method === 'GET') {
      sendJson(res, 200, glyphs())
      return
    }

    if (path === '/api/health' && method === 'GET') {
      sendJson(res, 200, { ok: true, store: kind, glyphs: Object.keys(glyphs()).length })
      return
    }

    if (path === '/' && (method === 'GET' || method === 'HEAD')) {
      sendHtml(res, 200, playerPage())
      return
    }

    if (path === '/favicon.ico') {
      res.writeHead(204).end()
      return
    }

    sendJson(res, 404, { error: `No route for ${method} ${path}` })
  }

  function handle(req: IncomingMessage, res: ServerResponse): void {
    route(req, res).catch((err: unknown) => {
      if (res.headersSent) {
        res.end()
        return
      }
      if (err instanceof InvalidMelodyError) {
        sendJson(res, 400, { error: err.message, field: err.field })
        return
      }
      // Anything genuinely unexpected still says what it was, rather than the
      // prototype's blanket "Failed to fetch melodies".
      const message = err instanceof Error ? err.message : String(err)
      sendJson(res, 500, { error: message })
    })
  }

  const server = createServer(handle)

  const instance: Ava8Server = {
    store,
    storeKind: kind,
    server,
    host,
    get port(): number | null {
      return port
    },
    get url(): string | null {
      return port === null ? null : `http://${host}:${port}`
    },

    listen(requested?: number): Promise<Ava8Server> {
      return new Promise<Ava8Server>((resolvePromise, reject) => {
        const onError = (err: Error): void => {
          server.off('listening', onListening)
          reject(err)
        }
        const onListening = (): void => {
          server.off('error', onError)
          const address = server.address() as AddressInfo | string | null
          port = typeof address === 'object' && address !== null ? address.port : (requested ?? opts.port ?? defaultAva8Port)
          log?.(`orpheus serve — ${instance.url} (store: ${kind})`)
          resolvePromise(instance)
        }
        server.once('error', onError)
        server.once('listening', onListening)
        server.listen(requested ?? opts.port ?? defaultAva8Port, host)
      })
    },

    close(): Promise<void> {
      return new Promise<void>((resolvePromise, reject) => {
        if (!server.listening) {
          port = null
          resolvePromise()
          return
        }
        // Keep-alive sockets would otherwise hold the event loop open and a test
        // process would never exit.
        server.closeAllConnections?.()
        server.close((err) => {
          port = null
          if (err) reject(err)
          else resolvePromise()
        })
      })
    },

    handle,
  }

  return instance
}
