import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import {
  TONE_COLORS,
  TONE_FALLBACK,
  layoutNarrative,
  layoutToSvg,
  nearestNodeIndex,
  scrollLeftForNode,
  scrubIndex,
  toneRingColors,
  visibleNodeRange,
} from '../dist/graph/index.js'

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

// Mobile navigation (2026-09-19): the geometry a phone needs to move along the
// line — which beat is under the centre, where to scroll to centre one, and
// which beat a finger on a scrubber strip is over.

test('the nearest node to a position is the beat under it, ties going left', () => {
  const layout = layoutNarrative(narrative([beat('b1', 1), beat('b2', 2), beat('b3', 3)]), {
    beatSpacing: 100,
    paddingX: 50,
  })
  // nodes at x = 50, 150, 250
  assert.equal(nearestNodeIndex(layout, -1000), 0)
  assert.equal(nearestNodeIndex(layout, 50), 0)
  assert.equal(nearestNodeIndex(layout, 99), 0)
  assert.equal(nearestNodeIndex(layout, 100), 0, 'exactly between two beats keeps the earlier one')
  assert.equal(nearestNodeIndex(layout, 101), 1)
  assert.equal(nearestNodeIndex(layout, 260), 2)
  assert.equal(nearestNodeIndex(layout, 1e6), 2)
  assert.equal(nearestNodeIndex(layoutNarrative(narrative([])), 10), -1)
})

test('centring a beat scrolls to it, clamped to what the canvas can scroll', () => {
  const beats = Array.from({ length: 10 }, (_, index) => beat(`b${index + 1}`, index + 1))
  const layout = layoutNarrative(narrative(beats), { beatSpacing: 100, paddingX: 50 })
  // nodes at 50..950, canvas 1000 wide
  assert.equal(scrollLeftForNode(layout, 4, 200), 350, 'beat 5 at x=450 sits mid-way in a 200px view')
  assert.equal(scrollLeftForNode(layout, 0, 200), 0, 'the first beat cannot scroll left of the canvas')
  assert.equal(scrollLeftForNode(layout, 9, 200), 800, 'the last beat cannot scroll past the end')
  assert.equal(scrollLeftForNode(layout, 3, 2000), 0, 'a view wider than the canvas never scrolls')
  assert.equal(scrollLeftForNode(layout, 99, 200), 0, 'an index that is not there does not throw')
})

test('a finger along a scrubber lands on one of equal slots, and stays on the strip', () => {
  assert.equal(scrubIndex(90, 0), 0)
  assert.equal(scrubIndex(90, 0.4), 36)
  assert.equal(scrubIndex(90, 0.9999), 89)
  assert.equal(scrubIndex(90, 1), 89, 'the right edge is the last beat, not one past it')
  assert.equal(scrubIndex(90, -0.3), 0, 'a finger slid off the left stays on the first')
  assert.equal(scrubIndex(90, 7), 89, 'a finger slid off the right stays on the last')
  assert.equal(scrubIndex(90, Number.NaN), 0)
  assert.equal(scrubIndex(90, Number.POSITIVE_INFINITY), 89, 'infinitely far right is the last beat')
  assert.equal(scrubIndex(90, Number.NEGATIVE_INFINITY), 0)
  assert.equal(scrubIndex(0, 0.5), -1)
})

test('the React entry ships the scrubber beside the graph, both client components', async () => {
  const entry = await readFile(new URL('../dist/graph/react/index.js', import.meta.url), 'utf8')
  assert.match(entry, /BeatScrubber/)
  assert.match(entry, /StoryGraph/)
  const scrubber = await readFile(new URL('../dist/graph/react/beat-scrubber.js', import.meta.url), 'utf8')
  assert.ok(scrubber.startsWith("'use client'"))
  assert.match(scrubber, /role: "slider"/)
})

test('the graph leaves vertical swipes to the page, and snaps only when asked', async () => {
  const graph = await readFile(new URL('../dist/graph/react/story-graph.js', import.meta.url), 'utf8')
  assert.match(graph, /touchAction: 'pan-x pan-y'/, 'a vertical swipe on the canvas must scroll the page')
  assert.match(graph, /pointerType === 'touch'/, 'touch pans natively; only a mouse is captured')
  assert.match(graph, /scrollSnapType: snap && !dragging \? 'x mandatory' : undefined/)
})

