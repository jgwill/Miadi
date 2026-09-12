// Regression tests for the findings of the 2026-09-12 adversarial review.
// Each test names the finding it closes.
import assert from 'node:assert/strict'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import {
  CANONICAL_REQUIRED,
  SEQUENCE_CONSTRAINTS,
  canonicalizeTerms,
  detectDialect,
  readNcp,
  toNcpDocument,
  validateNcpDocument,
  validateStory,
} from '../dist/schema/index.js'
import { LINK_PATTERN, formatLink, parseAgentMessage } from '../dist/agents/index.js'
import {
  StoryStoreConflictError,
  StoryStoreReadOnlyError,
  addStorybeat,
  createEmptyStory,
  newProject,
  removeElement,
  removeStorybeat,
  reorderStorybeats,
  updateStorybeat,
  upsertDynamic,
  upsertPlayer,
} from '../dist/store/index.js'
import { JsonStoryStore, assertProjectId } from '../dist/store/json.js'
import { NeonStoryStore } from '../dist/store/neon.js'

function seedStory() {
  const base = createEmptyStory({ id: 'demo', title: 'Demo', createdAt: '2026-01-01T00:00:00.000Z' })
  const withPlayer = upsertPlayer(base, 'demo-n1', { id: 'pl1', name: 'Mia', role: 'protagonist' })
  return ['b1', 'b2', 'b3'].reduce(
    (story, id, index) =>
      addStorybeat(story, 'demo-n1', { id, appreciation: 'signpost', sequence: index + 1, narrative_function: 'past' }),
    withPlayer,
  )
}

const NUL = String.fromCharCode(0)

