import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FIXTURES, fixture, fixtureProject, fixtureStore, loadAllFixtures, loadFixture } from '../dist/fixtures/index.js'
import { storyCompleteness, validateNcpDocument } from '../dist/schema/index.js'

test('every bundled fixture loads, and each names the dialect it is written in', async () => {
  const loaded = await loadAllFixtures()
  assert.equal(loaded.length, FIXTURES.length)
  const dialects = Object.fromEntries(loaded.map((entry) => [entry.entry.id, entry.dialect]))
  assert.deepEqual(dialects, {
    'catalyst-of-change': 'miadi-design',
    'example-story': 'canonical',
    'shawshank-redemption': 'subtxt-export',
    anora: 'subtxt-export',
  })
})

test('the catalyst seed narrative reads into valid NCP', async () => {
  const { document, notes } = await loadFixture('catalyst-of-change')
  const result = validateNcpDocument(document)
  assert.equal(result.valid, true, JSON.stringify(result.errors.slice(0, 3), null, 2))
  const narrative = document.story.narratives[0]
  assert.equal(narrative.subtext.perspectives.length, 5)
  assert.equal(narrative.subtext.players.length, 6)
  assert.equal(narrative.subtext.storypoints.length, 13)
  assert.equal(narrative.subtext.storybeats.length, 90)
  assert.equal(narrative.storytelling.moments.length, 23)
  assert.ok(notes.length > 0, 'reading a design-vocabulary file reports its adaptations')
  assert.ok(storyCompleteness(document.story).overall > 0.5)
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
  assert.ok(project.meta.tags.includes('dialect:miadi-design'))

  const store = await fixtureStore()
  const listed = await store.list()
  assert.equal(listed.length, FIXTURES.length)
  assert.ok(listed.every((entry) => entry.read_only === true))
})
