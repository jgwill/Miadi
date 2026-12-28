import assert from 'node:assert/strict'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import test, { after, before } from 'node:test'

import { JSDOM } from 'jsdom'

import { removeDir, runAva8, tempDir } from './helpers/cli.mjs'

/**
 * `orpheus frames` is `orpheus tunebook`'s temporal sibling, and it is tested the same
 * way every other verb is: a real child process, real exit codes, real bytes on
 * disk. Nothing here asserts that a function was called — a frame sequence whose
 * cursor never moved would satisfy that and would be useless.
 */

// Seven notes at Q:96, so the timeline runs 0 → 5000 ms. At `--fps 4` that is
// twenty frames, which is enough to watch the cursor cross the staff and few
// enough that the whole sequence can be read back and asserted note by note.
const TUNE = 'X:1\nT:Command Line Tune\nM:4/4\nL:1/8\nQ:96\nK:Cmin\nC2E2G2c2|G2E2C4|\n'
const BROKEN = 'T:No Index And No Key\nCDEF|GABc|\n'

const TUNE_END_MS = 5000
const DEFAULT_CURSOR_CLASS = 'ava8-cursor'

let dir
let tunePath
let brokenPath
let fullRun

before(async () => {
  dir = await tempDir('frames')
  tunePath = join(dir, 'tune.abc')
  brokenPath = join(dir, 'broken.abc')
  await writeFile(tunePath, TUNE, 'utf8')
  await writeFile(brokenPath, BROKEN, 'utf8')
  fullRun = join(dir, 'full')
})

after(async () => {
  await removeDir(dir)
})

/**
 * The sounding note in one frame: which note it is, and where it is drawn.
 *
 * abcjs engraves a notehead as `<path d="M <x> <y> …">` inside the `<g>` that
 * the cursor class lands on, and stamps that `<g>` with `data-index`. Reading
 * both means a test can assert the cursor *moved across the staff*, not merely
 * that a class name appears somewhere in the markup — which a frame sequence
 * frozen on note 0 would also satisfy.
 */
function cursorOf(svg, className = DEFAULT_CURSOR_CLASS) {
  const found = new RegExp(
    `<g[^>]*class="[^"]*\\b${className}\\b[^"]*"[^>]*\\bdata-index="(\\d+)"[^>]*>\\s*<path[^>]*\\bd="M\\s*(-?[\\d.]+)`,
  ).exec(svg)
  return found ? { note: Number(found[1]), x: Number(found[2]) } : null
}

function occurrences(svg, className) {
  return (svg.match(new RegExp(className, 'g')) ?? []).length
}

/** Re-parse the file as XML, the way a browser or a vector editor would open it. */
function reparse(svg) {
  const parser = new (new JSDOM().window.DOMParser)()
  return parser.parseFromString(svg, 'image/svg+xml').documentElement
}

/** Every frame in a directory, in file order, as text. */
async function readFrames(target) {
  const names = (await readdir(target)).sort()
  const frames = []
  for (const name of names) frames.push(await readFile(join(target, name), 'utf8'))
  return { names, frames }
}

test('frames writes one standalone SVG per frame, zero-padded to the frame count', async () => {
  // `--fps 4` also proves the flag is registered as value-taking: were it not,
  // `4` would land as a second positional and this would exit 2.
  const result = await runAva8(['frames', tunePath, '-o', fullRun, '--fps', '4'])
  assert.equal(result.code, 0, result.stderr)

  // The count comes from the tune's own length — 5000 ms at 4 fps — not from a
  // duration the CLI guessed. The summary is the count and the directory.
  assert.match(result.stderr, /^Wrote 20 frames to .*full\n$/)

  const { names, frames } = await readFrames(fullRun)
  assert.deepEqual(
    names,
    Array.from({ length: 20 }, (_, i) => `frame-${String(i + 1).padStart(2, '0')}.svg`),
    'the padding is the digit width of the count, exactly as tunebook pads tune-01.svg',
  )

  for (const [index, svg] of frames.entries()) {
    const where = names[index]
    assert.ok(svg.length > 0, `${where} is empty`)
    assert.ok(svg.startsWith('<svg'), `${where} does not begin with an <svg> root`)
    assert.match(svg, /class="abcjs-notehead"/, `${where} holds no engraved notes`)

    // Standalone, on the same terms `render` and `tunebook` promise: a file with
    // no namespace is not SVG, and one with no width/height collapses to 4px.
    const root = reparse(svg)
    assert.equal(root.namespaceURI, 'http://www.w3.org/2000/svg', `${where} re-parses without the SVG namespace`)
    assert.ok(Number(root.getAttribute('width')) > 0, `${where} carries no real width`)
    assert.ok(Number(root.getAttribute('height')) > 0, `${where} carries no real height`)
    assert.doesNotMatch(svg.slice(0, 400), /position:\s*absolute/, `${where} would jump to the viewport corner`)
  }
})

