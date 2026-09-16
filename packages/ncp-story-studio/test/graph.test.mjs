import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TONE_COLORS, TONE_FALLBACK, layoutNarrative, layoutToSvg, toneRingColors } from '../dist/graph/index.js'

function narrative(beats) {
  return {
    id: 'n1',
    title: 'Narrative',
    subtext: { perspectives: [], players: [], dynamics: [], storypoints: [], storybeats: beats },
    storytelling: { overviews: [], moments: [] },
  }
}

const beat = (id, sequence, tones) => ({
  id,
  appreciation: 'signpost',
  sequence,
  narrative_function: 'sense_of_self',
  tones,
  perspectives: [{ perspective_id: 'p1' }],
})

test('nodes are laid out in sequence order, whatever the array order', () => {
  const layout = layoutNarrative(narrative([beat('b2', 2), beat('b1', 1), beat('b3', 3)]))
  assert.deepEqual(
    layout.nodes.map((node) => node.id),
    ['b1', 'b2', 'b3'],
  )
  assert.ok(layout.nodes[1].x > layout.nodes[0].x)
  assert.equal(layout.links.length, 2)
  assert.equal(layout.links[0].fromId, 'b1')
  assert.equal(layout.links[0].toId, 'b2')
  assert.ok(layout.links[0].path.startsWith('M '))
})

test('spacing options move the geometry and the canvas width', () => {
  const wide = layoutNarrative(narrative([beat('b1', 1), beat('b2', 2)]), { beatSpacing: 500, paddingX: 50 })
  assert.equal(wide.nodes[0].x, 50)
  assert.equal(wide.nodes[1].x, 550)
  assert.equal(wide.width, 600)
})

test('an empty narrative lays out without nodes and without throwing', () => {
  const layout = layoutNarrative(narrative([]))
  assert.equal(layout.nodes.length, 0)
  assert.equal(layout.links.length, 0)
  assert.ok(layout.width > 0)
})

test('tone rings take their colors from the tone axes, and fall back visibly', () => {
  const toned = layoutNarrative(
    narrative([beat('b1', 1, { abstraction: 'action', spatial: 'power', temporal: 'integration' })]),
  )
  assert.equal(toned.nodes[0].hasTones, true)
  assert.equal(toned.nodes[0].ringColors.abstraction, TONE_COLORS.abstraction.action)
  assert.equal(toned.nodes[0].ringColors.spatial, TONE_COLORS.spatial.power)
  assert.equal(toned.nodes[0].ringColors.temporal, TONE_COLORS.temporal.integration)

  const untoned = layoutNarrative(narrative([beat('b1', 1)]))
  assert.equal(untoned.nodes[0].hasTones, false)
  assert.equal(untoned.nodes[0].ringColors.spatial, TONE_FALLBACK)
  assert.deepEqual(toneRingColors(undefined), {
    abstraction: TONE_FALLBACK,
    spatial: TONE_FALLBACK,
    temporal: TONE_FALLBACK,
  })
})

test('ring radii grow outward from the node', () => {
  const layout = layoutNarrative(narrative([beat('b1', 1)]), { nodeRadius: 20, ringGap: 10 })
  assert.deepEqual(layout.nodes[0].ringRadii, [20, 30, 40])
})

test('the narrative function becomes a readable node title', () => {
  const layout = layoutNarrative(narrative([beat('b1', 1)]))
  assert.equal(layout.nodes[0].title, 'sense of self')
})

test('a layout renders as standalone SVG with one group per beat', () => {
  const layout = layoutNarrative(narrative([beat('b1', 1), beat('b2', 2)]))
  const svg = layoutToSvg(layout)
  assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'))
  assert.ok(svg.endsWith('</svg>'))
  assert.equal(svg.match(/<circle/g).length, 6, 'three rings per beat')
  assert.equal(svg.match(/<path/g).length, 1, 'one connector')
})

test('SVG output escapes text it did not write', () => {
  const risky = narrative([{ ...beat('b1', 1), narrative_function: '<script>alert("x")</script>' }])
  const svg = layoutToSvg(layoutNarrative(risky))
  assert.ok(!svg.includes('<script>'))
  assert.ok(svg.includes('&lt;script&gt;'))
})

test('a node describes itself in words, not only in colour', () => {
  const layout = layoutNarrative(
    narrative([beat('b1', 1, { abstraction: 'action', spatial: 'power', temporal: 'integration' })]),
  )
  const node = layout.nodes[0]
  assert.ok(node.description.includes('signpost 1'))
  assert.ok(node.description.includes('sense of self'))
  assert.ok(node.description.includes('action / power / integration'))
  assert.deepEqual(node.tones, { abstraction: 'action', spatial: 'power', temporal: 'integration' })

  const untoned = layoutNarrative(narrative([beat('b1', 1)])).nodes[0]
  assert.ok(untoned.description.includes('no tones'))
  assert.equal(untoned.tones, undefined)
})

test('the SVG carries each node description as a title', () => {
  const svg = layoutToSvg(layoutNarrative(narrative([beat('b1', 1), beat('b2', 2)])))
  assert.equal(svg.match(/<title>/g).length, 2)
})

test('the legend names every ring and colour the graph can draw', async () => {
  const { TONE_LEGEND } = await import('../dist/graph/index.js')
  assert.equal(TONE_LEGEND.length, 12, 'three axes, four values each')
  assert.deepEqual(
    [...new Set(TONE_LEGEND.map((entry) => `${entry.ring}:${entry.axis}`))].sort(),
    ['1:abstraction', '2:spatial', '3:temporal'],
  )
  for (const entry of TONE_LEGEND) {
    assert.match(entry.color, /^#[0-9a-f]{6}$/i)
    assert.ok(entry.value.length > 0)
  }
})

test('the card layout leaves room above and below the line', async () => {
  // The renderer's defaults must place a node far enough from the top and
  // bottom that a 300px card and a tone panel both fit inside the canvas.
  const layout = layoutNarrative(narrative([beat('b1', 1), beat('b2', 2)]), {
    beatSpacing: 360,
    centerY: 360,
    height: 720,
    paddingX: 200,
  })
  assert.equal(layout.nodes[0].x, 200)
  assert.equal(layout.nodes[1].x, 560)
  assert.equal(layout.centerY, 360)
  assert.ok(layout.height - layout.centerY > 300, 'room under the line for the tone panel')
  assert.ok(layout.centerY > 300, 'room above the line for the card')
})
