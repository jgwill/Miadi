import assert from 'node:assert/strict'
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'
import test, { after, before } from 'node:test'

import {
  Ava8ServerError,
  InvalidMelodyError,
  MissingUpstashError,
  fileStore,
  melodyFileName,
  memoryStore,
  normalizeMelody,
  upstashStore,
} from '@miadi/orpheus/server'

import { removeDir, tempDir } from './helpers/cli.mjs'

const TUNE = 'X:1\nT:Stored\nM:4/4\nL:1/8\nK:C\nCDEF|GABc|'

let dir

before(async () => {
  dir = await tempDir('store')
})

after(async () => {
  await removeDir(dir)
})

test('normalizeMelody stamps updatedAt and rejects the two ways a melody can be empty', () => {
  const melody = normalizeMelody({ name: 'One', abc: TUNE })
  assert.equal(melody.name, 'One')
  assert.equal(melody.abc, TUNE)
  assert.match(melody.updatedAt, /^\d{4}-\d{2}-\d{2}T/)

  assert.throws(() => normalizeMelody({ abc: TUNE }), (err) => err instanceof InvalidMelodyError && err.field === 'name')
  assert.throws(() => normalizeMelody({ name: 'x' }), (err) => err instanceof InvalidMelodyError && err.field === 'abc')
  assert.throws(() => normalizeMelody({ name: '   ', abc: TUNE }), InvalidMelodyError)
})

test('memoryStore round-trips, sorts and forgets', async () => {
  const store = memoryStore([{ name: 'Seeded', abc: TUNE }])
  assert.deepEqual((await store.list()).map((m) => m.name), ['Seeded'])

  await store.save({ name: 'Beta', abc: `${TUNE}|` })
  await store.save({ name: 'Alpha', abc: TUNE })
  assert.deepEqual((await store.list()).map((m) => m.name), ['Alpha', 'Beta', 'Seeded'])

  const beta = await store.get('Beta')
  assert.equal(beta.abc, `${TUNE}|`)
  assert.equal(await store.get('nope'), null)

  await store.remove('Beta')
  assert.equal(await store.get('Beta'), null)
  assert.deepEqual((await store.list()).map((m) => m.name), ['Alpha', 'Seeded'])
})

test('two memoryStores do not share state', async () => {
  const first = memoryStore()
  await first.save({ name: 'Ephemeral', abc: TUNE })

  assert.equal((await first.list()).length, 1)
  assert.equal((await memoryStore().list()).length, 0, 'a fresh memory store starts empty')
  assert.equal(await memoryStore().get('Ephemeral'), null)
})

test('fileStore writes one JSON file per melody and reads them back', async () => {
  const root = join(dir, 'melodies')
  const store = fileStore(root)

  assert.deepEqual(await store.list(), [], 'a directory that does not exist yet lists as empty')

  await store.save({ name: 'The Spiral Awakens', abc: TUNE })
  await store.save({ name: 'Another Tune', abc: `${TUNE}\n` })

  const files = (await readdir(root)).sort()
  assert.equal(files.length, 2, `one file per melody, got ${JSON.stringify(files)}`)
  assert.ok(files.every((f) => f.endsWith('.json')))
  assert.ok(files.some((f) => f.startsWith('the-spiral-awakens-')), `readable file names: ${files}`)

  const onDisk = JSON.parse(await readFile(join(root, files.find((f) => f.startsWith('the-spiral-awakens-'))), 'utf8'))
  assert.equal(onDisk.name, 'The Spiral Awakens', 'the real name lives in the file, not in the file name')
  assert.equal(onDisk.abc, TUNE)
  assert.match(onDisk.updatedAt, /^\d{4}/)

  assert.deepEqual((await store.list()).map((m) => m.name), ['Another Tune', 'The Spiral Awakens'])
  assert.equal((await store.get('The Spiral Awakens')).abc, TUNE)
  assert.equal(await store.get('never saved'), null)

  await store.remove('Another Tune')
  assert.equal((await readdir(root)).length, 1)
  await store.remove('never saved') // removing what is not there is not an error
})

