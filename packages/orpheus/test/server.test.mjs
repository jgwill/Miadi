import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import test, { after, before } from 'node:test'

import { glyphs } from '@miadi/orpheus'
import { createAva8Server, memoryStore, playerPage, resolveMelodyStore } from '@miadi/orpheus/server'

import { removeDir, tempDir } from './helpers/cli.mjs'

/**
 * The server is exercised over real HTTP on an ephemeral port. Every case boots
 * its own instance and closes it in a `finally`, so the test process exits.
 */

const TUNE = 'X:1\nT:Posted\nM:4/4\nL:1/8\nK:C\nCDEF|GABc|'

let dir

before(async () => {
  dir = await tempDir('server')
})

after(async () => {
  await removeDir(dir)
})

/** Boot, run the body against the live URL, always close. */
async function withServer(options, body) {
  const server = createAva8Server({ ...options, env: options.env ?? {} })
  await server.listen(0)
  try {
    return await body(server.url, server)
  } finally {
    await server.close()
  }
}

test('the server binds loopback on an ephemeral port and reports its own address', async () => {
  await withServer({}, async (url, server) => {
    assert.equal(server.host, '127.0.0.1', 'a workstation tool must not bind 0.0.0.0 by default')
    assert.ok(server.port > 0)
    assert.equal(url, `http://127.0.0.1:${server.port}`)
    assert.equal(server.storeKind, 'memory')
  })
})

test('GET /api/health reports the resolved store and the glyph count', async () => {
  await withServer({}, async (url) => {
    const response = await fetch(`${url}/api/health`)
    assert.equal(response.status, 200)
    assert.match(response.headers.get('content-type'), /application\/json/)
    assert.deepEqual(await response.json(), { ok: true, store: 'memory', glyphs: Object.keys(glyphs()).length })
  })
})

test('GET /api/melodies seeds the cosmology into an empty store, exactly once', async () => {
  await withServer({}, async (url) => {
    const first = await (await fetch(`${url}/api/melodies`)).json()
    assert.deepEqual(
      first.map((m) => m.name).sort(),
      ['The Crystal Preserves', 'The Feather Flies', 'The Puzzle Connects', 'The Spiral Awakens'],
      'seedInitialData() keyed melodies by glyph name; that behaviour is preserved',
    )
    const spiral = first.find((m) => m.name === 'The Spiral Awakens')
    assert.equal(spiral.abc, glyphs().spiral.abcNotation, 'the seeded melody is the glyph tune verbatim')
    assert.ok(first.every((m) => m.abc.startsWith('X:1')), 'each melody carries its glyph tune')

    const second = await (await fetch(`${url}/api/melodies`)).json()
    assert.equal(second.length, 4, 'a second listing does not seed again')
  })
})

test('a store that already holds melodies is never seeded over', async () => {
  const store = memoryStore([{ name: 'Mine', abc: TUNE }])
  await withServer({ store }, async (url) => {
    const list = await (await fetch(`${url}/api/melodies`)).json()
    assert.deepEqual(list.map((m) => m.name), ['Mine'], 'the seed guard is "only if no melodies exist"')
  })
})

test('POST then GET round-trips a melody', async () => {
  await withServer({}, async (url) => {
    const posted = await fetch(`${url}/api/melodies`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Round Trip', abc: TUNE }),
    })
    assert.equal(posted.status, 200)
    assert.deepEqual(await posted.json(), { success: true, name: 'Round Trip' })

    const list = await (await fetch(`${url}/api/melodies`)).json()
    const found = list.find((m) => m.name === 'Round Trip')
    assert.ok(found, `the melody is missing from ${JSON.stringify(list.map((m) => m.name))}`)
    assert.equal(found.abc, TUNE)
    assert.match(found.updatedAt, /^\d{4}-\d{2}-\d{2}T/)
  })
})