test('F1 — `.`, `..` and an empty project id are refused, so remove can never delete the root', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ncp-f1-'))
  try {
    const store = new JsonStoryStore({ root })
    const kept = await store.save(newProject(toNcpDocument(seedStory()), { projectId: 'kept' }))

    for (const bad of ['.', '..', '', ' ', '/', 'a/b', '.hidden', 'x'.repeat(200), `x${NUL}y`]) {
      await assert.rejects(
        () => store.save(newProject(toNcpDocument(seedStory()), { projectId: bad })),
        /invalid project id/,
        `save accepted "${bad}"`,
      )
      await assert.rejects(() => store.remove(bad), /invalid project id/, `remove accepted "${bad}"`)
      await assert.rejects(() => store.get(bad), /invalid project id/, `get accepted "${bad}"`)
    }

    const stillThere = await store.get('kept')
    assert.equal(stillThere.document.story.id, kept.document.story.id, 'the real project survived')
    assert.throws(() => assertProjectId('.'), /invalid project id/)
    assert.equal(assertProjectId('a-real.id~1@2+3'), undefined)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('F2 — a beat whose `perspectives` is an object is reported, not thrown', () => {
  for (const shape of [{ perspective_id: 'p1' }, 'p1', 42]) {
    const story = seedStory()
    story.narratives[0].subtext.storybeats[0].perspectives = shape
    const result = validateStory(story)
    assert.equal(result.valid, false)
    assert.ok(
      result.errors.some((issue) => issue.code === 'wrong_type' && issue.path.endsWith('.perspectives')),
      `no wrong_type reported for ${JSON.stringify(shape)}`,
    )
  }
})

test('F3 — a dialect reader whose collections are objects reads empty and says so', () => {
  const hostile = {
    story: { id: 'sx', title: 'Export' },
    narratives: [
      {
        id: 'n',
        title: 'N',
        subtext: {
          perspectives: { they: [{ id: 'os', author_structural_pov: 'they' }] },
          players: { not: 'an array' },
          dynamics: 'nope',
          storypoints: 7,
          storybeats: { also: 'not an array' },
        },
        storytelling: { overviews: {}, moments: 'no' },
      },
    ],
  }
  assert.equal(detectDialect(hostile), 'subtxt-export')
  const read = readNcp(hostile)
  const narrative = read.document.story.narratives[0]
  assert.deepEqual(narrative.subtext.players, [])
  assert.deepEqual(narrative.subtext.storybeats, [])
  assert.deepEqual(narrative.storytelling.moments, [])
  assert.ok(read.notes.some((note) => note.action.includes('empty collection')))
  assert.equal(validateNcpDocument(read.document).valid, true)

  const design = {
    story: {
      id: 'd',
      title: 'D',
      narratives: [
        {
          id: 'n',
          title: 'N',
          subtext: {
            perspectives: [{ id: 'p', label: 'a label' }],
            players: { nope: true },
            storybeats: { nope: true },
          },
          storytelling: {},
        },
      ],
    },
  }
  assert.equal(detectDialect(design), 'miadi-design')
  const readDesign = readNcp(design)
  assert.deepEqual(readDesign.document.story.narratives[0].subtext.players, [])
  assert.equal(validateNcpDocument(readDesign.document).valid, true)
})

test('F4 — a reorder that repeats or drops an id is refused', () => {
  const story = seedStory()
  assert.throws(() => reorderStorybeats(story, 'demo-n1', ['b1', 'b1', 'b2']), /exactly once/)
  assert.throws(() => reorderStorybeats(story, 'demo-n1', ['b1', 'b2']), /exactly once/)
  assert.throws(() => reorderStorybeats(story, 'demo-n1', ['b1', 'b2', 'b9']), /exactly once|no storybeat/)
  const ok = reorderStorybeats(story, 'demo-n1', ['b3', 'b2', 'b1'])
  assert.equal(ok.narratives[0].subtext.storybeats.length, 3)
})

test('F5 — one unreadable project does not take the listing down', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ncp-f5-'))
  try {
    const store = new JsonStoryStore({ root })
    await store.save(newProject(toNcpDocument(seedStory()), { projectId: 'good' }))
    await store.save(newProject(toNcpDocument(seedStory()), { projectId: 'broken' }))
    await writeFile(join(root, 'broken', 'story.ncp.json'), '{ "story": ', 'utf8')

    const listed = await store.list()
    assert.deepEqual(
      listed.map((entry) => entry.project_id),
      ['good'],
    )
    assert.deepEqual(
      store.problems().map((problem) => problem.project_id),
      ['broken'],
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('F5 — a corrupt sidecar still yields the document', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ncp-f5b-'))
  try {
    const store = new JsonStoryStore({ root })
    await store.save(newProject(toNcpDocument(seedStory()), { projectId: 'demo' }))
    await writeFile(join(root, 'demo', 'project.json'), '{ "updated_at": 5 }', 'utf8')
    const project = await store.get('demo')
    assert.equal(typeof project.updated_at, 'string')
    assert.equal(project.document.story.id, 'demo')
    assert.equal((await store.list()).length, 1)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('F5 — a save leaves no half-written document and no temporary files', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ncp-f5c-'))
  try {
    const store = new JsonStoryStore({ root })
    await store.save(newProject(toNcpDocument(seedStory()), { projectId: 'demo' }))
    const raw = await readFile(join(root, 'demo', 'story.ncp.json'), 'utf8')
    assert.doesNotThrow(() => JSON.parse(raw))
    const names = await readdir(join(root, 'demo'))
    assert.deepEqual(names.sort(), ['project.json', 'story.ncp.json'])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('F6 — two concurrent guarded saves cannot both succeed (JSON)', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ncp-f6-'))
  try {
    const store = new JsonStoryStore({ root })
    const saved = await store.save(newProject(toNcpDocument(seedStory()), { projectId: 'demo' }))
    const first = {
      ...saved,
      document: toNcpDocument(updateStorybeat(saved.document.story, 'demo-n1', 'b1', { summary: 'first' })),
    }
    const second = {
      ...saved,
      document: toNcpDocument(updateStorybeat(saved.document.story, 'demo-n1', 'b1', { summary: 'second' })),
    }

    const results = await Promise.allSettled([
      store.save(first, { expected_updated_at: saved.updated_at }),
      store.save(second, { expected_updated_at: saved.updated_at }),
    ])
    const fulfilled = results.filter((result) => result.status === 'fulfilled')
    const rejected = results.filter((result) => result.status === 'rejected')
    assert.equal(fulfilled.length, 1, 'exactly one guarded save may win')
    assert.equal(rejected.length, 1)
    assert.equal(rejected[0].reason.name, 'StoryStoreConflictError')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('F6 — the Neon guard is part of the statement', async () => {
  const calls = []
  const store = new NeonStoryStore({
    table: 'ncp_story_projects',
    query: async (text, values) => {
      calls.push({ text, values })
      if (text.startsWith('CREATE TABLE')) return []
      if (text.startsWith('SELECT')) {
        return [
          {
            project_id: 'demo',
            document: JSON.stringify(toNcpDocument(seedStory())),
            meta: null,
            created_at: new Date('2026-01-01T00:00:00.000Z'),
            updated_at: new Date('2026-01-02T00:00:00.000Z'),
          },
        ]
      }
      return []
    },
  })

  await assert.rejects(
    () =>
      store.save(newProject(toNcpDocument(seedStory()), { projectId: 'demo' }), {
        expected_updated_at: '2026-01-02T00:00:00.000Z',
      }),
    StoryStoreConflictError,
  )
  const insert = calls.find((call) => call.text.startsWith('INSERT'))
  // Truncated on both sides: the column keeps microseconds, the version a
  // caller carries is an ISO string with milliseconds, and a plain equality
  // would never match a current version (seen against a real Neon database).
  assert.ok(insert.text.includes("date_trunc('milliseconds', ncp_story_projects.updated_at)"))
  assert.ok(insert.text.includes("date_trunc('milliseconds', $5::timestamptz)"))
  assert.equal(insert.values.length, 5)
})

test('F7 — requireCanonicalFields enforces the schema own lists, not two fields', () => {
  const sparse = seedStory()
  assert.equal(validateStory(sparse).valid, true, 'lenient by default')

  const strict = validateStory(sparse, { requireCanonicalFields: true })
  assert.equal(strict.valid, false)
  const missing = new Set(
    strict.errors.filter((issue) => issue.code === 'missing_field').map((issue) => issue.path.split('.').pop()),
  )
  for (const field of ['genre', 'logline', 'illustration', 'tones', 'storytelling', 'perspectives']) {
    assert.ok(missing.has(field), `strict mode did not require \`${field}\``)
  }
  assert.ok(CANONICAL_REQUIRED.storybeat.includes('tones'))
  assert.ok(CANONICAL_REQUIRED.story.includes('genre'))
})

test('F8 — a beat sequence must be an integer at or above the schema minimum', () => {
  assert.equal(SEQUENCE_CONSTRAINTS.minimum, 1)
  assert.deepEqual(SEQUENCE_CONSTRAINTS.ranges.signpost, { minimum: 1, maximum: 4 })
  assert.deepEqual(SEQUENCE_CONSTRAINTS.ranges.event, { minimum: 1, maximum: 64 })
  for (const sequence of [0, -3, 1.5, Number.NaN, '1']) {
    const story = seedStory()
    story.narratives[0].subtext.storybeats[0].sequence = sequence
    const result = validateStory(story)
    assert.equal(result.valid, false, `sequence ${String(sequence)} was accepted`)
    assert.ok(result.errors.some((issue) => issue.path.endsWith('.sequence')))
  }

  // A signpost past 4 is the schema's own maximum: a note by default, an error
  // when the canonical lists are being enforced.
  const past = seedStory()
  past.narratives[0].subtext.storybeats[0].sequence = 9
  const lenient = validateStory(past)
  assert.equal(lenient.valid, true)
  assert.ok(lenient.warnings.some((issue) => issue.code === 'sequence_out_of_range'))
  const strict = validateStory(past, { requireCanonicalFields: true })
  assert.ok(strict.errors.some((issue) => issue.code === 'sequence_out_of_range'))
})

test('F9 — the schema surface does not import the full terminology table', async () => {
  const termsSource = await readFile(new URL('../src/schema/terms.ts', import.meta.url), 'utf8')
  assert.ok(!termsSource.includes('terminology/generated'), 'terms.ts must use the compact map')
  assert.ok(termsSource.includes('generated-terms.js'))

  const compact = await readFile(new URL('../src/schema/generated-terms.ts', import.meta.url), 'utf8')
  const full = await readFile(new URL('../src/terminology/generated.ts', import.meta.url), 'utf8')
  assert.ok(compact.length < full.length / 5, 'the compact map must be far smaller than the table')

  const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
  assert.equal(manifest.sideEffects, false, 'a bundler needs permission to drop unused modules')
})

test('F10 — an unclosed link does not swallow the next one, and many openers stay fast', () => {
  const message = `See [[Beat:b1|start\n\nand then ${formatLink('Player', 'p1', 'Mia')} appears.`
  const links = parseAgentMessage(message).filter((segment) => segment.type === 'link')
  assert.deepEqual(
    links.map((link) => `${link.kind}:${link.id}`),
    ['Player:p1'],
    'the closed link survives an unclosed opener before it',
  )

  const hostile = `${'[[Beat:x|'.repeat(1000)}${'y'.repeat(2000)}`
  const started = Date.now()
  parseAgentMessage(hostile)
  assert.ok(Date.now() - started < 250, 'parsing must not go quadratic on unclosed openers')
})

test('F15 — LINK_PATTERN is not global, so `test` gives the same answer twice', () => {
  const link = formatLink('Beat', 'b1', 'a beat')
  assert.equal(LINK_PATTERN.global, false)
  assert.equal(LINK_PATTERN.test(link), true)
  assert.equal(LINK_PATTERN.test(link), true)
})

test('F13 — read_only survives a round trip and refuses writes', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ncp-f13-'))
  try {
    const store = new JsonStoryStore({ root })
    const project = { ...newProject(toNcpDocument(seedStory()), { projectId: 'locked' }), read_only: true }
    const saved = await store.save(project)
    assert.equal(saved.read_only, true)
    const reread = await store.get('locked')
    assert.equal(reread.read_only, true)
    await assert.rejects(() => store.save(reread), StoryStoreReadOnlyError)
    await assert.rejects(() => store.remove('locked'), StoryStoreReadOnlyError)
    assert.equal((await store.list())[0].read_only, true)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('F14 — the React renderer declares itself a client component', async () => {
  const built = await readFile(new URL('../dist/graph/react/story-graph.js', import.meta.url), 'utf8')
  assert.ok(built.startsWith("'use client'"))
  const entry = await readFile(new URL('../dist/graph/react/index.js', import.meta.url), 'utf8')
  assert.ok(entry.startsWith("'use client'"))
})

test('F17 — a patch cannot change a beat id, and tones can be cleared', () => {
  const story = seedStory()
  const attempted = updateStorybeat(story, 'demo-n1', 'b1', { id: 'b2', summary: 'renamed' })
  const ids = attempted.narratives[0].subtext.storybeats.map((beat) => beat.id)
  assert.deepEqual(ids, ['b1', 'b2', 'b3'], 'the id is identity and is not patchable')
  assert.equal(attempted.narratives[0].subtext.storybeats[0].summary, 'renamed')

  const toned = updateStorybeat(story, 'demo-n1', 'b1', {
    tones: { abstraction: 'action', spatial: 'power', temporal: 'integration' },
  })
  assert.equal(toned.narratives[0].subtext.storybeats[0].tones.spatial, 'power')
  const cleared = updateStorybeat(toned, 'demo-n1', 'b1', { tones: null })
  assert.equal(cleared.narratives[0].subtext.storybeats[0].tones, undefined)
})

test('F18 — removing something that is not there says so, as updating does', () => {
  const story = seedStory()
  assert.throws(() => removeStorybeat(story, 'demo-n1', 'nope'), /no storybeat with id `nope`/)
  assert.throws(() => removeElement(story, 'demo-n1', 'players', 'nope'), /no players element with id `nope`/)
  assert.equal(removeStorybeat(story, 'demo-n1', 'b1').narratives[0].subtext.storybeats.length, 2)
})

test('upsertDynamic replaces the canonical fields instead of merging them', () => {
  const story = upsertDynamic(seedStory(), 'demo-n1', {
    id: 'd1',
    dynamic: 'story_outcome',
    vector: 'success',
  })
  assert.equal(story.narratives[0].subtext.dynamics[0].vector, 'success')
  const cleared = upsertDynamic(story, 'demo-n1', { id: 'd1', custom_dynamic: 'Fear to Courage' })
  assert.equal(cleared.narratives[0].subtext.dynamics[0].dynamic, undefined)
  assert.equal(cleared.narratives[0].subtext.dynamics[0].vector, undefined)
  assert.equal(cleared.narratives[0].subtext.dynamics[0].custom_dynamic, 'Fear to Courage')
})

test('canonicalizeTerms still leaves a canonical document untouched after the fixes', () => {
  const document = toNcpDocument(seedStory())
  const once = canonicalizeTerms(document)
  assert.equal(once.notes.length, 0)
  assert.deepEqual(once.document, document)
})
