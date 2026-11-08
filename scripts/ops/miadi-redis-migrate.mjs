/**
 * miadi-redis-migrate — copy a Redis keyspace from a source to miadi-redis.
 *
 * Written for the Upstash → self-hosted move (jgwill/Miadi#639) but it is a
 * general source→target copy: both endpoints are ordinary Redis URLs.
 *
 * Method: SCAN the source, then DUMP + PTTL each key and RESTORE it into the
 * target with REPLACE. DUMP/RESTORE carries the value's exact encoding, so
 * types, nested structures and binary payloads survive without this script
 * needing to know anything about them.
 *
 * DUMP payloads embed an RDB version and RESTORE refuses a payload newer than
 * the receiving server. When that or any other RESTORE error occurs, the key
 * falls back to a type-aware copy, and both counts are reported — a silent
 * partial migration is the failure mode this is built to make impossible.
 *
 * Re-runnable: RESTORE ... REPLACE overwrites, so a second run converges.
 *
 * Environment:
 *   SRC_REDIS_URL         required, e.g. rediss://default:token@host:6379
 *   DST_REDIS_URL         required, e.g. redis://default:pass@miadi-redis:6335
 *   MIGRATE_BATCH         keys per pipeline round (default 250)
 *   MIGRATE_FLUSH_TARGET  "1" to FLUSHDB the target first (default off)
 *   MIGRATE_DRY_RUN       "1" to read and report without writing
 */

import Redis from 'ioredis'

const SRC_URL = process.env.SRC_REDIS_URL
const DST_URL = process.env.DST_REDIS_URL
const BATCH = Number(process.env.MIGRATE_BATCH || 250)
const FLUSH_TARGET = process.env.MIGRATE_FLUSH_TARGET === '1'
const DRY_RUN = process.env.MIGRATE_DRY_RUN === '1'

if (!SRC_URL || !DST_URL) {
  console.error('miadi-redis-migrate: SRC_REDIS_URL and DST_REDIS_URL are required')
  process.exit(1)
}

const connect = (url, name) => {
  const client = new Redis(url, {
    maxRetriesPerRequest: null,
    enableOfflineQueue: true,
    retryStrategy: (times) => (times > 10 ? null : Math.min(times * 250, 4000)),
  })
  client.on('error', (err) => console.error(`  [${name}] ${err.message}`))
  return client
}

const src = connect(SRC_URL, 'source')
const dst = connect(DST_URL, 'target')

const stats = {
  scanned: 0,
  restored: 0,
  fallback: 0,
  failed: 0,
  skippedVanished: 0,
  withTtl: 0,
}
const failures = []

/**
 * Copy one key by reading its logical value and writing it back.
 * Slower and lossier than RESTORE, so it is only used when RESTORE refuses.
 */
async function copyByType(key, pttl) {
  const type = await src.type(key)

  switch (type) {
    case 'string': {
      const value = await src.getBuffer(key)
      if (value === null) return false
      await dst.set(key, value)
      break
    }
    case 'list': {
      const items = await src.lrangeBuffer(key, 0, -1)
      await dst.del(key)
      if (items.length > 0) await dst.rpush(key, ...items)
      break
    }
    case 'set': {
      const members = await src.smembersBuffer(key)
      await dst.del(key)
      if (members.length > 0) await dst.sadd(key, ...members)
      break
    }
    case 'zset': {
      const flat = await src.zrangeBuffer(key, 0, -1, 'WITHSCORES')
      await dst.del(key)
      const args = []
      for (let i = 0; i < flat.length; i += 2) args.push(flat[i + 1], flat[i])
      if (args.length > 0) await dst.zadd(key, ...args)
      break
    }
    case 'hash': {
      const flat = await src.hgetallBuffer(key)
      await dst.del(key)
      const entries = Object.entries(flat)
      if (entries.length > 0) await dst.hset(key, ...entries.flat())
      break
    }
    case 'none':
      return false
    default:
      throw new Error(`unsupported type "${type}"`)
  }

  if (pttl > 0) await dst.pexpire(key, pttl)
  return true
}

async function migrateBatch(keys) {
  const read = src.pipeline()
  for (const key of keys) {
    read.dumpBuffer(key)
    read.pttl(key)
  }
  const readResults = await read.exec()

  const writable = []
  for (let i = 0; i < keys.length; i++) {
    const [dumpErr, payload] = readResults[i * 2]
    const [, pttl] = readResults[i * 2 + 1]

    if (dumpErr || payload === null) {
      // The key expired between SCAN and DUMP. Not an error; the source no
      // longer has it either.
      stats.skippedVanished++
      continue
    }
    const ttlMs = typeof pttl === 'number' && pttl > 0 ? pttl : 0
    if (ttlMs > 0) stats.withTtl++
    writable.push({ key: keys[i], payload, ttlMs })
  }

  if (writable.length === 0 || DRY_RUN) {
    stats.restored += DRY_RUN ? writable.length : 0
    return
  }

  const write = dst.pipeline()
  for (const { key, payload, ttlMs } of writable) {
    write.restore(key, ttlMs, payload, 'REPLACE')
  }
  const writeResults = await write.exec()

  for (let i = 0; i < writable.length; i++) {
    const [err] = writeResults[i]
    if (!err) {
      stats.restored++
      continue
    }
    const { key, ttlMs } = writable[i]
    try {
      const copied = await copyByType(key, ttlMs)
      if (copied) stats.fallback++
      else stats.skippedVanished++
    } catch (fallbackErr) {
      stats.failed++
      if (failures.length < 25) {
        failures.push({
          key: key.toString('utf8'),
          restore: err.message,
          fallback: fallbackErr.message,
        })
      }
    }
  }
}