test('the cursor advances across the sequence, note by note and left to right', async () => {
  const { names, frames } = await readFrames(fullRun)

  const positions = frames.map((svg, index) => {
    const found = cursorOf(svg)
    assert.ok(found, `${names[index]} carries no cursor, and every frame of this window is inside a note`)
    assert.equal(
      occurrences(svg, DEFAULT_CURSOR_CLASS),
      1,
      `${names[index]} lights more than one note; a moment has one sounding note`,
    )
    return found
  })

  // The highlighted element really changes: all seven notes take the cursor, in
  // order, across the twenty frames.
  assert.deepEqual(
    [...new Set(positions.map((p) => p.note))],
    [0, 1, 2, 3, 4, 5, 6],
    'the cursor must walk every note of the tune in order',
  )

  // And it moves rightwards on the staff. This is the assertion that a frozen
  // cursor cannot pass.
  for (let i = 1; i < positions.length; i += 1) {
    assert.ok(
      positions[i].x >= positions[i - 1].x,
      `${names[i]} draws the cursor at ${positions[i].x}, left of ${names[i - 1]} at ${positions[i - 1].x}`,
    )
  }

  const firstXOfNote = []
  for (const { note, x } of positions) if (firstXOfNote[note] === undefined) firstXOfNote[note] = x
  for (let note = 1; note < firstXOfNote.length; note += 1) {
    assert.ok(
      firstXOfNote[note] > firstXOfNote[note - 1],
      `note ${note} is engraved at ${firstXOfNote[note]}, not right of note ${note - 1} at ${firstXOfNote[note - 1]}`,
    )
  }
})

test('--from and --to bound the run, and a window frame is the frame the full run wrote at that moment', async () => {
  const window = join(dir, 'window')
  const result = await runAva8([
    'frames', tunePath, '-o', window, '--fps', '4', '--from', '1250', '--to', '2500',
  ])
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stderr, /^Wrote 5 frames to .*window\n$/)

  // Five frames, and the padding follows this count rather than the tune's.
  const { names } = await readFrames(window)
  assert.deepEqual(names, ['frame-1.svg', 'frame-2.svg', 'frame-3.svg', 'frame-4.svg', 'frame-5.svg'])

  // 1250 ms is frame index 5 of the full run at 4 fps, so `frame-06.svg`. The
  // window is a slice of the same timeline, not a second one computed its own
  // way — byte-for-byte is the only assertion that says so.
  assert.equal(
    await readFile(join(window, 'frame-1.svg'), 'utf8'),
    await readFile(join(fullRun, 'frame-06.svg'), 'utf8'),
    'the first frame of the window is not the full run’s frame at 1250 ms',
  )
  // …and the last, at 2250 ms, is index 9 — `[from, to)` is half-open, so 2500
  // belongs to whatever comes after this window.
  assert.equal(
    await readFile(join(window, 'frame-5.svg'), 'utf8'),
    await readFile(join(fullRun, 'frame-10.svg'), 'utf8'),
  )
})

test('a frame past the end of the tune carries no cursor and is still a valid SVG', async () => {
  const tail = join(dir, 'tail')
  const result = await runAva8([
    'frames', tunePath, '-o', tail, '--fps', '2', '--from', String(TUNE_END_MS), '--to', '6000',
  ])
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stderr, /^Wrote 2 frames to /)

  const { names, frames } = await readFrames(tail)
  assert.deepEqual(names, ['frame-1.svg', 'frame-2.svg'])
  for (const [index, svg] of frames.entries()) {
    assert.equal(
      occurrences(svg, DEFAULT_CURSOR_CLASS),
      0,
      `${names[index]} lights a note after the tune has ended`,
    )
    // Out of range is a frame, not a failure: a film's tail is a real frame of
    // the same score, so it is still engraved and still openable.
    assert.equal(reparse(svg).namespaceURI, 'http://www.w3.org/2000/svg')
    assert.match(svg, /class="abcjs-notehead"/, `${names[index]} stopped being a score`)
  }
})

