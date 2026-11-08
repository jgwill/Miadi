'use strict'

/**
 * miadi-redis-http — the Upstash REST dialect, spoken over miadi-redis.
 *
 * Why this exists
 * ---------------
 * 93 files in this repository import `@upstash/redis` and speak its HTTP
 * dialect. Rewriting them to a TCP client would be a 93-file change touching
 * every stateful path in the app. Answering the dialect instead makes the
 * move to a self-hosted Redis an environment-variable change.
 *
 * The protocol, as read from @upstash/redis 1.38.3
 * ------------------------------------------------
 *   POST /                 body ["SET","k","v"]            -> {"result":...}
 *   POST /pipeline         body [["SET","k","v"],["GET","k"]] -> [{"result"|"error"}...]
 *   POST /multi-exec       same body, wrapped in MULTI/EXEC
 *   GET|POST /set/k/v      path-style, one command
 *   Authorization: Bearer <token>   on every route except /health
 *
 * Replies are the raw Redis reply shapes, not friendly objects: HGETALL is a
 * flat array, SCAN is [cursor, [keys]]. The client does its own assembly, so
 * this gateway must pass RESP through rather than prettify it.
 *
 * Encoding: the client defaults to `responseEncoding: "base64"` and sends
 * `Upstash-Encoding: base64`. When that header is present every string in the
 * reply must be base64, applied consistently — a value that merely looks like
 * base64 would otherwise be decoded by accident. Replies are read as Buffers
 * so binary values survive the trip.
 */

const http = require('node:http')
const Redis = require('ioredis')

const PORT = Number(process.env.PORT || 8080)
const TOKEN = process.env.SRH_TOKEN || ''
const CONNECTION_STRING = process.env.SRH_CONNECTION_STRING || ''
// 10 MB is Upstash's own request cap, measured against the live endpoint. Being
// more permissive would let payloads through here that fail in production.
const MAX_BODY_BYTES = Number(process.env.SRH_MAX_BODY_BYTES || 10 * 1024 * 1024)
// Bounds an outage: ioredis queues commands while Redis is down, which makes a
// brief restart invisible to callers but would otherwise hang them forever.
const COMMAND_TIMEOUT_MS = Number(process.env.SRH_COMMAND_TIMEOUT_MS || 30000)

if (!TOKEN) {
  console.error('miadi-redis-http: SRH_TOKEN is required')
  process.exit(1)
}
if (!CONNECTION_STRING) {
  console.error('miadi-redis-http: SRH_CONNECTION_STRING is required')
  process.exit(1)
}

// ioredis prettifies some replies: HGETALL comes back as an object rather than
// the flat array real Redis returns. That breaks the contract twice over —
// @upstash/redis assembles the object itself, and its decoder turns any
// non-array object into null, so a prettified reply reaches the app as null.
// This gateway has to be a raw RESP bridge, so every reply transformer is
// neutralised. Enumerated at runtime rather than hardcoded, so a transformer
// added by a future ioredis cannot quietly reintroduce the bug.
const neutralised = Object.keys(Redis.Command?._transformer?.reply ?? {})
for (const name of neutralised) {
  Redis.Command.setReplyTransformer(name, (reply) => reply)
}

const redis = new Redis(CONNECTION_STRING, {
  maxRetriesPerRequest: null,
  commandTimeout: COMMAND_TIMEOUT_MS,
  enableOfflineQueue: true,
  lazyConnect: false,
  retryStrategy: (times) => Math.min(times * 200, 5000),
})

let redisReady = false
redis.on('ready', () => { redisReady = true; console.log('miadi-redis-http: redis ready') })
redis.on('end', () => { redisReady = false; console.warn('miadi-redis-http: redis connection ended') })
redis.on('error', (err) => { console.error('miadi-redis-http: redis error:', err.message) })