test('fileStore skips files it did not write instead of failing the listing', async () => {
  const root = join(dir, 'mixed')
  const store = fileStore(root)
  await store.save({ name: 'Real', abc: TUNE })
  await writeFile(join(root, 'notes.txt'), 'not a melody', 'utf8')
  await writeFile(join(root, 'garbage.json'), '{ this is not json', 'utf8')

  assert.deepEqual((await store.list()).map((m) => m.name), ['Real'])
})

test('a melody name can never escape the data directory', async () => {
  const root = join(dir, 'jail')
  const store = fileStore(root)

  const attacks = [
    // The README documents this behaviour with `../../secrets.txt` rather than
    // the classic name: that classic name in a README is what Cloudflare's WAF
    // blocks a publish over. Both are asserted here, where nothing is published.
    '../../secrets.txt',
    '../../etc/passwd',
    '../../../../../../tmp/orpheus-escape',
    '/etc/passwd',
    '..',
    '.',
    'C:\\Windows\\System32\\drivers\\etc\\hosts',
    'nested/deep/name',
    'trailing/../..',
  ]

  for (const name of attacks) {
    const file = melodyFileName(name)
    assert.ok(!file.includes('/'), `${JSON.stringify(name)} produced ${file}`)
    assert.ok(!file.includes('\\'), `${JSON.stringify(name)} produced ${file}`)
    assert.ok(!file.includes(sep), `${JSON.stringify(name)} produced ${file}`)
    assert.ok(!file.includes('..'), `${JSON.stringify(name)} produced ${file}`)
    assert.ok(file.endsWith('.json'))
    assert.equal(resolve(root, file), join(root, file), 'the path stays inside the directory')

    await store.save({ name, abc: TUNE })
  }

  // Everything landed in the jail, one file each, and nothing above it moved.
  const files = await readdir(root)
  assert.equal(files.length, attacks.length, `expected ${attacks.length} files, got ${JSON.stringify(files)}`)

  const escaped = await stat(join(dir, 'etc')).then(
    () => true,
    () => false,
  )
  assert.equal(escaped, false, 'a sibling `etc/` directory must never have been created')

  // And the melodies are still retrievable under the names that were used.
  for (const name of attacks) {
    const melody = await store.get(name)
    assert.ok(melody, `${JSON.stringify(name)} did not round-trip`)
    assert.equal(melody.name, name, 'the original name survives inside the file')
  }
})

test('an accent stays in its word in the name of the file', () => {
  for (const name of ['Été à Trois-Rivières', 'Été à Trois-Rivières'.normalize('NFD')]) {
    assert.match(melodyFileName(name), /^ete-a-trois-rivieres-[0-9a-f]{12}\.json$/)
  }
})

test('a melody kept under the former name of its file is found, saved once and removed', async () => {
  const root = join(dir, 'former')
  const store = fileStore(root)
  const name = 'Été à Trois-Rivières'
  // Until 0.6.1 an accent cut the word: the same melody, under the name that version gave it.
  const former = melodyFileName(name).replace('ete-a-trois-rivieres', 'e-te-a-trois-rivie-res')
  const keep = async () => {
    await mkdir(root, { recursive: true })
    await writeFile(join(root, former), JSON.stringify({ name, abc: TUNE }), 'utf8')
  }

  await keep()
  assert.equal((await store.get(name)).abc, TUNE)
  await store.save({ name, abc: `${TUNE}C8|` })
  assert.deepEqual(await readdir(root), [melodyFileName(name)], 'one melody, one file')
  assert.equal((await store.get(name)).abc, `${TUNE}C8|`)
  await keep()
  await store.remove(name)
  assert.deepEqual(await readdir(root), [])
})