test('the graph centres a beat the host names apart from the focus, and re-centres on a new layout', async () => {
  const graph = await readFile(new URL('../dist/graph/react/story-graph.js', import.meta.url), 'utf8')
  assert.match(graph, /centerBeatId !== undefined \? centerBeatId : focusedBeatId/)
  assert.match(graph, /laidOut\.current !== layout/, 'a relaid line puts the centred beat back')
})

test('the scrubber shows where keyboard focus is', async () => {
  const scrubber = await readFile(new URL('../dist/graph/react/beat-scrubber.js', import.meta.url), 'utf8')
  assert.match(scrubber, /:focus-visible \{ outline: 2px solid/)
  assert.doesNotMatch(scrubber, /outline: 'none'/, 'an inline outline would beat the focus-visible rule')
})

test('a tap on a card opens its beat, but a drag that starts on one still pans', async () => {
  const graph = await readFile(new URL('../dist/graph/react/story-graph.js', import.meta.url), 'utf8')
  assert.match(graph, /"data-ncp-card": interactive \? node\.id : undefined/)
  assert.match(graph, /if \(beatId && !dragMoved\.current\)\s+onBeatClick/)
})

test('the scrubber slows under a resting thumb and takes a beat number', async () => {
  const scrubber = await readFile(new URL('../dist/graph/react/beat-scrubber.js', import.meta.url), 'utf8')
  assert.match(scrubber, /const FINE_PX = 12/)
  assert.match(scrubber, /Go to a beat by number/)
  assert.match(scrubber, /fontSize: 16/, 'the number field is 16px so iOS does not zoom into it')
  assert.doesNotMatch(scrubber, /setTimeout/, 'the pause is read from event timestamps; a timer fires mid-slide on a busy page')
  assert.match(scrubber, /event\.timeStamp - last\.t >= FINE_HOLD_MS/)
})

test('a focus change re-renders two beat marks, not all of them', async () => {
  const graph = await readFile(new URL('../dist/graph/react/story-graph.js', import.meta.url), 'utf8')
  assert.match(graph, /const BeatMark = React\.memo\(/)
  assert.match(graph, /onClick: interactive \? handleBeatClick : undefined/)
})

test('only the beats around the view are drawn, with a margin either side', () => {
  const beats = Array.from({ length: 90 }, (_, index) => beat(`b${index + 1}`, index + 1))
  const layout = layoutNarrative(narrative(beats), { beatSpacing: 360, paddingX: 200 })
  // a 390px phone looking at beat 40 (x = 200 + 39 * 360 = 14240)
  const [first, last] = visibleNodeRange(layout, 14240 - 195, 390, 4)
  assert.ok(first <= 39 && last >= 39, 'the beat in view is drawn')
  assert.ok(last - first + 1 <= 12, `a dozen at most, not ninety (drew ${last - first + 1})`)
  assert.deepEqual(visibleNodeRange(layout, 0, 390, 4)[0], 0)
  assert.equal(visibleNodeRange(layout, layout.width, 390, 4)[1], 89, 'the end clamps to the last beat')
  assert.deepEqual(visibleNodeRange(layoutNarrative(narrative([])), 0, 390), [0, -1])
})

test('the line is drawn without a full-length blur, and the marks through the window', async () => {
  const graph = await readFile(new URL('../dist/graph/react/story-graph.js', import.meta.url), 'utf8')
  assert.doesNotMatch(graph, /feGaussianBlur/, 'a blur the length of the line exhausts a phone')
  assert.match(graph, /drawn\.map\(/)
  assert.doesNotMatch(graph, /layout\.nodes\.map\(\(node\) => \(_jsx\(BeatMark/)
})

test('the graph keeps a focused beat drawn, and draws the first screen before it is measured', async () => {
  const graph = await readFile(new URL('../dist/graph/react/story-graph.js', import.meta.url), 'utf8')
  assert.match(graph, /if \(heldBeat\)/, 'a beat holding keyboard focus is never unmounted')
  assert.match(graph, /if \(!measured\)/, 'the server draws the first screen as well as the linked beat')
})

test('a follow across the story cuts instead of gliding', async () => {
  const graph = await readFile(new URL('../dist/graph/react/story-graph.js', import.meta.url), 'utf8')
  assert.match(graph, /Math\.abs\(index - from\) > GLIDE_BEATS/)
})