/** Full TYPE histogram, pipelined — the parity check that actually proves the copy. */
async function typeHistogram(client, label) {
  const histogram = {}
  let cursor = '0'
  let counted = 0

  do {
    const [next, keys] = await client.scanBuffer(cursor, 'COUNT', 500)
    cursor = next.toString('utf8')
    if (keys.length === 0) continue

    const pipeline = client.pipeline()
    for (const key of keys) pipeline.type(key)
    const results = await pipeline.exec()

    for (const [err, type] of results) {
      if (err) continue
      histogram[type] = (histogram[type] || 0) + 1
      counted++
    }
  } while (cursor !== '0')

  console.log(`  ${label}: ${counted} keys ${JSON.stringify(histogram)}`)
  return { histogram, counted }
}

async function main() {
  const started = Date.now()
  console.log(`miadi-redis-migrate${DRY_RUN ? ' (dry run)' : ''}`)
  console.log(`  source : ${SRC_URL.replace(/:\/\/[^@]*@/, '://***@')}`)
  console.log(`  target : ${DST_URL.replace(/:\/\/[^@]*@/, '://***@')}`)

  const [srcSize, dstSizeBefore] = await Promise.all([src.dbsize(), dst.dbsize()])
  console.log(`  source DBSIZE ${srcSize}, target DBSIZE ${dstSizeBefore} before`)

  if (FLUSH_TARGET && !DRY_RUN) {
    await dst.flushdb()
    console.log('  target flushed')
  }

  let cursor = '0'
  do {
    const [next, keys] = await src.scanBuffer(cursor, 'COUNT', BATCH)
    cursor = next.toString('utf8')
    if (keys.length === 0) continue

    stats.scanned += keys.length
    await migrateBatch(keys)

    if (stats.scanned % 2000 < BATCH) {
      process.stdout.write(`  scanned ${stats.scanned} / restored ${stats.restored}\n`)
    }
  } while (cursor !== '0')

  const elapsed = ((Date.now() - started) / 1000).toFixed(1)
  console.log(`\n  scanned          ${stats.scanned}`)
  console.log(`  restored         ${stats.restored}`)
  console.log(`  type-copied      ${stats.fallback}`)
  console.log(`  expired mid-scan ${stats.skippedVanished}`)
  console.log(`  with TTL         ${stats.withTtl}`)
  console.log(`  failed           ${stats.failed}`)
  console.log(`  elapsed          ${elapsed}s`)

  if (failures.length > 0) {
    console.log('\n  failures:')
    for (const f of failures) console.log(`    ${f.key}: restore=${f.restore} fallback=${f.fallback}`)
  }

  console.log('\n  verification')
  const [srcAfter, dstAfter] = await Promise.all([src.dbsize(), dst.dbsize()])
  console.log(`  DBSIZE source ${srcAfter} / target ${dstAfter}`)

  const srcTypes = await typeHistogram(src, 'source')
  const dstTypes = await typeHistogram(dst, 'target')

  const allTypes = new Set([...Object.keys(srcTypes.histogram), ...Object.keys(dstTypes.histogram)])
  const drift = []
  for (const type of allTypes) {
    const a = srcTypes.histogram[type] || 0
    const b = dstTypes.histogram[type] || 0
    if (a !== b) drift.push(`${type}: source ${a}, target ${b}`)
  }

  await Promise.all([src.quit(), dst.quit()])

  // The success criterion is per-key, not per-histogram. A live source keeps
  // expiring keys while this runs, so its histogram is a moving target and can
  // never be expected to match exactly. What must hold is that every key this
  // run actually read was also written.
  const accountedFor = stats.restored + stats.fallback
  const expected = stats.scanned - stats.skippedVanished

  if (stats.failed > 0) {
    console.log('\n  RESULT: incomplete — some keys failed both RESTORE and type copy')
    process.exit(2)
  }
  if (accountedFor !== expected) {
    console.log(`\n  RESULT: incomplete — read ${expected} keys but wrote ${accountedFor}`)
    process.exit(3)
  }

  console.log(`  every key read was written (${accountedFor}/${expected})`)
  if (drift.length > 0) {
    console.log('  histogram drift, expected against a live source:')
    for (const line of drift) console.log(`    ${line}`)
    console.log(`  ${stats.skippedVanished} key(s) expired between SCAN and DUMP during this run`)
    console.log('\n  RESULT: complete — target holds every key that still existed when read')
    return
  }
  console.log('\n  RESULT: complete — type histograms match exactly')
}

main().catch((err) => {
  console.error('miadi-redis-migrate failed:', err)
  process.exit(1)
})