test('POST without a name or without abc is 400, never 500', async () => {
  await withServer({}, async (url) => {
    const post = (body) =>
      fetch(`${url}/api/melodies`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      })

    for (const body of [{ abc: TUNE }, { name: 'No Tune' }, { name: '', abc: TUNE }, { name: 'x', abc: '   ' }, {}]) {
      const response = await post(body)
      assert.equal(response.status, 400, `${JSON.stringify(body)} should be a client error`)
      assert.deepEqual(await response.json(), { error: 'Name and ABC notation are required' })
    }

    const malformed = await fetch(`${url}/api/melodies`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{ not json',
    })
    assert.equal(malformed.status, 400)
    assert.match((await malformed.json()).error, /not valid JSON/)

    const list = await (await fetch(`${url}/api/melodies`)).json()
    assert.ok(!list.some((m) => m.name === 'No Tune'), 'a rejected POST stored nothing')
  })
})

test('GET /api/glyphs serves the cosmology', async () => {
  await withServer({}, async (url) => {
    const response = await fetch(`${url}/api/glyphs`)
    assert.equal(response.status, 200)
    const cosmology = await response.json()
    assert.deepEqual(Object.keys(cosmology), ['spiral', 'puzzle', 'feather', 'crystal'])
    assert.equal(cosmology.spiral.name, 'The Spiral Awakens')
    assert.deepEqual(cosmology.spiral.notes, ['C4', 'E4', 'G4', 'C5', 'G4', 'E4', 'C4'])
  })
})

test('GET / serves a self-contained player page', async () => {
  await withServer({}, async (url) => {
    const response = await fetch(`${url}/?abc=${encodeURIComponent(TUNE)}`)
    assert.equal(response.status, 200)
    assert.match(response.headers.get('content-type'), /text\/html/)

    const html = await response.text()
    assert.ok(html.startsWith('<!doctype html>'))
    assert.match(html, /abcjs@6\.6\.4/, 'the page loads the version the packages pin')
    assert.match(html, /URLSearchParams\(location\.search\)/, 'the tune arrives in the query string')
    assert.match(html, /ABCJS\.renderAbc/)
    assert.match(html, /CreateSynth/)
    assert.doesNotMatch(html, /next\/script|__NEXT_DATA__/, 'no Next.js anywhere in the served page')
  })
})

test('the player page takes its render defaults from abcjsRenderParams, not from a fourth copy', async () => {
  const { abcjsRenderParams } = await import('@miadi/orpheus-abcjs')
  const html = playerPage()

  // The library exports these defaults precisely so that this page, `orpheus
  // render` and @miadi/orpheus-react cannot disagree. Until 0.2.0 the page
  // restated them inline and was the fourth independent copy.
  assert.match(
    html,
    new RegExp(`var RENDER_PARAMS = ${JSON.stringify(abcjsRenderParams()).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`),
    'the page must inline abcjsRenderParams(), verbatim',
  )
  assert.doesNotMatch(
    html,
    /responsive:\s*'resize',\s*add_classes:\s*true,\s*scale:\s*1/,
    'the inline restatement of the defaults must be gone',
  )

  // JSON carries no functions, so the empty clickListener — whose presence is
  // what enables abcjs note selection — has to be put back in the page.
  assert.equal(JSON.stringify(abcjsRenderParams()).includes('clickListener'), false)
  assert.match(html, /opts\.clickListener = function \(\) \{\}/)
})