/** Recursively base64 every string/Buffer leaf, leaving numbers and null alone. */
function encodeBase64(value) {
  if (value === null || value === undefined) return null
  if (Buffer.isBuffer(value)) return value.toString('base64')
  if (typeof value === 'string') return Buffer.from(value, 'utf8').toString('base64')
  if (Array.isArray(value)) return value.map(encodeBase64)
  return value
}

/** Recursively render Buffers as UTF-8, for clients that did not ask for base64. */
function encodePlain(value) {
  if (value === null || value === undefined) return null
  if (Buffer.isBuffer(value)) return value.toString('utf8')
  if (Array.isArray(value)) return value.map(encodePlain)
  return value
}

function makeEncoder(req) {
  const header = String(req.headers['upstash-encoding'] || '').toLowerCase()
  return header === 'base64' ? encodeBase64 : encodePlain
}

/** Marks an error as a protocol-level rejection, reported as Upstash reports it. */
class ProtocolError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

/**
 * Upstash rejects null and undefined arguments server-side, before anything
 * reaches Redis, and rejects the whole request rather than the one command —
 * verified against the live endpoint on 2026-09-02:
 *
 *   POST /            ["SET","k",null]   400 ERR null args are not supported
 *   POST /pipeline    [...,[...,null]]   400 ERR null args are not supported
 *   POST /multi-exec  [...,[...,null]]   400 ERR null args are not supported
 *                                            at index 1, discarding transaction
 *
 * and in every case nothing was written. Coercing null to "" instead — which
 * this gateway did until a review caught it — turns a loud failure into a
 * silent empty write into the app's real state. Validation therefore runs over
 * the entire request before a single command executes.
 */
function assertNoNullArgs(parts, transactionIndex) {
  for (const arg of parts) {
    if (arg === null || arg === undefined) {
      throw new ProtocolError(
        transactionIndex === undefined
          ? 'ERR null args are not supported'
          : `ERR null args are not supported at index ${transactionIndex}, discarding transaction`
      )
    }
  }
}

/** Redis arguments must be strings, numbers or Buffers; objects are JSON. */
function normalizeArg(arg) {
  if (typeof arg === 'string' || typeof arg === 'number' || Buffer.isBuffer(arg)) return arg
  if (typeof arg === 'boolean') return arg ? '1' : '0'
  return JSON.stringify(arg)
}

async function runCommand(parts) {
  if (!Array.isArray(parts) || parts.length === 0) {
    throw new ProtocolError('ERR empty command')
  }
  assertNoNullArgs(parts)
  const [command, ...args] = parts
  return redis.callBuffer(String(command), args.map(normalizeArg))
}

async function runPipeline(commands, transactional) {
  if (!Array.isArray(commands) || commands.some((c) => !Array.isArray(c))) {
    throw new ProtocolError('ERR pipeline body must be an array of command arrays')
  }
  if (commands.length === 0) return []

  // Validate every command before executing any of them, so a bad argument
  // late in the batch cannot leave the earlier writes committed.
  commands.forEach((parts, index) => {
    if (parts.length === 0) throw new ProtocolError('ERR empty command')
    assertNoNullArgs(parts, transactional ? index : undefined)
  })

  const pipeline = transactional ? redis.multi() : redis.pipeline()
  for (const parts of commands) {
    const [command, ...args] = parts
    pipeline.callBuffer(String(command), args.map(normalizeArg))
  }
  // ioredis resolves to [[err, reply], ...] and, with `multi`, rejects the
  // whole call only on a MULTI-level failure — per-command errors still
  // arrive in the tuples, which is the shape Upstash reports too.
  const settled = await pipeline.exec()
  return settled.map(([err, reply]) => (err ? { error: err.message } : { ok: reply }))
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length'] || 0)
    const chunks = []
    let size = 0
    let oversize = null

    const tooLarge = (actual) => new ProtocolError(
      `ERR max request size exceeded. Limit: ${MAX_BODY_BYTES} bytes, Actual: ${actual} bytes`,
      413,
    )

    if (declared > MAX_BODY_BYTES) oversize = tooLarge(declared)

    // An oversized body keeps draining rather than destroying the socket. The
    // earlier version destroyed it mid-write, so the caller saw EPIPE instead
    // of the 413 that explains what happened.
    req.on('data', (chunk) => {
      if (oversize) return
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        oversize = tooLarge(size)
        chunks.length = 0
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => (oversize ? reject(oversize) : resolve(Buffer.concat(chunks))))
    req.on('error', (err) => reject(oversize ?? err))
  })
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
  })
  res.end(body)
}