test('two names that slug the same still get two files', async () => {
  const root = join(dir, 'collision')
  const store = fileStore(root)

  await store.save({ name: 'My Tune', abc: 'X:1\nK:C\nCDEF|' })
  await store.save({ name: 'my/tune', abc: 'X:1\nK:C\nGABc|' })

  assert.equal((await readdir(root)).length, 2)
  assert.equal((await store.get('My Tune')).abc, 'X:1\nK:C\nCDEF|')
  assert.equal((await store.get('my/tune')).abc, 'X:1\nK:C\nGABc|')
  assert.notEqual(melodyFileName('My Tune'), melodyFileName('my/tune'))
})

test('upstashStore refuses the empty credentials the prototype defaulted to', () => {
  assert.throws(() => upstashStore({ url: '', token: 'x' }), Ava8ServerError)
  assert.throws(() => upstashStore({ url: 'https://x', token: '' }), Ava8ServerError)
  assert.throws(() => upstashStore({ url: '   ', token: '   ' }), /non-empty/)
})

test('upstashStore fails with MissingUpstashError when the optional dependency is unavailable', async () => {
  const store = upstashStore({
    url: 'https://example.upstash.io',
    token: 'token',
    module: '@upstash/redis-not-installed-here',
  })

  // Construction is lazy: nothing was imported until an operation ran.
  const failure = await store.list().then(
    () => null,
    (err) => err,
  )

  assert.ok(failure instanceof MissingUpstashError, `got ${failure}`)
  assert.equal(failure.specifier, '@upstash/redis-not-installed-here')
  assert.match(failure.message, /`import\("@upstash\/redis-not-installed-here"\)` failed/)
  assert.match(failure.message, /Install the optional dependency/)
  assert.ok(failure.cause, 'the original resolution failure travels as `cause`')
  assert.equal(failure.name, 'MissingUpstashError')

  // Every operation fails the same way; none of them swallows it into a 500.
  for (const call of [() => store.get('x'), () => store.save({ name: 'x', abc: 'X:1\nK:C\nC|' }), () => store.remove('x')]) {
    await assert.rejects(call, MissingUpstashError)
  }
})

test('upstashStore drives a real client with the prototype key layout', async () => {
  const redis = new Map()
  const calls = []
  const client = {
    async keys(pattern) {
      calls.push(`keys ${pattern}`)
      const prefix = pattern.replace(/\*$/, '')
      return [...redis.keys()].filter((key) => key.startsWith(prefix))
    },
    async get(key) {
      calls.push(`get ${key}`)
      return redis.get(key) ?? null
    },
    async set(key, value) {
      calls.push(`set ${key}`)
      redis.set(key, value)
    },
    async del(...keys) {
      calls.push(`del ${keys.join(',')}`)
      for (const key of keys) redis.delete(key)
    },
  }

  const store = upstashStore({ url: 'https://example.upstash.io', token: 'token', client })

  await store.save({ name: 'The Spiral Awakens', abc: TUNE })
  assert.deepEqual([...redis.keys()], ['melody:The Spiral Awakens'], 'the prototype keyed melodies as `melody:<name>`')
  assert.equal(redis.get('melody:The Spiral Awakens').abc, TUNE)

  assert.deepEqual((await store.list()).map((m) => m.name), ['The Spiral Awakens'])
  assert.equal((await store.get('The Spiral Awakens')).abc, TUNE)

  await store.remove('The Spiral Awakens')
  assert.equal(redis.size, 0)
  assert.deepEqual(await store.list(), [])

  assert.ok(calls.includes('keys melody:*'), `list() must scan melody:*, saw ${JSON.stringify(calls)}`)
})

test('upstashStore parses a client that hands back JSON strings', async () => {
  const client = {
    async keys() {
      return ['melody:Stringy']
    },
    async get() {
      return JSON.stringify({ name: 'Stringy', abc: TUNE })
    },
    async set() {},
    async del() {},
  }

  const store = upstashStore({ url: 'https://example.upstash.io', token: 'token', client })
  assert.deepEqual(await store.list(), [{ name: 'Stringy', abc: TUNE }])
})
