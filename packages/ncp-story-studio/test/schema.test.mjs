import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  COMPLETENESS_TARGETS,
  DECLARED_EXTENSIONS,
  NCP_SCHEMA_VERSION,
  STORYPOINT_APPRECIATIONS,
  STORYBEAT_NARRATIVE_FUNCTIONS,
  findBeat,
  isDeclaredExtension,
  orderedBeats,
  primaryNarrative,
  storyCompleteness,
  summarizeStory,
  toNcpDocument,
  validateNcpDocument,
  validateStory,
} from '../dist/schema/index.js'

function story(overrides = {}) {
  return {
    id: 's1',
    title: 'A story',
    genre: 'drama',
    logline: 'one line',
    created_at: '2026-01-01T00:00:00.000Z',
    narratives: [
      {
        id: 'n1',
        title: 'Narrative one',
        subtext: {
          perspectives: [{ id: 'p-they', author_structural_pov: 'they', summary: 'Objective Story' }],
          players: [{ id: 'pl1', name: 'Mia', role: 'protagonist', perspectives: [{ perspective_id: 'p-they' }] }],
          dynamics: [{ id: 'd1', dynamic: 'story_outcome', vector: 'success' }],
          storypoints: [{ id: 'sp1', appreciation: 'story_goal', narrative_function: 'future' }],
          storybeats: [
            {
              id: 'b1',
              appreciation: 'signpost',
              sequence: 1,
              narrative_function: 'past',
              tones: { abstraction: 'situation', spatial: 'potential', temporal: 'expression' },
              perspectives: [{ perspective_id: 'p-they' }],
            },
            {
              id: 'b2',
              appreciation: 'signpost',
              sequence: 2,
              narrative_function: 'memory',
              tones: { abstraction: 'action', spatial: 'current', temporal: 'integration' },
              perspectives: [{ perspective_id: 'p-they' }],
            },
          ],
        },
        storytelling: {
          overviews: [{ id: 'o1', summary: 'overview' }],
          moments: [{ id: 'm1', summary: 'a moment', storybeats: [{ sequence: 1, storybeat_id: 'b1' }] }],
        },
      },
    ],
    ...overrides,
  }
}

test('the generated enums come from the canonical schema', () => {
  assert.equal(STORYPOINT_APPRECIATIONS.length, 29)
  assert.equal(STORYBEAT_NARRATIVE_FUNCTIONS.length, 144)
  assert.ok(STORYPOINT_APPRECIATIONS.includes('story_goal'))
})

test('a well-formed story validates clean', () => {
  const result = validateNcpDocument(toNcpDocument(story()))
  assert.equal(result.valid, true, JSON.stringify(result.errors, null, 2))
  assert.equal(result.errors.length, 0)
  assert.deepEqual(result.counts, {
    narratives: 1,
    perspectives: 1,
    players: 1,
    dynamics: 1,
    storypoints: 1,
    storybeats: 2,
    overviews: 1,
    moments: 1,
  })
})

test('toNcpDocument stamps the version this package writes', () => {
  assert.equal(toNcpDocument(story()).schema_version, NCP_SCHEMA_VERSION)
})

test('a missing schema_version is an error on a document', () => {
  const result = validateNcpDocument({ story: story() })
  assert.equal(result.valid, false)
  assert.ok(result.errors.some((issue) => issue.path === '$.schema_version' && issue.code === 'missing_field'))
})

test('a dangling perspective reference is reported with its path', () => {
  const broken = story()
  broken.narratives[0].subtext.players[0].perspectives = [{ perspective_id: 'nope' }]
  const result = validateStory(broken)
  const issue = result.errors.find((candidate) => candidate.code === 'dangling_reference')
  assert.ok(issue)
  assert.equal(issue.path, '$.story.narratives[0].subtext.players[0].perspectives[0].perspective_id')
})

test('a duplicate id is reported once, on the second element', () => {
  const broken = story()
  broken.narratives[0].subtext.players.push({ id: 'pl1', name: 'Twin', role: 'double' })
  const result = validateStory(broken)
  const issues = result.errors.filter((candidate) => candidate.code === 'duplicate_id')
  assert.equal(issues.length, 1)
  assert.equal(issues[0].path, '$.story.narratives[0].subtext.players[1].id')
})

