import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  CONTEXT_END,
  CONTEXT_START,
  LINK_VIEW,
  PERSONAS,
  StaticAgentModel,
  buildLatticeContext,
  buildSystemInstruction,
  checkLinks,
  formatLink,
  parseAgentMessage,
  runAgentTurn,
  storyDigest,
  stripLinks,
} from '../dist/agents/index.js'

function story() {
  return {
    id: 's1',
    title: 'Demo',
    genre: 'drama',
    logline: 'one line',
    narratives: [
      {
        id: 'n1',
        title: 'Narrative',
        subtext: {
          perspectives: [{ id: 'p1', author_structural_pov: 'i', summary: 'Main Character' }],
          players: [{ id: 'pl1', name: 'Mia', role: 'protagonist' }],
          dynamics: [{ id: 'd1', dynamic: 'story_outcome', vector: 'success' }],
          storypoints: [{ id: 'sp1', appreciation: 'story_goal', narrative_function: 'future' }],
          storybeats: [
            {
              id: 'b1',
              appreciation: 'signpost',
              sequence: 1,
              narrative_function: 'past',
              summary: 'the feedback lands',
              tones: { abstraction: 'situation', spatial: 'resistance', temporal: 'expression' },
            },
          ],
        },
        storytelling: { overviews: [], moments: [{ id: 'm1', setting: 'a room' }] },
      },
    ],
  }
}

test('a link round-trips through format and parse', () => {
  const raw = formatLink('Beat', 'b1', 'the feedback lands')
  assert.equal(raw, '[[Beat:b1|the feedback lands]]')
  const segments = parseAgentMessage(`Look at ${raw} closely.`)
  assert.equal(segments.length, 3)
  assert.deepEqual(segments[0], { type: 'text', text: 'Look at ' })
  assert.equal(segments[1].type, 'link')
  assert.equal(segments[1].kind, 'Beat')
  assert.equal(segments[1].id, 'b1')
  assert.equal(segments[1].label, 'the feedback lands')
  assert.equal(segments[1].view, 'storybeats')
  assert.deepEqual(segments[2], { type: 'text', text: ' closely.' })
})

test('every link kind names the view it opens', () => {
  assert.deepEqual(LINK_VIEW, {
    Beat: 'storybeats',
    Player: 'players',
    Perspective: 'perspectives',
    Point: 'storypoints',
  })
})

test('several links in one message are parsed in order', () => {
  const message = `${formatLink('Player', 'pl1', 'Mia')} meets ${formatLink('Point', 'sp1', 'the goal')}`
  const links = parseAgentMessage(message).filter((segment) => segment.type === 'link')
  assert.deepEqual(
    links.map((link) => link.id),
    ['pl1', 'sp1'],
  )
  assert.equal(stripLinks(message), 'Mia meets the goal')
})

test('text that only looks like a link is left alone', () => {
  const message = 'Brackets [[like this]] and [[Unknown:x|y]] stay as text.'
  const segments = parseAgentMessage(message)
  assert.equal(segments.length, 1)
  assert.equal(segments[0].type, 'text')
})

test('a link to a missing element is reported as unresolved', () => {
  const message = `${formatLink('Beat', 'b1', 'real')} and ${formatLink('Beat', 'ghost', 'not real')}`
  const checks = checkLinks(message, story())
  assert.deepEqual(
    checks.map((check) => [check.link.id, check.resolved]),
    [
      ['b1', true],
      ['ghost', false],
    ],
  )
})

test('the lattice context is wrapped in the markers the studio uses', () => {
  const context = buildLatticeContext(story())
  assert.equal(context.mode, 'full')
  assert.ok(context.text.startsWith(CONTEXT_START))
  assert.ok(context.text.trimEnd().endsWith(CONTEXT_END))
  assert.ok(context.text.includes('"b1"'))
})

test('a story can be carried as a digest instead of the whole document', () => {
  const context = buildLatticeContext(story(), { digestAbove: 10 })
  assert.equal(context.mode, 'digest')
  assert.ok(context.text.includes('storybeats:'))
  assert.ok(!context.text.includes('"schema_version"'))

  const digest = storyDigest(story())
  assert.ok(digest.includes('pl1=Mia [protagonist]'))
  assert.ok(digest.includes('story_outcome=success'))
  assert.ok(digest.includes('tones=situation/resistance/expression'))
  assert.ok(digest.includes('completeness:'))
})

test('the system instruction names the personas and the one output rule', () => {
  const instruction = buildSystemInstruction(['mia', 'miette'])
  assert.ok(instruction.includes(PERSONAS.mia.display))
  assert.ok(instruction.includes(PERSONAS.miette.display))
  assert.ok(!instruction.includes(PERSONAS.ava8.display))
  assert.ok(instruction.includes('[[Beat:beat-id|what it is]]'))
  assert.ok(instruction.includes('Never print a raw element id'))
  assert.ok(buildSystemInstruction(['mia'], 'Decline sacred content.').includes('Decline sacred content.'))
})