test('--cursor-class writes the caller’s class and ours nowhere', async () => {
  const mine = join(dir, 'mine')
  const result = await runAva8([
    'frames', tunePath, '-o', mine, '--fps', '4', '--cursor-class', 'mine',
  ])
  assert.equal(result.code, 0, result.stderr)

  const { names, frames } = await readFrames(mine)
  assert.equal(names.length, 20)
  for (const [index, svg] of frames.entries()) {
    assert.ok(cursorOf(svg, 'mine'), `${names[index]} does not carry the requested class on a note`)
    assert.equal(
      occurrences(svg, DEFAULT_CURSOR_CLASS),
      0,
      `${names[index]} still carries ${DEFAULT_CURSOR_CLASS}; the default must not be written alongside`,
    )
  }
})

test('--tempo reaches the timeline: a slower tempo is a longer tune and more frames', async () => {
  // The tune says Q:96. Halving it doubles the timeline, so the frame count the
  // tune's own length produced doubles with it.
  const slow = await runAva8(['frames', tunePath, '-o', join(dir, 'slow'), '--fps', '4', '--tempo', '48'])
  assert.equal(slow.code, 0, slow.stderr)
  assert.match(slow.stderr, /^Wrote 40 frames to /)

  const fast = await runAva8(['frames', tunePath, '-o', join(dir, 'fast'), '--fps', '4', '--tempo', '192'])
  assert.equal(fast.code, 0, fast.stderr)
  assert.match(fast.stderr, /^Wrote 10 frames to /)
})

test('frames reads the tune from stdin when the file argument is "-"', async () => {
  const piped = join(dir, 'stdin')
  const result = await runAva8(['frames', '-', '-o', piped, '--fps', '2'], { input: TUNE })
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stderr, /^Wrote 10 frames to /)

  const { names, frames } = await readFrames(piped)
  assert.equal(names.length, 10)
  assert.ok(cursorOf(frames[0]), 'the first frame of a piped tune carries the cursor like any other')
})

test('frames without -o exits 2, and every out-of-range --fps names the range', async () => {
  // One SVG per frame is many files, so stdout is not an option — the same
  // reason `tunebook` requires a directory.
  const noTarget = await runAva8(['frames', tunePath])
  assert.equal(noTarget.code, 2)
  assert.equal(noTarget.stdout.byteLength, 0)
  assert.match(noTarget.stderr, /give a directory with -o <dir>/)

  for (const fps of ['0', '1000', '2.5']) {
    const result = await runAva8(['frames', tunePath, '-o', join(dir, `fps-${fps}`), '--fps', fps])
    assert.notEqual(result.code, 0, `--fps ${fps} was accepted`)
    assert.equal(result.stdout.byteLength, 0)
    assert.match(result.stderr, /--fps expects a whole number from 1 to 120/, `--fps ${fps} did not name the range`)
  }

  const wordy = await runAva8(['frames', tunePath, '-o', join(dir, 'fps-word'), '--fps', 'fast'])
  assert.notEqual(wordy.code, 0)
  assert.match(wordy.stderr, /--fps expects a number/)
})

test('a window that does not run forward is a usage error, named as one', async () => {
  const backwards = await runAva8([
    'frames', tunePath, '-o', join(dir, 'backwards'), '--from', '2000', '--to', '1000',
  ])
  assert.notEqual(backwards.code, 0)
  assert.match(backwards.stderr, /--from 2000 is not before --to 1000/)

  const empty = await runAva8([
    'frames', tunePath, '-o', join(dir, 'empty'), '--from', '1000', '--to', '1000',
  ])
  assert.notEqual(empty.code, 0)
  assert.match(empty.stderr, /a frame window runs forward/)

  // No `--to`, and `--from` past the end of the tune: the message says how long
  // the tune is and how to render past it, rather than writing zero frames and
  // calling that success.
  const past = await runAva8(['frames', tunePath, '-o', join(dir, 'past'), '--from', '99999'])
  assert.notEqual(past.code, 0)
  assert.match(past.stderr, /timeline ends at 5000 ms/)
  assert.match(past.stderr, /--to <ms>/)
})

