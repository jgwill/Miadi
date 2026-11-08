import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import {
  MemoryStoryStore,
  StoryStoreConflictError,
  StoryStoreReadOnlyError,
  addStorybeat,
  createEmptyStory,
  newProject,
  removeElement,
  removeStorybeat,
  reorderStorybeats,
  setStoryMetadata,
  summarizeProject,
  toProjectId,
  updateStorybeat,
  upsertPlayer,
} from '../dist/store/index.js'
import { JsonStoryStore } from '../dist/store/json.js'
import { NeonStoryStore } from '../dist/store/neon.js'
import { toNcpDocument, validateStory } from '../dist/schema/index.js'

function seedStory() {
  const base = createEmptyStory({ id: 'demo', title: 'Demo story', createdAt: '2026-01-01T00:00:00.000Z' })
  const withPlayer = upsertPlayer(base, 'demo-n1', { id: 'pl1', name: 'Mia', role: 'protagonist' })
  const withBeats = ['b1', 'b2', 'b3'].reduce(
    (story, id, index) =>
      addStorybeat(story, 'demo-n1', {
        id,
        appreciation: 'signpost',
        sequence: index + 1,
        narrative_function: 'past',
      }),
    withPlayer,
  )
  return withBeats
}

test('a project id is safe for a path and a URL', () => {
  assert.equal(toProjectId('The Catalyst of Change!'), 'the-catalyst-of-change')
  assert.equal(toProjectId('  ../escape  '), 'escape')
  assert.equal(toProjectId('***'), 'story')
})

test('edits never mutate the story they are given', () => {
  const before = seedStory()
  const snapshot = structuredClone(before)
  updateStorybeat(before, 'demo-n1', 'b1', { summary: 'changed' })
  assert.deepEqual(before, snapshot)
})

test('reordering renumbers sequences from one', () => {
  const reordered = reorderStorybeats(seedStory(), 'demo-n1', ['b3', 'b1', 'b2'])
  assert.deepEqual(
    reordered.narratives[0].subtext.storybeats.map((beat) => [beat.id, beat.sequence]),
    [
      ['b3', 1],
      ['b1', 2],
      ['b2', 3],
    ],
  )
  assert.equal(validateStory(reordered).valid, true)
})

test('reordering refuses a partial order', () => {
  assert.throws(() => reorderStorybeats(seedStory(), 'demo-n1', ['b1', 'b2']), /every beat id exactly once/)
})

test('removing a beat also removes references to it from moments', () => {
  let story = seedStory()
  story.narratives[0].storytelling.moments.push({
    id: 'm1',
    summary: 'a moment',
    storybeats: [
      { sequence: 1, storybeat_id: 'b1' },
      { sequence: 2, storybeat_id: 'b2' },
    ],
  })
  story = removeStorybeat(story, 'demo-n1', 'b1')
  assert.deepEqual(story.narratives[0].storytelling.moments[0].storybeats, [{ sequence: 2, storybeat_id: 'b2' }])
  assert.equal(validateStory(story).valid, true)
})

test('an edit to a missing element says which element and which narrative', () => {
  assert.throws(() => updateStorybeat(seedStory(), 'demo-n1', 'nope', {}), /no storybeat with id `nope`/)
  assert.throws(() => updateStorybeat(seedStory(), 'other', 'b1', {}), /no narrative with id `other`/)
})

test('upsert replaces by id and metadata merges', () => {
  const renamed = upsertPlayer(seedStory(), 'demo-n1', { id: 'pl1', name: 'Mia', role: 'catalyst' })
  assert.equal(renamed.narratives[0].subtext.players.length, 1)
  assert.equal(renamed.narratives[0].subtext.players[0].role, 'catalyst')
  const removed = removeElement(renamed, 'demo-n1', 'players', 'pl1')
  assert.equal(removed.narratives[0].subtext.players.length, 0)
  assert.equal(setStoryMetadata(renamed, { genre: 'drama' }).genre, 'drama')
})

test('the memory store round-trips, guards versions, and protects read-only projects', async () => {
  const store = new MemoryStoryStore()
  const saved = await store.save(newProject(toNcpDocument(seedStory()), { projectId: 'demo' }))
  assert.equal(store.kind, 'memory')
  const listed = await store.list()
  assert.equal(listed.length, 1)
  assert.equal(listed[0].beat_count, 3)

  await assert.rejects(
    () => store.save(saved, { expected_updated_at: '1999-01-01T00:00:00.000Z' }),
    StoryStoreConflictError,
  )

  const guarded = new MemoryStoryStore([{ ...saved, project_id: 'locked', read_only: true }])
  await assert.rejects(() => store.save.call(guarded, { ...saved, project_id: 'locked' }), StoryStoreReadOnlyError)
  assert.equal(await store.remove('demo'), true)
  assert.equal(await store.remove('demo'), false)
})