test('Ava8 is registered as the musical reading position', () => {
  assert.ok(PERSONAS.ava8.role.toLowerCase().includes('musical'))
  assert.ok(PERSONAS.ava8.focus.toLowerCase().includes('motif'))
})

test('a turn records which model answered and how the story was carried', async () => {
  const model = new StaticAgentModel(`Read ${formatLink('Beat', 'b1', 'the first signpost')}.`, 'test-model')
  const captured = []
  const recording = {
    id: model.id,
    generate: async (input) => {
      captured.push(input)
      return model.generate(input)
    },
  }
  const response = await runAgentTurn(recording, {
    story: story(),
    message: 'What happens first?',
    history: [
      { role: 'user', content: 'hello' },
      { role: 'agent', content: 'ready' },
    ],
    personas: ['mia'],
  })

  assert.equal(response.provenance.model_id, 'test-model')
  assert.equal(response.provenance.context_mode, 'full')
  assert.deepEqual(response.provenance.personas, ['mia'])
  assert.ok(response.provenance.context_characters > 0)
  assert.equal(response.links.length, 1)
  assert.equal(response.links[0].resolved, true)
  assert.equal(response.segments.filter((segment) => segment.type === 'link').length, 1)

  assert.deepEqual(captured[0].history, [
    { role: 'user', text: 'hello' },
    { role: 'model', text: 'ready' },
  ])
  assert.ok(captured[0].prompt.includes('What happens first?'))
  assert.ok(captured[0].prompt.includes(CONTEXT_START))
})

test('a story can bring reading positions of its own', () => {
  const owl = {
    id: 'wise-owl',
    glyph: '🦉',
    display: 'The Wise Owl',
    role: 'Guest reader for this story',
    focus: 'What the orchestration costs the orchestrator',
    voice: 'Slow and few words.',
    color: '#a16207',
  }
  const instruction = buildSystemInstruction(['mia', 'wise-owl'], undefined, [owl])
  assert.ok(instruction.includes('The Wise Owl'))
  assert.ok(instruction.includes('🦉'))
  assert.ok(instruction.includes('Mia'))

  // An unknown id with nothing registered is dropped rather than crashing.
  assert.doesNotThrow(() => buildSystemInstruction(['nobody']))
  assert.ok(buildSystemInstruction(['nobody']).includes('Mia'), 'falls back to the built-in roster')
})

test('the whole story travels by default; a digest is opt-in or for very large documents', () => {
  const big = story()
  // Roughly the size of the studio's own seed story.
  big.narratives[0].subtext.storybeats[0].storytelling = 'x'.repeat(90_000)
  assert.equal(buildLatticeContext(big).mode, 'full', 'an 80k story is not digested')
  assert.equal(buildLatticeContext(big, { mode: 'digest' }).mode, 'digest')
  assert.equal(buildLatticeContext(big, { digestAbove: 1000 }).mode, 'digest')
})

test('personas can be read off a project metadata blob, and rubbish is dropped', async () => {
  const { readPersonas } = await import('../dist/agents/index.js')
  const good = {
    id: 'tushell',
    glyph: '🌊',
    display: 'Tushell',
    role: 'Keeper of Echoes',
    focus: 'orchestration',
    voice: 'grounded',
    color: '#0ea5e9',
  }
  assert.deepEqual(readPersonas([good]), [good])
  assert.deepEqual(readPersonas([{ ...good, voice: '' }]), [], 'an empty field is not a persona')
  assert.deepEqual(readPersonas([{ id: 'x' }, null, 'nope', 42]), [])
  assert.deepEqual(readPersonas(undefined), [])
  assert.deepEqual(readPersonas('a string'), [])
})

test('the stories that had guest voices in the prototype still have them', async () => {
  const { FIXTURES, GUEST_PERSONAS } = await import('../dist/fixtures/catalog.js')
  const byId = Object.fromEntries(FIXTURES.map((entry) => [entry.id, entry]))
  assert.deepEqual(
    byId['tushell-orchestra'].guest_personas.map((persona) => persona.id),
    ['tushell', 'wise-owl'],
  )
  for (const id of ['keeper-initiation', 'bridge-walker', 'archive-keeper']) {
    assert.deepEqual(
      byId[id].guest_personas.map((persona) => persona.id),
      ['miawapaskone', 'yazhi'],
      `${id} carries the Keeper Chronicles voices`,
    )
  }
  assert.equal(byId['echoes-of-the-past'].guest_personas, undefined, 'a story without guests has none')
  assert.equal(GUEST_PERSONAS.yazhi.glyph, '🪶')
})

test('a guest persona reaches the system instruction through a turn', async () => {
  const { GUEST_PERSONAS } = await import('../dist/fixtures/catalog.js')
  const captured = []
  const model = {
    id: 'test',
    generate: async (input) => {
      captured.push(input)
      return 'ok'
    },
  }
  await runAgentTurn(model, {
    story: story(),
    message: 'who is here?',
    personas: ['mia', 'tushell'],
    extraPersonas: [GUEST_PERSONAS.tushell],
  })
  assert.ok(captured[0].system.includes('Tushell'))
  assert.ok(captured[0].system.includes('🌊'))
})