test('an unknown flag on frames still exits 2 — the parser was not widened', async () => {
  const unknown = await runAva8(['frames', tunePath, '-o', join(dir, 'never'), '--frobnicate'])
  assert.equal(unknown.code, 2)
  assert.equal(unknown.stdout.byteLength, 0)
  assert.match(unknown.stderr, /frames does not take --frobnicate/)

  // A flag that exists on this verb and nowhere else.
  const wrongVerb = await runAva8(['render', tunePath, '--fps', '30'])
  assert.equal(wrongVerb.code, 2)
  assert.match(wrongVerb.stderr, /render does not take --fps/)

  // A stray positional is still refused, so `--fps` swallowing its value is the
  // only reading of `--fps 4`.
  const stray = await runAva8(['frames', tunePath, 'extra', '-o', join(dir, 'never')])
  assert.equal(stray.code, 2)
  assert.match(stray.stderr, /frames takes at most 1 positional argument/)
})

test('invalid ABC exits non-zero before a single frame is written', async () => {
  const outDir = join(dir, 'refused')
  await mkdir(outDir, { recursive: true })

  const result = await runAva8(['frames', brokenPath, '-o', outDir, '--fps', '4'])
  assert.notEqual(result.code, 0)
  assert.equal(result.stdout.byteLength, 0)
  assert.match(result.stderr, /is not valid ABC/)
  assert.match(result.stderr, /Missing K: key header/)

  assert.deepEqual(await readdir(outDir), [], 'a refused run must leave no partial frames behind')
})

test('frames of a file with several tunes says which tune it took, and takes another one when asked', async () => {
  const tune = (number, title, music) => `X:${number}\nT:${title}\nM:4/4\nL:1/4\nQ:1/4=120\nK:C\n${music}\n\n`
  const book = join(dir, 'book.abc')
  await writeFile(book, tune(1, 'First', 'CDEF|]') + tune(2, 'Second', 'CDEF|GABc|]') + tune(3, 'Third', 'c4|]'), 'utf8')

  const first = await runAva8(['frames', book, '-o', join(dir, 'first'), '--fps', '1'])
  assert.equal(first.code, 0, first.stderr)
  assert.match(first.stderr, /book\.abc holds 3 tunes; the frames are of tune 1 only\. Use --tune-index to choose another\./)
  assert.match(first.stderr, /Wrote 2 frames/)

  // The second tune is twice as long, so the frames are counted on it, and its title is on them.
  const second = await runAva8(['frames', book, '-o', join(dir, 'second'), '--fps', '1', '--tune-index', '1'])
  assert.equal(second.code, 0, second.stderr)
  assert.match(second.stderr, /the frames are of tune 2 only/)
  const { frames } = await readFrames(join(dir, 'second'))
  assert.equal(frames.length, 4)
  assert.ok(frames.every((frame) => /Second/.test(frame) && !/First/.test(frame)))
  assert.equal(cursorOf(frames[3]).note, 6, 'at 3 s its seventh note sounds')

  const past = await runAva8(['frames', book, '-o', join(dir, 'past'), '--tune-index', '3'])
  assert.equal(past.code, 2)
  assert.match(past.stderr, /--tune-index 3 is past the end.*holds 3 tunes/)
})

test('frames says that --tempo moves the changes of tempo too, and that the MIDI does not', async () => {
  const score = (music) => `X:1\nT:Two tempos\nM:4/4\nL:1/4\nQ:1/4=120\nK:C\n${music}|]\n`
  const said = async (music, ...flags) => {
    const result = await runAva8(['frames', '-', '-o', join(dir, 'tempo-change'), '--fps', '1', ...flags], { input: score(music) })
    assert.equal(result.code, 0, result.stderr)
    return result.stderr
  }
  assert.match(await said('CDEF|[Q:1/4=60]GABc', '--tempo', '90'), /--tempo sets the speed of the whole tune, the changes too.*do not last the same/)
  assert.doesNotMatch(await said('CDEF|[Q:1/4=60]GABc'), /--tempo/)
  assert.doesNotMatch(await said('CDEF|GABc', '--tempo', '90'), /the changes too/)
})

test('--help documents frames, its flags, and where video stops being this package’s work', async () => {
  const help = await runAva8(['--help'])
  assert.equal(help.code, 0)
  assert.match(help.text, /\bframes\b/, '--help does not document the frames verb')
  for (const flag of ['--fps', '--from', '--to', '--cursor-class']) {
    assert.match(help.text, new RegExp(`\\${flag}\\b`), `--help does not document ${flag}`)
  }
  // The boundary the film spec states: frames writes SVG, and encoding belongs
  // to whoever is making a film.
  assert.match(help.text, /ffmpeg/, '--help does not name the tool that turns frames into a video')
})
