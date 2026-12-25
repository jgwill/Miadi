import assert from 'node:assert/strict'
import test from 'node:test'

import { noteTimeline, scoreTimings, timelineDurationMs } from '../dist/index.js'

/**
 * Two packages compute when each note sounds, by paths that share no code.
 *
 * `@miadi/orpheus-core`'s `noteTimeline` reads the ABC text and does tick
 * arithmetic — 512 ticks to a whole note, ties summed, rests counted — with no
 * renderer anywhere near it. `@miadi/orpheus-abcjs`'s `scoreTimings` engraves the
 * tune and reads `visualObj.noteTimings`, which abcjs populates from its own
 * parse. Neither implementation can see the other.
 *
 * Nothing forces them to agree. They are two answers to one question, and the
 * repository has carried exactly that shape before — two renderers, two
 * `getNextGlyph`s, two abcjs versions — every time with the two copies drifting
 * apart unobserved. This file is the check that was missing on those, applied
 * before the divergence rather than after: if either layer's notion of time
 * moves, the disagreement is a failing test rather than a cursor that lands on
 * the wrong note in somebody's film.
 *
 * The umbrella is the only package that depends on both, so it is the only place
 * this test can live.
 */

// Tolerance is one millisecond per entry. The two paths round differently by
// construction — core divides exact ticks once, abcjs accumulates from its own
// fractional beat model — so demanding bit equality would assert an
// implementation detail rather than agreement. A note landing 1 ms early is the
// same note; a note landing 40 ms early is a different one at 30 fps.
const TOLERANCE_MS = 1

const TUNES = [
  {
    name: 'the harbour tune, in D minor with a key signature to apply',
    abc: 'X:1\nT:Ebb\nM:4/4\nL:1/8\nQ:1/4=84\nK:Dmin\nD2F2A2d2|F2d2A2F2|\n',
  },
  {
    name: 'the spiral glyph, whose last note is twice the others',
    abc: 'X:1\nT:The Spiral Awakens\nM:4/4\nL:1/8\nQ:1/4=120\nK:Cmin\nC2E2G2c2|G2E2C4|\n',
  },
  {
    name: 'a tune carrying a rest, which both layers must count as time',
    abc: 'X:1\nT:Slack\nM:4/4\nL:1/8\nQ:1/4=100\nK:G\nG2B2z2d2|B2G4z2|\n',
  },
  {
    name: 'sixteenths, where a rounding difference has the least room to hide',
    abc: 'X:1\nT:Flood\nM:4/4\nL:1/16\nQ:1/4=144\nK:A\nA,CEAECA,C|EAceaecA|\n',
  },
]

for (const { name, abc } of TUNES) {
  test(`core and abcjs agree on when every note sounds — ${name}`, async () => {
    const fromText = noteTimeline(abc)
    const fromScore = await scoreTimings(abc)

    assert.equal(
      fromScore.length,
      fromText.length,
      `abcjs engraved ${fromScore.length} timed events, core transcribed ${fromText.length}`,
    )

    for (let i = 0; i < fromText.length; i += 1) {
      const drift = Math.abs(fromScore[i].startMs - fromText[i].startMs)
      assert.ok(
        drift <= TOLERANCE_MS,
        `note ${i}: core says ${fromText[i].startMs}ms, abcjs says ${fromScore[i].startMs}ms (${drift}ms apart)`,
      )
    }

    // The end matters as much as the onsets: it is what `orpheus frames` divides by
    // to decide how many frames a tune is worth.
    const coreEnd = timelineDurationMs(fromText)
    const last = fromScore[fromScore.length - 1]
    const scoreEnd = last.startMs + last.durationMs
    assert.ok(
      Math.abs(scoreEnd - coreEnd) <= TOLERANCE_MS,
      `tune end: core says ${coreEnd}ms, abcjs says ${scoreEnd}ms`,
    )
  })
}

test('the agreement is a real constraint, not one both layers satisfy vacuously', async () => {
  // A test comparing two empty arrays passes and proves nothing. These tunes
  // carry enough events, over a long enough span, that a genuinely divergent
  // implementation could not slip through: the check below is what fails first
  // if a future edit makes either layer return nothing.
  const abc = TUNES[3].abc
  const fromText = noteTimeline(abc)
  const fromScore = await scoreTimings(abc)

  assert.ok(fromText.length >= 16, `expected a substantial timeline, got ${fromText.length}`)
  assert.ok(timelineDurationMs(fromText) > 1000, 'expected a tune longer than a second')
  assert.ok(
    fromScore[fromScore.length - 1].startMs > fromScore[0].startMs,
    'expected the engraved timeline to advance',
  )
})

test('both layers follow an explicit tempo to the same place', async () => {
  const abc = TUNES[0].abc
  const slow = 42
  const fromText = noteTimeline(abc, { tempo: slow })
  const fromScore = await scoreTimings(abc, { tempo: slow })

  // Half the tune's own 84 qpm, so every onset should land at twice its offset.
  const atOwnTempo = noteTimeline(abc)
  for (let i = 0; i < fromText.length; i += 1) {
    assert.ok(
      Math.abs(fromText[i].startMs - atOwnTempo[i].startMs * 2) <= TOLERANCE_MS,
      `note ${i} did not double when the tempo halved`,
    )
    assert.ok(
      Math.abs(fromScore[i].startMs - fromText[i].startMs) <= TOLERANCE_MS,
      `note ${i}: core ${fromText[i].startMs}ms vs abcjs ${fromScore[i].startMs}ms at ${slow} qpm`,
    )
  }
})