test('the player page carries a transport and a playback cursor', async () => {
  const html = playerPage()

  for (const id of ['play', 'pause', 'stop', 'seek', 'volume', 'clock']) {
    assert.match(html, new RegExp(`id="${id}"`), `the page has no #${id} control`)
  }

  // Transport, mapped onto abcjs's own MidiBuffer API rather than reimplemented.
  assert.match(html, /synth\.pause\(\)/)
  assert.match(html, /synth\.resume\(\)/)
  assert.match(html, /synth\.seek\(fraction, 'percent'\)/)

  // The cursor: abcjs's TimingCallbacks hands back the engraved note elements.
  assert.match(html, /new ABCJS\.TimingCallbacks\(/)
  assert.match(html, /classList\.add\('ava8-playing'\)/)
  assert.match(html, /\.ava8-playing/, 'the class needs a rule or the cursor is invisible')

  // Volume: abcjs 6.6 has none, so a GainNode is spliced onto the one edge that
  // exists — exactly what @miadi/orpheus-abcjs does one layer down.
  assert.match(html, /ctx\.createGain\(\)/)
  assert.match(html, /gainNode\.connect\(ctx\.destination\)/)

  // The soundfont comes from the package's own constant, not a fourth URL.
  const { defaultSoundFontUrl } = await import('@miadi/orpheus-abcjs')
  assert.match(html, new RegExp(defaultSoundFontUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
})

test('unknown routes are 404 and the wrong method is 405', async () => {
  await withServer({}, async (url) => {
    const missing = await fetch(`${url}/api/nope`)
    assert.equal(missing.status, 404)
    assert.match((await missing.json()).error, /No route for GET \/api\/nope/)

    const wrongMethod = await fetch(`${url}/api/melodies`, { method: 'PUT' })
    assert.equal(wrongMethod.status, 405)
    assert.equal(wrongMethod.headers.get('allow'), 'GET, POST')
  })
})

test('a data directory selects fileStore and the melody is really on disk', async () => {
  const dataDir = join(dir, 'data')

  await withServer({ dataDir }, async (url, server) => {
    assert.equal(server.storeKind, 'file')

    const health = await (await fetch(`${url}/api/health`)).json()
    assert.equal(health.store, 'file')

    await fetch(`${url}/api/melodies`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'On Disk', abc: TUNE }),
    })

    const files = await readdir(dataDir)
    const written = files.find((f) => f.startsWith('on-disk-'))
    assert.ok(written, `expected an on-disk-*.json, got ${JSON.stringify(files)}`)
    assert.equal(JSON.parse(await readFile(join(dataDir, written), 'utf8')).abc, TUNE)
  })

  // A second server over the same directory sees what the first one wrote.
  await withServer({ dataDir }, async (url) => {
    const list = await (await fetch(`${url}/api/melodies`)).json()
    assert.ok(list.some((m) => m.name === 'On Disk'), 'file storage outlives the process')
  })
})

test('Upstash credentials select upstashStore without contacting anything', async () => {
  const env = {
    MELO_UPSTASH_REDIS_REST_URL: 'https://example.upstash.io',
    MELO_UPSTASH_REDIS_REST_TOKEN: 'a-token',
  }

  await withServer({ env, dataDir: join(dir, 'ignored') }, async (url, server) => {
    assert.equal(server.storeKind, 'upstash', 'both env vars set wins over --data')
    const health = await (await fetch(`${url}/api/health`)).json()
    assert.deepEqual(health, { ok: true, store: 'upstash', glyphs: 4 })
  })
})

test('the store ladder is upstash, then file, then memory — and an empty env var is not credentials', () => {
  const url = 'https://example.upstash.io'
  const token = 'a-token'

  assert.equal(resolveMelodyStore({ env: { MELO_UPSTASH_REDIS_REST_URL: url, MELO_UPSTASH_REDIS_REST_TOKEN: token } }).kind, 'upstash')
  assert.equal(resolveMelodyStore({ env: {}, dataDir: '/tmp/orpheus' }).kind, 'file')
  assert.equal(resolveMelodyStore({ env: {} }).kind, 'memory')

  // The prototype built a Redis client from `process.env.X || ""` and 500'd on
  // every request. Half-set credentials fall back instead of failing.
  assert.equal(resolveMelodyStore({ env: { MELO_UPSTASH_REDIS_REST_URL: url } }).kind, 'memory')
  assert.equal(resolveMelodyStore({ env: { MELO_UPSTASH_REDIS_REST_TOKEN: token } }).kind, 'memory')
  assert.equal(resolveMelodyStore({ env: { MELO_UPSTASH_REDIS_REST_URL: '', MELO_UPSTASH_REDIS_REST_TOKEN: '' } }).kind, 'memory')
  assert.equal(
    resolveMelodyStore({ env: { MELO_UPSTASH_REDIS_REST_URL: '  ', MELO_UPSTASH_REDIS_REST_TOKEN: '  ' }, dataDir: '/tmp/orpheus' }).kind,
    'file',
  )
})

test('close() releases the port', async () => {
  const server = createAva8Server({ env: {} })
  await server.listen(0)
  const { port } = server
  assert.ok(port > 0)
  assert.equal((await (await fetch(`${server.url}/api/health`)).json()).ok, true)

  await server.close()
  assert.equal(server.port, null)
  assert.equal(server.url, null)
  await assert.rejects(fetch(`http://127.0.0.1:${port}/api/health`))
})