test('a summary reports the project id and its timestamp', () => {
  const project = newProject(toNcpDocument(seedStory()), { projectId: 'demo', now: '2026-03-03T00:00:00.000Z' })
  const summary = summarizeProject(project)
  assert.equal(summary.project_id, 'demo')
  assert.equal(summary.updated_at, '2026-03-03T00:00:00.000Z')
  assert.equal(summary.title, 'Demo story')
})

test('the JSON store keeps the document as a plain NCP file beside its metadata', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ncp-store-'))
  try {
    const store = new JsonStoryStore({ root })
    await store.init()
    assert.equal(store.location, root)
    assert.deepEqual(await store.list(), [])

    const saved = await store.save(newProject(toNcpDocument(seedStory()), { projectId: 'demo' }))
    const onDisk = JSON.parse(await readFile(join(root, 'demo', 'story.ncp.json'), 'utf8'))
    assert.equal(onDisk.story.id, 'demo')
    assert.ok(onDisk.schema_version)
    const sidecar = JSON.parse(await readFile(join(root, 'demo', 'project.json'), 'utf8'))
    assert.equal(sidecar.project_id, 'demo')

    const reread = await store.get('demo')
    assert.deepEqual(reread.document, JSON.parse(JSON.stringify(saved.document)))
    assert.equal((await store.list())[0].project_id, 'demo')

    const edited = { ...reread, document: toNcpDocument(updateStorybeat(reread.document.story, 'demo-n1', 'b1', { summary: 'edited' })) }
    const after = await store.save(edited, { expected_updated_at: reread.updated_at })
    assert.equal(after.document.story.narratives[0].subtext.storybeats[0].summary, 'edited')
    assert.equal(after.created_at, saved.created_at, 'creation time survives a save')

    await assert.rejects(() => store.save(edited, { expected_updated_at: '1999-01-01T00:00:00.000Z' }), StoryStoreConflictError)
    assert.equal(await store.remove('demo'), true)
    assert.equal(await store.get('demo'), undefined)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('the JSON store refuses a project id that would escape its root', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ncp-store-'))
  try {
    const store = new JsonStoryStore({ root })
    await assert.rejects(() => store.get('../outside'), /invalid project id/)
    await assert.rejects(() => store.get('nested/deeper'), /invalid project id/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('a directory holding only a document is still a project', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ncp-store-'))
  try {
    const store = new JsonStoryStore({ root })
    const saved = await store.save(newProject(toNcpDocument(seedStory()), { projectId: 'adopted' }))
    await rm(join(root, 'adopted', 'project.json'))
    const adopted = await store.get('adopted')
    assert.equal(adopted.document.story.id, saved.document.story.id)
    assert.equal(adopted.meta.source, 'adopted-directory')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('the Neon store parameterizes every value and never exposes credentials', async () => {
  const calls = []
  const query = async (text, values) => {
    calls.push({ text, values })
    if (text.startsWith('CREATE TABLE')) return []
    if (text.startsWith('SELECT')) return []
    if (text.startsWith('INSERT')) {
      return [
        {
          project_id: values[0],
          document: values[1],
          meta: values[2],
          created_at: new Date('2026-01-01T00:00:00.000Z'),
          updated_at: new Date('2026-01-02T00:00:00.000Z'),
        },
      ]
    }
    if (text.startsWith('DELETE')) return [{ project_id: values[0] }]
    throw new Error(`unexpected query: ${text}`)
  }

  const store = new NeonStoryStore({
    query,
    connectionString: 'postgresql://user:secret@db.example.com/storydb',
    table: 'ncp_story_projects',
  })
  assert.equal(store.kind, 'neon')
  assert.equal(store.location, 'neon:db.example.com/storydb#ncp_story_projects')
  assert.ok(!store.location.includes('secret'))

  const saved = await store.save(newProject(toNcpDocument(seedStory()), { projectId: 'demo' }))
  assert.equal(saved.project_id, 'demo')
  assert.equal(saved.document.story.id, 'demo', 'a jsonb string comes back parsed')
  assert.equal(saved.updated_at, '2026-01-02T00:00:00.000Z')
  assert.equal(await store.remove('demo'), true)

  assert.ok(calls[0].text.startsWith('CREATE TABLE IF NOT EXISTS ncp_story_projects'))
  const insert = calls.find((call) => call.text.startsWith('INSERT'))
  assert.ok(insert.text.includes('$1'), 'values travel as parameters')
  assert.ok(!insert.text.includes('demo'), 'no value is interpolated into the SQL text')
})

test('the Neon store rejects a table name that is not an identifier', () => {
  assert.throws(() => new NeonStoryStore({ query: async () => [], table: 'projects; DROP TABLE users' }), /invalid table name/)
  assert.throws(() => new NeonStoryStore({}), /needs a `connectionString` or a `query` function/)
})
