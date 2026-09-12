import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  canonicalDynamic,
  canonicalNarrativeFunction,
  canonicalStorypointAppreciation,
  canonicalVector,
  canonicalizeTerms,
  detectDialect,
  normalizeNcpInput,
  povForContext,
  readNcp,
  snakeCase,
  validateNcpDocument,
} from '../dist/schema/index.js'

test('display labels map to canonical identifiers through the terminology', () => {
  assert.equal(snakeCase('Main Character Resolve'), 'main_character_resolve')
  assert.equal(canonicalDynamic('Story Outcome'), 'story_outcome')
  assert.equal(canonicalDynamic('Main Character Resolve'), 'main_character_resolve')
  assert.equal(canonicalVector('Success'), 'success')
  assert.equal(canonicalVector('Dopamine'), 'linear', 'legacy label routes through the alignment table')
  assert.equal(canonicalStorypointAppreciation('Main Character Symptom'), 'symptom')
  assert.equal(canonicalStorypointAppreciation('Story Goal'), 'story_goal')
  assert.equal(canonicalNarrativeFunction('Sense of Self', 'storybeat'), 'sense_of_self')
  assert.equal(canonicalNarrativeFunction('Not A Function', 'storybeat'), undefined)
  assert.equal(povForContext('Objective Story'), 'they')
  assert.equal(povForContext('Main Character'), 'i')
})

test('a canonical document is detected and left in place', () => {
  const input = {
    schema_version: '1.1.0',
    story: {
      id: 's',
      title: 'T',
      narratives: [
        {
          id: 'n',
          title: 'N',
          subtext: { perspectives: [], players: [], dynamics: [], storypoints: [], storybeats: [] },
          storytelling: { overviews: [], moments: [] },
        },
      ],
    },
  }
  assert.equal(detectDialect(input), 'canonical')
  const result = readNcp(input)
  assert.equal(result.dialect, 'canonical')
  assert.equal(result.notes.length, 0)
  assert.equal(result.document.story.id, 's')
})

test('narratives beside the story are moved under it, with a note', () => {
  const { document, notes } = normalizeNcpInput({
    story: { id: 's', title: 'T' },
    narratives: [{ id: 'n', title: 'N' }],
  })
  assert.equal(document.story.narratives.length, 1)
  assert.ok(notes.some((note) => note.action.includes('moved top-level')))
  assert.deepEqual(document.story.narratives[0].subtext.players, [])
  assert.ok(notes.some((note) => note.path.endsWith('subtext.players')))
})

test('the subtxt-export dialect resolves perspectives through context', () => {
  const input = {
    story: { id: 'sx', title: 'Export' },
    narratives: [
      {
        id: 'n',
        title: 'N',
        subtext: {
          perspectives: { they: [{ id: 'os', author_structural_pov: 'they', summary: 'Objective Story' }] },
          players: [
            {
              id: 'pl',
              name: 'Someone',
              role: 'role',
              context: 'Objective Story',
              perspectives: { perspective_id: 'does-not-exist' },
            },
          ],
          storypoints: [],
          storybeats: [
            {
              id: '[[ internal id ]]',
              context: 'Objective Story',
              appreciation: 'Signpost',
              sequence: null,
              narrative_function: 'Past',
            },
          ],
        },
      },
    ],
  }
  assert.equal(detectDialect(input), 'subtxt-export')
  const { document, notes } = readNcp(input)
  const narrative = document.story.narratives[0]
  assert.deepEqual(narrative.subtext.players[0].perspectives, [{ perspective_id: 'os' }])
  assert.ok(notes.some((note) => note.action.includes('matches no declared perspective')))

  const beat = narrative.subtext.storybeats[0]
  assert.equal(beat.id, 'beat-1', 'a placeholder id is replaced')
  assert.equal(beat.sequence, 1)
  assert.equal(beat.appreciation, 'signpost')
  assert.equal(beat.narrative_function, 'past')
  assert.equal(validateNcpDocument(document).valid, true, JSON.stringify(validateNcpDocument(document).errors))
})