test('an unknown enum value is an error, and a declared custom value is a warning', () => {
  const invented = story()
  invented.narratives[0].subtext.storypoints[0].appreciation = 'the-wound'
  const strict = validateStory(invented)
  assert.equal(strict.valid, false)
  assert.ok(strict.errors.some((issue) => issue.code === 'unknown_enum_value'))

  invented.narratives[0].subtext.storypoints[0].custom_appreciation = 'The Wound'
  const declared = validateStory(invented)
  assert.equal(declared.valid, true, JSON.stringify(declared.errors))
  assert.ok(declared.warnings.some((issue) => issue.code === 'unknown_enum_value'))
  assert.ok(declared.extensions_used.includes('storypoint.custom_appreciation'))
})

test('sequence uniqueness is per series and per perspective, not per narrative', () => {
  const twoSeries = story()
  const beats = twoSeries.narratives[0].subtext.storybeats
  beats.push({ ...beats[0], id: 'b3', appreciation: 'progression', sequence: 1 })
  const ok = validateStory(twoSeries)
  assert.equal(
    ok.errors.filter((issue) => issue.code === 'duplicate_sequence').length,
    0,
    'signpost 1 and progression 1 are different series',
  )

  beats.push({ ...beats[0], id: 'b4', appreciation: 'signpost', sequence: 1 })
  const clash = validateStory(twoSeries)
  assert.equal(clash.errors.filter((issue) => issue.code === 'duplicate_sequence').length, 1)
})

test('a sequence clash names the beats that share the place, once per clash', () => {
  const clashing = story()
  const beats = clashing.narratives[0].subtext.storybeats
  const first = beats[0]
  beats.push({ ...first, id: 'twin', sequence: first.sequence })
  const twice = validateStory(clashing).errors.filter((issue) => issue.code === 'duplicate_sequence')
  assert.equal(twice.length, 1)
  assert.deepEqual([...twice[0].elementIds].sort(), [first.id, 'twin'].sort())
  assert.match(twice[0].message, /used twice/)

  beats.push({ ...first, id: 'triplet', sequence: first.sequence })
  const thrice = validateStory(clashing).errors.filter((issue) => issue.code === 'duplicate_sequence')
  assert.equal(thrice.length, 1, 'three beats on one place is one clash, not two')
  assert.equal(thrice[0].elementIds.length, 3)
  assert.match(thrice[0].message, /used 3 times/)
})

test('extensions can be disallowed', () => {
  const extended = story()
  extended.narratives[0].subtext.perspectives[0].throughline = 'Objective Story'
  assert.equal(validateStory(extended).valid, true)
  const strict = validateStory(extended, { allowExtensions: false })
  assert.equal(strict.valid, false)
  assert.ok(strict.errors.some((issue) => issue.code === 'extension_not_allowed'))
})

test('requireCanonicalFields enforces the schema own required list', () => {
  const sparse = story()
  sparse.narratives[0].subtext.players[0].role = ''
  assert.equal(validateStory(sparse).valid, true, 'role is only recommended by default')
  assert.equal(validateStory(sparse, { requireCanonicalFields: true }).valid, false)
})

test('every declared extension is discoverable by element and field', () => {
  assert.ok(DECLARED_EXTENSIONS.length >= 5)
  for (const extension of DECLARED_EXTENSIONS) {
    assert.equal(isDeclaredExtension(extension.element, extension.field), true)
    assert.equal(extension.id, `${extension.element}.${extension.field}`)
  }
  assert.equal(isDeclaredExtension('player', 'not_a_field'), false)
})

test('helpers read the story without mutating it', () => {
  const subject = story()
  subject.narratives[0].subtext.storybeats.reverse()
  const ordered = orderedBeats(subject.narratives[0])
  assert.deepEqual(
    ordered.map((beat) => beat.id),
    ['b1', 'b2'],
  )
  assert.equal(subject.narratives[0].subtext.storybeats[0].id, 'b2', 'input order is untouched')
  assert.equal(primaryNarrative(subject).id, 'n1')
  assert.equal(findBeat(subject, 'b2').narrative.id, 'n1')
  assert.equal(findBeat(subject, 'missing'), undefined)
})

test('a summary carries the counts a project list shows', () => {
  const summary = summarizeStory(story(), '2026-02-02T00:00:00.000Z')
  assert.equal(summary.narrative_count, 1)
  assert.equal(summary.beat_count, 2)
  assert.equal(summary.last_modified, '2026-02-02T00:00:00.000Z')
})

test('completeness measures against named targets', () => {
  const completeness = storyCompleteness(story())
  assert.equal(completeness.toned_beats, 1, 'both beats carry tones')
  assert.equal(completeness.perspectives, 1 / COMPLETENESS_TARGETS.perspectives)
  assert.ok(completeness.overall > 0 && completeness.overall < 1)
})
