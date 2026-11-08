/**
 * miadi-redis-parity-check — prove the local stack answers @upstash/redis the
 * same way Upstash does.
 *
 * The migration (jgwill/Miadi#639) leaves 93 files calling @upstash/redis
 * untouched and swaps the endpoint underneath them. That is only safe if the
 * local gateway's replies are indistinguishable from Upstash's *through the
 * real client*, including its base64 response encoding and its per-command
 * deserialization. So this runs the same battery against both endpoints with
 * the actual client the app uses, and compares.
 *
 * Scratch keys are written under a unique prefix on both sides and deleted
 * afterwards.
 *
 * Environment:
 *   UPSTASH_LEGACY_REST_URL / UPSTASH_LEGACY_REST_TOKEN   reference endpoint
 *   MIADI_LOCAL_REST_URL    / MIADI_LOCAL_REST_TOKEN      endpoint under test
 *
 * Usage: node scripts/ops/miadi-redis-parity-check.mjs
 */

import { Redis } from '@upstash/redis'

const reference = {
  url: process.env.UPSTASH_LEGACY_REST_URL,
  token: process.env.UPSTASH_LEGACY_REST_TOKEN,
}
const candidate = {
  url: process.env.MIADI_LOCAL_REST_URL,
  token: process.env.MIADI_LOCAL_REST_TOKEN,
}

for (const [name, cfg] of [['reference', reference], ['candidate', candidate]]) {
  if (!cfg.url || !cfg.token) {
    console.error(`miadi-redis-parity-check: ${name} url/token missing`)
    process.exit(1)
  }
}

const upstash = new Redis(reference)
const local = new Redis(candidate)

const PREFIX = `parity:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`
const k = (name) => `${PREFIX}:${name}`

/**
 * Each case runs against one client and returns whatever it returns.
 * Anything order-unstable is sorted inside the case so a false mismatch
 * cannot come from Redis's own ordering freedom.
 */