const server = http.createServer(async (req, res) => {
  let url
  try {
    url = new URL(req.url, 'http://localhost')
  } catch {
    sendJson(res, 400, { error: 'ERR malformed request url' })
    return
  }
  const segments = url.pathname.split('/').filter(Boolean).map(decodeURIComponent)

  // Unauthenticated liveness probe. Reports the upstream link so an unhealthy
  // Redis surfaces here rather than as opaque request failures.
  if (segments.length === 1 && segments[0] === 'health') {
    sendJson(res, redisReady ? 200 : 503, {
      status: redisReady ? 'ok' : 'redis-unavailable',
      redis: redis.status,
    })
    return
  }

  const auth = req.headers.authorization || ''
  const presented = auth.startsWith('Bearer ') ? auth.slice(7) : url.searchParams.get('_token') || ''
  if (presented !== TOKEN) {
    sendJson(res, 401, { error: 'Unauthorized' })
    return
  }

  const encode = makeEncoder(req)

  let raw
  try {
    raw = await readBody(req)
  } catch (err) {
    sendJson(res, err.status ?? 400, { error: err.message })
    return
  }

  let parsed
  if (raw.length > 0) {
    try {
      parsed = JSON.parse(raw.toString('utf8'))
    } catch {
      parsed = raw.toString('utf8') // a raw body is a legal single argument
    }
  }

  try {
    const route = segments[0]

    if (route === 'pipeline' || route === 'multi-exec') {
      const results = await runPipeline(parsed, route === 'multi-exec')
      sendJson(res, 200, results.map((entry) =>
        'error' in entry ? { error: entry.error } : { result: encode(entry.ok) }
      ))
      return
    }

    // Path-style: /set/key/value, with any request body appended as the final
    // argument so large values need not be URL-encoded.
    if (segments.length > 0) {
      const parts = [...segments]
      if (parsed !== undefined) {
        parts.push(typeof parsed === 'string' ? parsed : JSON.stringify(parsed))
      }
      sendJson(res, 200, { result: encode(await runCommand(parts)) })
      return
    }

    // Body-style: POST / with ["SET","key","value"]. A body of arrays is an
    // unlabelled pipeline, which the client sends for some batched calls.
    if (Array.isArray(parsed) && parsed.every((entry) => Array.isArray(entry))) {
      const results = await runPipeline(parsed, false)
      sendJson(res, 200, results.map((entry) =>
        'error' in entry ? { error: entry.error } : { result: encode(entry.ok) }
      ))
      return
    }

    sendJson(res, 200, { result: encode(await runCommand(parsed)) })
  } catch (err) {
    sendJson(res, err.status ?? 400, { error: err.message || String(err) })
  }
})

server.headersTimeout = 65000
// Finite, and generous enough for a large pipeline body. Zero, which this had,
// leaves a stalled connection open forever.
server.requestTimeout = 300000

server.listen(PORT, '0.0.0.0', () => {
  console.log(`miadi-redis-http: listening on ${PORT}`)
  console.log(`miadi-redis-http: raw replies, transformers off: ${neutralised.join(', ') || 'none'}`)
})

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    console.log(`miadi-redis-http: ${signal}, shutting down`)
    server.close(() => redis.quit().finally(() => process.exit(0)))
  })
}