test('an unnumbered beat is numbered after its own series, never over it', () => {
  const input = {
    story: { id: 'sx', title: 'Export' },
    narratives: [
      {
        id: 'n',
        title: 'N',
        subtext: {
          perspectives: { they: [{ id: 'os', author_structural_pov: 'they', summary: 'Objective Story' }] },
          storybeats: [
            { id: 'a', context: 'Objective Story', appreciation: 'Progression', sequence: 1, narrative_function: 'Past' },
            { id: 'b', context: 'Objective Story', appreciation: 'Progression', sequence: 2, narrative_function: 'Past' },
            { id: 'c', context: 'Objective Story', appreciation: 'Progression', sequence: null, narrative_function: 'Past' },
          ],
        },
      },
    ],
  }
  const { document } = readNcp(input)
  const sequences = document.story.narratives[0].subtext.storybeats.map((beat) => beat.sequence)
  assert.deepEqual(sequences, [1, 2, 3])
})

test('the miadi-design dialect maps design fields onto NCP fields', () => {
  const input = {
    story: {
      id: 'design',
      title: 'Catalyst',
      date_written: '2025-11-01',
      narratives: [
        {
          id: 'n',
          title: 'N',
          subtext: {
            perspectives: [{ id: 'pp', label: 'Creative Self vs Perfectionism', description: 'the tension' }],
            players: [{ id: 'pm', name: 'Mia', structural_role: 'Protagonist', function: 'the artist', wound: 'fear' }],
            dynamics: [{ id: 'dd', label: 'Fear to Courage', description: 'the arc', manifestation: 'how it shows' }],
            storypoints: [{ id: 'sp', label: 'The Wound: fear of being seen', description: 'what it costs' }],
            storybeats: [
              {
                id: 'beat_01',
                sequence: 1,
                event: 'Critique circle gives harsh feedback',
                emotional_weight: 'Devastating',
                structural_function: 'Inciting incident',
              },
            ],
          },
          storytelling: {
            overviews: [{ id: 'ov', title: 'Act one', description: 'what happens' }],
            moments: [{ id: 'mo', title: 'The circle', scene_summary: 'a room', beat_references: ['beat_01'] }],
          },
        },
      ],
    },
  }
  assert.equal(detectDialect(input), 'miadi-design')
  const { document, notes } = readNcp(input)
  const narrative = document.story.narratives[0]
  assert.equal(narrative.subtext.perspectives[0].summary, 'Creative Self vs Perfectionism')
  assert.equal(narrative.subtext.players[0].role, 'Protagonist')
  assert.deepEqual(narrative.subtext.players[0].motivations, [{ narrative_function: 'wound', illustration: 'fear' }])
  assert.equal(narrative.subtext.dynamics[0].dynamic, undefined)
  assert.equal(narrative.subtext.dynamics[0].custom_dynamic, 'Fear to Courage')
  assert.equal(narrative.subtext.storypoints[0].custom_appreciation, 'The Wound')
  const beat = narrative.subtext.storybeats[0]
  assert.equal(beat.illustration, 'Critique circle gives harsh feedback')
  assert.ok(beat.storytelling.includes('Emotional weight: Devastating'))
  assert.equal(document.story.created_at, '2025-11-01')
  assert.deepEqual(narrative.storytelling.moments[0].storybeats, [{ sequence: 1, storybeat_id: 'beat_01' }])
  assert.ok(notes.length > 0, 'every adaptation is reported')
  assert.equal(validateNcpDocument(document).valid, true, JSON.stringify(validateNcpDocument(document).errors))
})

test('storyOverrides fill in what a source does not carry', () => {
  const { document } = readNcp(
    { story: { id: 's', title: 'T', narratives: [] } },
    { storyOverrides: { genre: 'drama', logline: 'a line' } },
  )
  assert.equal(document.story.genre, 'drama')
  assert.equal(document.story.logline, 'a line')
})

test('canonicalizeTerms is idempotent', () => {
  const input = {
    schema_version: '1.1.0',
    story: {
      id: 's',
      title: 'T',
      narratives: [
        {
          id: 'n',
          title: 'N',
          subtext: {
            perspectives: [],
            players: [],
            dynamics: [{ id: 'd', dynamic: 'Story Outcome', vector: 'Success' }],
            storypoints: [],
            storybeats: [],
          },
          storytelling: { overviews: [], moments: [] },
        },
      ],
    },
  }
  const once = canonicalizeTerms(input)
  assert.equal(once.document.story.narratives[0].subtext.dynamics[0].dynamic, 'story_outcome')
  assert.equal(once.notes.length, 2)
  const twice = canonicalizeTerms(once.document)
  assert.equal(twice.notes.length, 0)
  assert.deepEqual(twice.document, once.document)
})