const cases = [
  ['ping', (r) => r.ping()],
  ['set + get string', async (r) => { await r.set(k('s'), 'hello world'); return r.get(k('s')) }],
  ['set + get object', async (r) => { await r.set(k('o'), { a: 1, b: [2, 3], c: 'x' }); return r.get(k('o')) }],
  ['set + get number', async (r) => { await r.set(k('n'), 42); return r.get(k('n')) }],
  ['set + get empty string', async (r) => { await r.set(k('e'), ''); return r.get(k('e')) }],
  ['set + get unicode', async (r) => { await r.set(k('u'), '🧠 ceremony — étoile'); return r.get(k('u')) }],
  ['get missing key', (r) => r.get(k('missing'))],
  ['exists', (r) => r.exists(k('s'), k('missing'))],
  ['type', (r) => r.type(k('s'))],
  ['setnx on existing', (r) => r.setnx(k('s'), 'other')],
  ['incr', async (r) => { await r.del(k('ctr')); await r.incr(k('ctr')); return r.incr(k('ctr')) }],
  ['mget', (r) => r.mget(k('s'), k('n'), k('missing'))],
  ['setex + ttl bucket', async (r) => {
    await r.setex(k('x'), 100, 'v')
    const ttl = await r.ttl(k('x'))
    return ttl > 90 && ttl <= 100
  }],
  ['expire + persist', async (r) => {
    await r.set(k('p'), 'v'); await r.expire(k('p'), 100); await r.persist(k('p'))
    return r.ttl(k('p'))
  }],
  ['rename', async (r) => {
    await r.set(k('r1'), 'moved'); await r.rename(k('r1'), k('r2'))
    return [await r.get(k('r2')), await r.exists(k('r1'))]
  }],
  ['lpush + lrange', async (r) => {
    await r.del(k('l')); await r.lpush(k('l'), 'a', 'b', 'c')
    return r.lrange(k('l'), 0, -1)
  }],
  ['rpush + llen + lpop', async (r) => {
    await r.del(k('l2')); await r.rpush(k('l2'), '1', '2', '3')
    return [await r.llen(k('l2')), await r.lpop(k('l2'))]
  }],
  ['ltrim', async (r) => {
    await r.del(k('l3')); await r.rpush(k('l3'), 'a', 'b', 'c', 'd')
    await r.ltrim(k('l3'), 0, 1); return r.lrange(k('l3'), 0, -1)
  }],
  ['lrem', async (r) => {
    await r.del(k('l4')); await r.rpush(k('l4'), 'a', 'b', 'a')
    await r.lrem(k('l4'), 1, 'a'); return r.lrange(k('l4'), 0, -1)
  }],
  ['list of objects', async (r) => {
    await r.del(k('l5')); await r.rpush(k('l5'), { id: 1 }, { id: 2 })
    return r.lrange(k('l5'), 0, -1)
  }],
  ['hset + hgetall', async (r) => {
    await r.del(k('h')); await r.hset(k('h'), { field: 'value', num: 7 })
    return r.hgetall(k('h'))
  }],
  ['hget + hincrby', async (r) => {
    await r.del(k('h2')); await r.hset(k('h2'), { n: 1 })
    await r.hincrby(k('h2'), 'n', 5); return r.hget(k('h2'), 'n')
  }],
  ['hgetall on missing', (r) => r.hgetall(k('missing'))],
  ['sadd + smembers', async (r) => {
    await r.del(k('set')); await r.sadd(k('set'), 'x', 'y', 'z')
    const members = await r.smembers(k('set')); return members.sort()
  }],
  ['srem', async (r) => {
    await r.del(k('set2')); await r.sadd(k('set2'), 'x', 'y')
    await r.srem(k('set2'), 'x'); return r.smembers(k('set2'))
  }],
  ['zadd + zrange', async (r) => {
    await r.del(k('z'))
    await r.zadd(k('z'), { score: 1, member: 'one' }, { score: 2, member: 'two' })
    return r.zrange(k('z'), 0, -1)
  }],
  ['zrange withScores', async (r) => r.zrange(k('z'), 0, -1, { withScores: true })],
  ['zscore + zrem', async (r) => {
    const score = await r.zscore(k('z'), 'two')
    await r.zrem(k('z'), 'two')
    return [score, await r.zrange(k('z'), 0, -1)]
  }],
  ['zrangebyscore', async (r) => {
    await r.del(k('z2'))
    await r.zadd(k('z2'), { score: 5, member: 'a' }, { score: 15, member: 'b' })
    return r.zrange(k('z2'), 0, 10, { byScore: true })
  }],
  ['keys glob', async (r) => {
    const keys = await r.keys(`${PREFIX}:l*`)
    return keys.sort()
  }],
  ['scan match', async (r) => {
    const found = []
    let cursor = '0'
    do {
      const [next, batch] = await r.scan(cursor, { match: `${PREFIX}:h*`, count: 100 })
      cursor = String(next)
      found.push(...batch)
    } while (cursor !== '0')
    return found.sort()
  }],
  ['pipeline', async (r) => {
    const p = r.pipeline()
    p.set(k('pl'), 'one')
    p.get(k('pl'))
    p.incr(k('plc'))
    p.del(k('pl'), k('plc'))
    return p.exec()
  }],
  ['del returns count', (r) => r.del(k('s'), k('n'), k('missing'))],

  // Rejection cases. A review on 2026-09-02 found the gateway coercing a null
  // argument to "" and writing it, where Upstash rejects the request and writes
  // nothing — and 33/33 passing had given false confidence precisely because
  // the battery never sent one. These hold that contract in place.
  ['null arg rejected', async (r) => {
    try { return await r.set(k('null1'), null) } catch (err) { return `THREW ${err.message.split(',')[0]}` }
  }],
  ['null arg writes nothing', (r) => r.exists(k('null1'))],
  ['null arg in pipeline rejected', async (r) => {
    const p = r.pipeline()
    p.set(k('null2'), 'good')
    p.set(k('null3'), null)
    try { return await p.exec() } catch (err) { return `THREW ${err.message.split(',')[0]}` }
  }],
  ['rejected pipeline wrote nothing', (r) => r.exists(k('null2'), k('null3'))],
  ['multi-exec succeeds', async (r) => {
    const m = r.multi()
    m.set(k('m1'), 'a')
    m.incr(k('m2'))
    m.get(k('m1'))
    return m.exec()
  }],
  ['null arg in multi-exec rejected', async (r) => {
    const m = r.multi()
    m.set(k('m3'), 'good')
    m.set(k('m4'), null)
    try { return await m.exec() } catch (err) { return `THREW ${err.message.split(',')[0]}` }
  }],
  ['rejected multi-exec wrote nothing', (r) => r.exists(k('m3'), k('m4'))],
  ['multi-exec with bad command aborts', async (r) => {
    const m = r.multi()
    m.set(k('m5'), 'good')
    m.incr(k('m5'))
    m.incr(k('m5'))
    try { return await m.exec() } catch (err) { return 'THREW' }
  }],
  // A runtime error inside a transaction (WRONGTYPE at EXEC, not at queue time)
  // does not abort the others in real Redis. This checks the gateway agrees.
  ['multi-exec runtime error leaves earlier writes', (r) => r.get(k('m5'))],
]

function stable(value) {
  return JSON.stringify(value, (_key, v) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
    }
    return v
  })
}

async function cleanup(client, label) {
  try {
    const keys = await client.keys(`${PREFIX}:*`)
    if (keys.length > 0) await client.del(...keys)
  } catch (err) {
    console.error(`  cleanup on ${label} failed: ${err.message}`)
  }
}

async function main() {
  console.log('miadi-redis-parity-check')
  console.log(`  reference : ${reference.url}`)
  console.log(`  candidate : ${candidate.url}`)
  console.log(`  prefix    : ${PREFIX}\n`)

  let passed = 0
  const mismatches = []

  for (const [name, run] of cases) {
    let refResult
    let locResult
    try {
      refResult = stable(await run(upstash))
    } catch (err) {
      refResult = `THREW ${err.message.split(',')[0]}`
    }
    try {
      locResult = stable(await run(local))
    } catch (err) {
      locResult = `THREW ${err.message.split(',')[0]}`
    }

    if (refResult === locResult) {
      passed++
      console.log(`  PASS  ${name}`)
    } else {
      mismatches.push({ name, refResult, locResult })
      console.log(`  FAIL  ${name}`)
      console.log(`          upstash: ${refResult}`)
      console.log(`          local  : ${locResult}`)
    }
  }

  await Promise.all([cleanup(upstash, 'upstash'), cleanup(local, 'local')])

  console.log(`\n  ${passed}/${cases.length} cases identical`)
  if (mismatches.length > 0) {
    console.log(`  RESULT: ${mismatches.length} behavioural difference(s)`)
    process.exit(1)
  }
  console.log('  RESULT: the local stack is indistinguishable from Upstash for this surface')
}

main().catch((err) => {
  console.error('miadi-redis-parity-check failed:', err)
  process.exit(1)
})
