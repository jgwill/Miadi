import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { FIXTURES, fixture, fixtureProject, fixtureStore, loadAllFixtures, loadFixture } from '../dist/fixtures/index.js'
import { storyCompleteness, validateNcpDocument } from '../dist/schema/index.js'

test('every bundled fixture loads, and each names the dialect it is written in', async () => {
  const loaded = await loadAllFixtures()
  assert.equal(loaded.length, FIXTURES.length)
  const dialects = Object.fromEntries(loaded.map((entry) => [entry.entry.id, entry.dialect]))
  assert.deepEqual(dialects, {
    'catalyst-of-change': 'canonical',
    'echoes-of-the-past': 'canonical',
    'tushell-orchestra': 'canonical',
    'keeper-initiation': 'canonical',
    'bridge-walker': 'canonical',
    'archive-keeper': 'canonical',
    'example-story': 'canonical',
    'shawshank-redemption': 'subtxt-export',
    anora: 'subtxt-export',
  })
})

test('the studio ships the prototype teaching stories, each with its beats toned', async () => {
  const loaded = await loadAllFixtures()
  const miadi = loaded.filter((entry) => entry.entry.family === 'miadi')
  assert.equal(miadi.length, 6, 'six stories came across from the prototype')
  for (const story of miadi) {
    const narrative = story.document.story.narratives[0]
    const beats = narrative.subtext.storybeats
    assert.ok(beats.length > 0, `${story.entry.id} has beats`)
    assert.equal(
      beats.filter((beat) => beat.tones !== undefined).length,
      beats.length,
      `${story.entry.id}: every beat carries its tone triad`,
    )
    assert.equal(validateNcpDocument(story.document).valid, true, `${story.entry.id} validates`)
    for (const perspective of narrative.subtext.perspectives) {
      assert.equal(perspective.pov, undefined, 'the legacy `pov` field is renamed, not carried')
    }
  }
})

test('the catalyst seed keeps everything its source document held', async () => {
  const { document } = await loadFixture('catalyst-of-change')
  const narrative = document.story.narratives[0]
  assert.equal(narrative.subtext.storybeats.length, 90)
  assert.equal(narrative.storytelling.moments.length, 23, 'the prototype adapter dropped 22 of these')
  assert.equal(narrative.storytelling.overviews.length, 5, 'and 4 of these')
  assert.equal(document.story.genre, 'Metaphysical Drama')
  assert.ok((document.story.logline ?? '').includes('courage to be imperfect'))
})

test('the catalyst seed narrative reads into valid NCP', async () => {
  const { document } = await loadFixture('catalyst-of-change')
  const result = validateNcpDocument(document)
  assert.equal(result.valid, true, JSON.stringify(result.errors.slice(0, 3), null, 2))
  const narrative = document.story.narratives[0]
  assert.equal(narrative.subtext.perspectives.length, 5)
  assert.equal(narrative.subtext.players.length, 6)
  assert.equal(narrative.subtext.storypoints.length, 13)
  assert.equal(narrative.subtext.storybeats.length, 90)
  assert.equal(narrative.storytelling.moments.length, 23)
  assert.equal(storyCompleteness(document.story).overall, 1)
})

test('the canonical example and anora both validate clean', async () => {
  for (const id of ['example-story', 'anora']) {
    const { document } = await loadFixture(id)
    const result = validateNcpDocument(document)
    assert.equal(result.valid, true, `${id}: ${JSON.stringify(result.errors.slice(0, 2))}`)
  }
})

test('the shawshank export does not validate clean, and the reason is reported', async () => {
  const { document } = await loadFixture('shawshank-redemption')
  const result = validateNcpDocument(document)
  assert.equal(result.valid, false)
  assert.ok(
    result.errors.every((issue) => issue.code === 'duplicate_sequence'),
    'the only defects are repeated sequence numbers inside one series',
  )
  assert.ok(fixture('shawshank-redemption').note.includes('does not validate clean'))
})

test('an unknown fixture id lists what is available', async () => {
  await assert.rejects(() => loadFixture('nope'), /Known: catalyst-of-change/)
})

test('fixture projects are read-only, and the store holds them all', async () => {
  const project = await fixtureProject('catalyst-of-change')
  assert.equal(project.read_only, true)
  assert.ok(project.meta.tags.includes('dialect:canonical'))

  const store = await fixtureStore()
  const listed = await store.list()
  assert.equal(listed.length, FIXTURES.length)
  assert.equal(FIXTURES.length, 9)
  assert.ok(listed.every((entry) => entry.read_only === true))
})

test('the catalog is importable without touching the filesystem', async () => {
  const catalog = await import('../dist/fixtures/catalog.js')
  const source = await readFile(new URL('../dist/fixtures/catalog.js', import.meta.url), 'utf8')
  assert.ok(!source.includes('import.meta.url'), 'a bundler must not meet an asset URL here')
  assert.ok(!source.includes('node:fs'), 'and no filesystem import')
  assert.equal(catalog.FIXTURES.length, 9)
  assert.equal(catalog.fixture('echoes-of-the-past').family, 'miadi')
  assert.equal(catalog.FIXTURE_ASSET_PATH, 'assets/examples')
})

test('a host can point the loader at its own copy of the documents', async () => {
  const dir = fileURLToPath(new URL('../assets/examples/', import.meta.url))
  const loaded = await loadFixture('echoes-of-the-past', { dir })
  assert.equal(loaded.document.story.title, 'Echoes of the Past')
})
