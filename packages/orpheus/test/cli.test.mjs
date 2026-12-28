import assert from 'node:assert/strict'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import test, { after, before } from 'node:test'

import { removeDir, runAva8, tempDir } from './helpers/cli.mjs'

/**
 * The CLI is tested the way a user meets it: a real child process, real stdio,
 * real exit codes. Nothing here reaches into the module — if the shebang, the
 * exports map or the argument reader breaks, these fail.
 */

const require = createRequire(import.meta.url)
const pkg = require('../package.json')

const TUNE = 'X:1\nT:Command Line Tune\nM:4/4\nL:1/8\nQ:96\nK:Cmin\nC2E2G2c2|G2E2C4|\n'
const BROKEN = 'T:No Index And No Key\nCDEF|GABc|\n'

let dir
let tunePath
let brokenPath

before(async () => {
  dir = await tempDir('cli')
  tunePath = join(dir, 'tune.abc')
  brokenPath = join(dir, 'broken.abc')
  await writeFile(tunePath, TUNE, 'utf8')
  await writeFile(brokenPath, BROKEN, 'utf8')
})

after(async () => {
  await removeDir(dir)
})

test('--version prints exactly the version in package.json', async () => {
  const result = await runAva8(['--version'])
  assert.equal(result.code, 0)
  assert.equal(result.text.trim(), pkg.version)
  assert.equal(result.stderr, '')
})

test('--help names every verb and every engraving flag', async () => {
  const result = await runAva8(['--help'])
  assert.equal(result.code, 0)
  for (const verb of ['glyphs', 'render', 'tunebook', 'midi', 'export', 'symphony', 'serve', 'init', 'info']) {
    assert.match(result.text, new RegExp(`\\b${verb}\\b`), `--help does not document ${verb}`)
  }
  // A flag documented nowhere is a flag nobody will pass. All eight display
  // flags shipped unusable in 0.1.0 partly because none of them was in here.
  for (const flag of [
    '--scale', '--staff-width', '--responsive', '--no-responsive',
    '--padding', '--print', '--no-standalone', '--tune-index', '--selection-color', '--all-tunes',
  ]) {
    assert.match(result.text, new RegExp(`\\${flag}\\b`), `--help does not document ${flag}`)
  }
})

test('the README has a line for every command of --help', async () => {
  const { text } = await runAva8(['--help'])
  const verbs = [...text.slice(text.indexOf('Verbs:'), text.indexOf('Options:')).matchAll(/^ {2}([a-z]+) /gm)].map((match) => match[1])
  assert.ok(verbs.includes('acted') && verbs.length >= 13, verbs.join(' '))
  const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8')
  for (const verb of verbs) assert.match(readme, new RegExp(`^\\| \`orpheus ${verb}\\b`, 'm'), verb)
})

test('a score is read whatever program saved it, with its accents', async () => {
  const score = 'X:1\nT:Été à Trois-Rivières\nM:4/4\nL:1/4\nK:C\nCDEF|]\n'
  const saved = {
    'UTF-8 with a mark': Buffer.from(`\ufeff${score}`, 'utf8'),
    'UTF-16': Buffer.from(`\ufeff${score}`, 'utf16le'),
    'UTF-16, high byte first': Buffer.from(`\ufeff${score}`, 'utf16le').swap16(),
    'Windows-1252': Buffer.from(score, 'latin1'),
  }
  for (const [how, bytes] of Object.entries(saved)) {
    const path = join(dir, 'saved.abc')
    await writeFile(path, bytes)
    const read = await runAva8(['info', path, '--json'])
    assert.equal(read.code, 0, `${how}: ${read.stderr}`)
    assert.equal(JSON.parse(read.text).headers.title, 'Été à Trois-Rivières', how)
    assert.equal(/Windows-1252/.test(read.stderr), how === 'Windows-1252', `${how}: ${read.stderr}`)
  }
  const piped = await runAva8(['info', '-', '--json'], { input: saved['UTF-8 with a mark'] })
  assert.equal(piped.code, 0, piped.stderr)
})

test('a place of the score that cannot be read is said, with its line, wherever its notes go missing', async () => {
  const path = join(dir, 'typo.abc')
  await writeFile(path, 'X:1\nT:Typo\nM:4/4\nL:1/4\nK:C\nCDEF|G?AB|[CEG|]\n', 'utf8')
  const target = join(dir, 'typo.out')
  for (const args of [['midi', path, '-o', target], ['render', path, '-o', target], ['tunebook', path, '-o', join(dir, 'typo')]]) {
    const { code, stderr } = await runAva8(args)
    assert.equal(code, 0, stderr)
    assert.match(stderr, /typo\.abc, line 6, character 7: Unknown character ignored: +CDEF\|G >>\?<< AB/, args[0])
    assert.match(stderr, /line 6, character \d+: Expected '\]' to end the chords/, args[0])
    assert.doesNotMatch(stderr, /<span|&lt;/, args[0])
  }
  const clean = await runAva8(['midi', tunePath, '-o', target])
  assert.doesNotMatch(clean.stderr, /line \d+/)
})

test('a tempo out of the limits and an instrument that does not exist are refused, and nothing is written', async () => {
  const target = join(dir, 'refused.out')
  for (const [args, reason] of [
    [['midi', tunePath, '--tempo', '30'], /--tempo takes 40 to 240 beats a minute, got 30/],
    [['export', 'spiral', '--tempo', '300'], /got 300/],
    [['symphony', '--tempo', '0'], /got 0/],
    [['frames', tunePath, '--tempo', '241'], /got 241/],
    [['midi', tunePath, '--instrument', 'kazoo'], /no instrument "kazoo".*sine, triangle/],
    [['export', 'spiral', '--instrument', 'kazoo'], /kazoo/],
    [['symphony', '--instrument', 'kazoo'], /kazoo/],
  ]) {
    const { code, stderr } = await runAva8([...args, '-o', target])
    assert.equal(code, 2, `${args.join(' ')}: ${stderr}`)
    assert.match(stderr, reason)
    await assert.rejects(readFile(target), /ENOENT/, args.join(' '))
  }
})

test('glyphs lists the loaded cosmology', async () => {
  const result = await runAva8(['glyphs'])
  assert.equal(result.code, 0)
  for (const id of ['spiral', 'puzzle', 'feather', 'crystal']) {
    assert.match(result.text, new RegExp(`^${id}\\s`, 'm'))
  }
  assert.match(result.text, /The Spiral Awakens/)
  assert.match(result.text, /4 glyphs/)
})

test('glyphs --json emits the cosmology as data', async () => {
  const result = await runAva8(['glyphs', '--json'])
  assert.equal(result.code, 0)
  const cosmology = JSON.parse(result.text)
  assert.deepEqual(Object.keys(cosmology), ['spiral', 'puzzle', 'feather', 'crystal'])
  assert.equal(cosmology.spiral.notes.length, 7)
  assert.match(cosmology.spiral.abcNotation, /^X:1/)
})

test('render writes a standalone engraved SVG to stdout', async () => {
  const result = await runAva8(['render', tunePath])
  assert.equal(result.code, 0, result.stderr)
  assert.ok(result.text.startsWith('<svg'), `expected an <svg> root, got ${result.text.slice(0, 60)}`)
  assert.match(result.text, /Sheet Music for &quot;Command Line Tune&quot;/)
  assert.match(result.text, /class="abcjs-staff/)

  // The tune is seven notes; abcjs draws one notehead each.
  assert.equal((result.text.match(/class="abcjs-notehead"/g) ?? []).length, 7)
  assert.ok((result.text.match(/<path/g) ?? []).length >= 20, 'a drawn score, not an empty box')
  assert.ok(result.text.trimEnd().endsWith('</svg>'))

  // 0.2.0. Without the namespace no browser and no vector editor opens the file
  // as SVG; without width/height it collapses to 4px wherever it is dropped.
  assert.match(result.text, /^<svg[^>]*\sxmlns="http:\/\/www\.w3\.org\/2000\/svg"/, 'a file with no xmlns is not SVG')
  assert.match(result.text, /^<svg[^>]*\swidth="[\d.]+"/, 'a detached svg needs its own width')
  assert.match(result.text, /^<svg[^>]*\sheight="[\d.]+"/, 'and its own height')
  assert.doesNotMatch(result.text.slice(0, 400), /position:\s*absolute/, 'and must not jump to the viewport corner')
})

/**
 * The heart of the 0.2.0 CLI fix.
 *
 * `verbRender` used to call `renderScoreToSvgString(abc)` with no options at
 * all. Every flag below parsed into a map nothing read, so the bytes on stdout
 * were identical whatever was passed — no warning, no error, no difference.
 * Each case here asserts an *observable* change in the output.
 */
test('every engraving flag reaches the renderer and changes the output', async () => {
  const plain = await runAva8(['render', tunePath])
  assert.equal(plain.code, 0, plain.stderr)
  const baseline = plain.text

  const attr = (svg, name) => new RegExp(`^<svg[^>]*\\s${name}="([^"]*)"`).exec(svg)?.[1]

  // --scale, which only means anything with responsive off (abcjs drops it
  // otherwise: `if (responsive === "resize") scale = undefined`).
  const scaled = await runAva8(['render', tunePath, '--no-responsive', '--scale', '2'])
  assert.equal(scaled.code, 0, scaled.stderr)
  assert.notEqual(scaled.text, baseline, '--scale was discarded')
  assert.match(scaled.text, /^<svg[^>]*style="[^"]*scale\(2/, '--scale did not reach the transform')

  // --staff-width
  const narrow = await runAva8(['render', tunePath, '--staff-width', '300'])
  assert.equal(narrow.code, 0, narrow.stderr)
  assert.ok(
    Number(attr(narrow.text, 'width')) < Number(attr(baseline, 'width')),
    `--staff-width 300 should engrave narrower than the 740 default, got ${attr(narrow.text, 'width')}`,
  )

  // --responsive: a responsive svg is sized by a viewBox, not by a staff width.
  const responsive = await runAva8(['render', tunePath, '--responsive'])
  assert.equal(responsive.code, 0, responsive.stderr)
  assert.match(responsive.text, /^<svg[^>]*\sviewBox="/, '--responsive did not reach abcjs')
  assert.doesNotMatch(baseline, /^<svg[^>]*\sviewBox="/, 'the string form must not be responsive by default')

  // --responsive=false and --no-responsive are the same statement.
  const negated = await runAva8(['render', tunePath, '--no-responsive'])
  const equals = await runAva8(['render', tunePath, '--responsive=false'])
  assert.equal(negated.text, equals.text, '--no-responsive and --responsive=false must agree')
  assert.equal(negated.text, baseline, 'and both must equal the default for the string form')

  // --padding
  const padded = await runAva8(['render', tunePath, '--padding', '20'])
  assert.equal(padded.code, 0, padded.stderr)
  assert.ok(
    Number(attr(padded.text, 'height')) > Number(attr(baseline, 'height')),
    '--padding did not grow the engraving',
  )

  // --print is page layout, not screen layout.
  const printed = await runAva8(['render', tunePath, '--print'])
  assert.equal(printed.code, 0, printed.stderr)
  assert.equal(attr(printed.text, 'height'), '1056', '--print should engrave a page')

  // --no-standalone leaves the responsive markup exactly as abcjs wrote it.
  const detached = await runAva8(['render', tunePath, '--responsive', '--no-standalone'])
  assert.equal(detached.code, 0, detached.stderr)
  assert.match(detached.text, /^<svg[^>]*style="[^"]*position:\s*absolute/, '--no-standalone did not reach the export')
  assert.doesNotMatch(detached.text, /^<svg[^>]*\swidth="/, 'a non-standalone svg carries no width')

  // --selection-color is opaque CSS abcjs applies on selection, so it changes
  // no static markup. What it must not do is be rejected here and accepted
  // nowhere: the flag is real, and the near-miss spelling is not.
  const coloured = await runAva8(['render', tunePath, '--selection-color', '#00ff00'])
  assert.equal(coloured.code, 0, coloured.stderr)
  assert.ok(coloured.text.startsWith('<svg'))
  const misspelled = await runAva8(['render', tunePath, '--selectioncolor', '#00ff00'])
  assert.equal(misspelled.code, 2)
  assert.match(misspelled.stderr, /render does not take --selectioncolor/)
})

test('an unknown flag is an error on every verb, never a silent no-op', async () => {
  const unknown = await runAva8(['render', tunePath, '--frobnicate'])
  assert.equal(unknown.code, 2)
  assert.equal(unknown.stdout.byteLength, 0, 'nothing is emitted for a command line we did not understand')
  assert.match(unknown.stderr, /render does not take --frobnicate/)

  // A flag that exists — on another verb.
  const wrongVerb = await runAva8(['midi', tunePath, '--selection-color', 'red'])
  assert.equal(wrongVerb.code, 2)
  assert.match(wrongVerb.stderr, /midi does not take --selection-color/)

  // `--responsive false` is the shape that used to lose the value silently:
  // `responsive` is a boolean flag, so `false` lands as a stray positional.
  const stray = await runAva8(['render', tunePath, '--responsive', 'false'])
  assert.equal(stray.code, 2)
  assert.match(stray.stderr, /render takes at most 1 positional argument/)

  const nonsense = await runAva8(['render', tunePath, '--responsive=maybe'])
  assert.equal(nonsense.code, 2)
  assert.match(nonsense.stderr, /--responsive expects true or false/)

  const badNumber = await runAva8(['render', tunePath, '--scale', 'wide'])
  assert.equal(badNumber.code, 2)
  assert.match(badNumber.stderr, /--scale expects a number/)
})

test('render reads stdin when the file argument is "-"', async () => {
  const result = await runAva8(['render', '-'], { input: TUNE })
  assert.equal(result.code, 0, result.stderr)
  assert.ok(result.text.startsWith('<svg'))
  assert.equal((result.text.match(/class="abcjs-notehead"/g) ?? []).length, 7)
})

test('render -o writes the SVG to a file and says where', async () => {
  const target = join(dir, 'tune.svg')
  const result = await runAva8(['render', tunePath, '-o', target])
  assert.equal(result.code, 0, result.stderr)
  assert.equal(result.text, '', 'with -o nothing goes to stdout')
  assert.match(result.stderr, /Wrote .*tune\.svg/)

  const svg = await readFile(target, 'utf8')
  assert.ok(svg.startsWith('<svg'))
  assert.match(svg, /class="abcjs-notehead"/)
})

/**
 * `symphonyToAbc` emits multi-tune ABC as its normal output, and the 0.1.0
 * renderer painted tune 1 and dropped the rest with `warnings === []`.
 */
test('render on a multi-tune file engraves one tune and says so on stderr', async () => {
  const book = join(dir, 'book.abc')
  const composed = await runAva8(['symphony', '--glyphs', 'spiral,puzzle,feather', '-o', book])
  assert.equal(composed.code, 0, composed.stderr)

  const first = await runAva8(['render', book])
  assert.equal(first.code, 0, first.stderr)
  assert.match(first.text, /Sheet Music for &quot;CHAOSOPHIA Symphony — The Spiral Awakens&quot;/)
  assert.match(first.stderr, /holds 3 tunes; engraved tune 1 only/)
  assert.match(first.stderr, /orpheus tunebook/, 'the warning has to name the way out')

  // --tune-index picks another one, and the warning follows it.
  const third = await runAva8(['render', book, '--tune-index', '2'])
  assert.equal(third.code, 0, third.stderr)
  assert.match(third.text, /Sheet Music for &quot;CHAOSOPHIA Symphony — The Feather Flies&quot;/)
  assert.match(third.stderr, /engraved tune 3 only/)

  // A single-tune file gets no warning at all.
  const single = await runAva8(['render', tunePath])
  assert.equal(single.stderr, '', `a one-tune file must warn about nothing, got ${JSON.stringify(single.stderr)}`)

  const past = await runAva8(['render', book, '--tune-index', '9'])
  assert.equal(past.code, 2)
  assert.match(past.stderr, /--tune-index 9 is past the end.*holds 3 tunes/s)

  const fractional = await runAva8(['render', book, '--tune-index', '1.5'])
  assert.equal(fractional.code, 2)
  assert.match(fractional.stderr, /--tune-index expects a whole number/)
})

test('tunebook writes one SVG per tune, and render --all-tunes is the same thing', async () => {
  const book = join(dir, 'book.abc')
  await runAva8(['symphony', '--glyphs', 'spiral,puzzle,feather', '-o', book])

  const outDir = join(dir, 'tunebook')
  const result = await runAva8(['tunebook', book, '-o', outDir])
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stderr, /Wrote 3 tunes/)

  const files = (await readdir(outDir)).sort()
  assert.deepEqual(files, ['tune-1.svg', 'tune-2.svg', 'tune-3.svg'])
  assert.equal(result.text.trim().split('\n').length, 3, 'the written paths go to stdout, one per line')

  const titles = []
  for (const file of files) {
    const svg = await readFile(join(outDir, file), 'utf8')
    assert.match(svg, /^<svg[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, `${file} is not a standalone SVG`)
    assert.match(svg, /class="abcjs-notehead"/, `${file} holds no notes`)
    titles.push(/aria-label="Sheet Music for &quot;(.+?)&quot;"/.exec(svg)?.[1])
  }
  assert.deepEqual(titles, [
    'CHAOSOPHIA Symphony — The Spiral Awakens',
    'CHAOSOPHIA Symphony — The Puzzle Connects',
    'CHAOSOPHIA Symphony — The Feather Flies',
  ], 'each file must hold its own tune, not three copies of the first')

  // `render --all-tunes` is the same path under the verb people reach for first.
  const viaRender = join(dir, 'all-tunes')
  const alias = await runAva8(['render', book, '--all-tunes', '-o', viaRender])
  assert.equal(alias.code, 0, alias.stderr)
  assert.deepEqual((await readdir(viaRender)).sort(), ['tune-1.svg', 'tune-2.svg', 'tune-3.svg'])
  assert.equal(
    await readFile(join(viaRender, 'tune-2.svg'), 'utf8'),
    await readFile(join(outDir, 'tune-2.svg'), 'utf8'),
  )

  // One SVG per tune is more than one file, so stdout is not an option.
  const noTarget = await runAva8(['tunebook', book])
  assert.equal(noTarget.code, 2)
  assert.equal(noTarget.stdout.byteLength, 0)
  assert.match(noTarget.stderr, /give a directory with -o <dir>/)

  // The engraving flags reach this path too.
  const wide = join(dir, 'tunebook-wide')
  const flagged = await runAva8(['tunebook', book, '-o', wide, '--staff-width', '300'])
  assert.equal(flagged.code, 0, flagged.stderr)
  const narrowSvg = await readFile(join(wide, 'tune-1.svg'), 'utf8')
  const wideSvg = await readFile(join(outDir, 'tune-1.svg'), 'utf8')
  assert.notEqual(narrowSvg, wideSvg, '--staff-width was discarded by tunebook')

  // A single-tune file is a one-entry tunebook, not an error.
  const lone = join(dir, 'tunebook-one')
  const oneTune = await runAva8(['tunebook', tunePath, '-o', lone])
  assert.equal(oneTune.code, 0, oneTune.stderr)
  assert.deepEqual(await readdir(lone), ['tune-1.svg'])
  assert.match(oneTune.stderr, /Wrote 1 tune\b/)
})

test('tunebook refuses invalid ABC and reads stdin like every other verb', async () => {
  const broken = await runAva8(['tunebook', brokenPath, '-o', join(dir, 'never')])
  assert.notEqual(broken.code, 0)
  assert.match(broken.stderr, /is not valid ABC/)

  const outDir = join(dir, 'tunebook-stdin')
  const piped = await runAva8(['tunebook', '-', '-o', outDir], { input: TUNE })
  assert.equal(piped.code, 0, piped.stderr)
  assert.deepEqual(await readdir(outDir), ['tune-1.svg'])
  assert.match(piped.stderr, /from stdin to/)
})

test('midi writes Standard MIDI File bytes to stdout', async () => {
  const result = await runAva8(['midi', tunePath])
  assert.equal(result.code, 0, result.stderr)
  assert.equal(result.stdout.subarray(0, 4).toString('latin1'), 'MThd')
  assert.ok(result.stdout.byteLength > 40, `only ${result.stdout.byteLength} bytes`)
  assert.ok(result.stdout.includes(Buffer.from('MTrk', 'latin1')), 'a MIDI file needs a track chunk')
})

test('midi -o writes a MIDI file to disk', async () => {
  const target = join(dir, 'tune.mid')
  const result = await runAva8(['midi', tunePath, '-o', target])
  assert.equal(result.code, 0, result.stderr)

  const bytes = await readFile(target)
  assert.equal(bytes.subarray(0, 4).toString('latin1'), 'MThd')
})

/** The example of jgwill/Miadi#1432, and the same score with a volume the tool cannot write. */
const EXAMPLE = 'X:1\nT:Example\nM:4/4\nL:1/4\nQ:1/4=60\n%%MIDI gchordoff\nK:C\n"C"CDEF|"G"GABc|]\n'
const WITH_VOLUME = 'X:1\nT:Part\nM:4/4\nL:1/4\nQ:1/4=60\nK:C\nV:1\n%%MIDI control 7 70\nCDEF|GABc|]\n'

test('midi makes the eight notes the example writes, and measure counts them', async () => {
  const target = join(dir, 'example.mid')
  const made = await runAva8(['midi', '-', '-o', target], { input: EXAMPLE })
  assert.equal(made.code, 0, made.stderr)
  assert.equal(made.stderr, `Wrote ${target}\n`, 'nothing was added or left out, so nothing else is said')

  const measured = await runAva8(['measure', target, '--json'])
  assert.equal(JSON.parse(measured.text).notes, 8)
})

test('midi on stdout is a MIDI file and nothing else, whatever abcjs prints', async () => {
  const target = join(dir, 'volume.mid')
  const toFile = await runAva8(['midi', '-', '-o', target], { input: WITH_VOLUME })
  const toStdout = await runAva8(['midi', '-'], { input: WITH_VOLUME })
  assert.equal(toStdout.code, 0, toStdout.stderr)
  assert.equal(toStdout.stdout.subarray(0, 4).toString('latin1'), 'MThd')
  assert.deepEqual(toStdout.stdout, await readFile(target))

  for (const result of [toFile, toStdout]) {
    assert.match(result.stderr, /not handled[^\n]*%%MIDI control 7 70/, 'the volume is lost, and the answer says which')
  }
})

test('render on stdout is a drawing and nothing else, whatever abcjs prints', async () => {
  const result = await runAva8(['render', '-'], { input: 'X:1\nT:Short\nM:4/4\nL:1/4\nK:C\nC/128 D/256|\n' })
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stderr, /noteSymbol/, 'abcjs still has something to say about this score')
  assert.match(result.text, /^<svg/)
})

test('midi says what it added for the chord names, and which tune it made', async () => {
  const played = await runAva8(['midi', '-'], { input: EXAMPLE.replace('%%MIDI gchordoff\n', '') })
  assert.match(played.stderr, /16 notes were added for the names of the chords[^\n]*%%MIDI gchordoff/)

  const two = await runAva8(['midi', '-'], { input: `${TUNE}\nX:2\nT:Second\nK:C\nCDEF|\n` })
  assert.equal(two.code, 0, two.stderr)
  assert.match(two.stderr, /stdin holds 2 tunes; the MIDI is of tune 1 only/)
})

test('the tempo nobody wrote is said, by midi and by frames, and not when one is given', async () => {
  const score = (meter, tempo = '') => `X:1\nT:Little tune\nM:${meter}\nL:1/8\n${tempo}K:C\nCDEFGA|]\n`
  const verbs = [['midi', '-', '-o', join(dir, 'tempo.mid')], ['frames', '-', '-o', join(dir, 'tempo-frames'), '--fps', '1']]
  for (const argv of verbs) {
    const said = async (abc, ...flags) => {
      const result = await runAva8([...argv, ...flags], { input: abc })
      assert.equal(result.code, 0, result.stderr)
      return result.stderr
    }
    assert.match(await said(score('3/4')), /stdin gives no number for its tempo, so 180 beats a minute are used\. Write a Q:/, argv[0])
    assert.match(await said(score('6/8')), /so 120 beats a minute are used/, `${argv[0]}, where a beat is three eighths`)
    assert.doesNotMatch(await said(score('3/4', 'Q:1/4=90\n')), /beats a minute/, argv[0])
    assert.doesNotMatch(await said(score('3/4'), '--tempo', '90'), /beats a minute/, argv[0])
  }
})

test('midi says that the tempo changes inside the tune, and how the file holds it', async () => {
  const target = join(dir, 'change.mid')
  const score = 'X:1\nT:Two tempos\nM:4/4\nL:1/4\nQ:1/4=120\nK:C\nCDEF|[Q:1/4=60]GABc|]\n'
  const made = await runAva8(['midi', '-', '-o', target], { input: score })
  assert.equal(made.code, 0, made.stderr)
  assert.match(made.stderr, /changes its tempo, to 60 beats a minute\. The MIDI has one tempo, and the notes after a change are written longer or shorter/)
  assert.doesNotMatch(made.stderr, /--tempo/)

  // What is said is what the file holds: one tempo, and a length that is right.
  const { tempos, seconds } = JSON.parse((await runAva8(['measure', target, '--json'])).text)
  assert.equal(tempos.length, 1)
  assert.ok(Math.abs(seconds - 6) < 0.01, `${seconds} s`)

  const slower = await runAva8(['midi', '-', '-o', target, '--tempo', '90'], { input: score })
  assert.match(slower.stderr, /--tempo is for the music before the first change/)
})

test('export turns a glyph melody into MIDI', async () => {
  const target = join(dir, 'spiral.mid')
  const result = await runAva8(['export', 'spiral', '--tempo', '132', '--instrument', 'triangle', '-o', target])
  assert.equal(result.code, 0, result.stderr)

  const bytes = await readFile(target)
  assert.equal(bytes.subarray(0, 4).toString('latin1'), 'MThd')
  // GM program 73 (flute) is what `triangle` maps to; a ProgramChange carries it.
  assert.ok(bytes.includes(Buffer.from([0xc0, 73])), 'the instrument reached the MIDI program change')
})

test('export on an unknown glyph exits non-zero and names the ones that exist', async () => {
  const result = await runAva8(['export', 'nonesuch'])
  assert.notEqual(result.code, 0)
  assert.equal(result.stdout.byteLength, 0)
  assert.match(result.stderr, /UnknownGlyphError/)
  assert.match(result.stderr, /spiral, puzzle, feather, crystal/)
})

test('symphony composes a multi-tune score with renumbered X: headers', async () => {
  const result = await runAva8(['symphony', '--glyphs', 'spiral,puzzle', '--tempo', '120', '--title', 'Probe'])
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.text, /^X:1$/m)
  assert.match(result.text, /^X:2$/m)
  assert.doesNotMatch(result.text, /^X:3$/m)
  assert.match(result.text, /^T:Probe — The Spiral Awakens$/m)
  assert.match(result.text, /^T:Probe — The Puzzle Connects$/m)
  assert.match(result.text, /^Q:120$/m)
  assert.match(result.stderr, /2 movements, 14 beats/)
})

test('info reports the parsed headers and a clean verdict', async () => {
  const result = await runAva8(['info', tunePath])
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.text, /^Title:\s+Command Line Tune$/m)
  assert.match(result.text, /^Meter:\s+4\/4$/m)
  assert.match(result.text, /^Unit note length:\s+1\/8$/m)
  assert.match(result.text, /^Key:\s+Cmin$/m)
  assert.match(result.text, /^Tempo:\s+96 \(Andante\)$/m)
  assert.match(result.text, /^Tunes:\s+1$/m)
  assert.match(result.text, /^Valid:\s+yes$/m)
})

test('info --json is machine-readable and info on broken ABC exits non-zero', async () => {
  const json = await runAva8(['info', tunePath, '--json'])
  assert.equal(json.code, 0)
  const parsed = JSON.parse(json.text)
  assert.equal(parsed.headers.title, 'Command Line Tune')
  assert.equal(parsed.valid, true)
  assert.equal(parsed.tunes, 1)

  const broken = await runAva8(['info', brokenPath])
  assert.equal(broken.code, 1)
  assert.match(broken.text, /^Valid:\s+no$/m)
  assert.match(broken.text, /error:\s+Missing X: reference number header/)
})

test('render refuses invalid ABC with the reason on stderr', async () => {
  const result = await runAva8(['render', brokenPath])
  assert.notEqual(result.code, 0)
  assert.equal(result.stdout.byteLength, 0, 'nothing half-rendered reaches stdout')
  assert.match(result.stderr, /is not valid ABC/)
  assert.match(result.stderr, /Missing K: key header/)
})

test('a missing file argument and a missing file both fail cleanly', async () => {
  const noArg = await runAva8(['render'])
  assert.notEqual(noArg.code, 0)
  assert.match(noArg.stderr, /needs a file argument/)

  const missing = await runAva8(['midi', join(dir, 'nope.abc')])
  assert.notEqual(missing.code, 0)
  assert.match(missing.stderr, /Cannot read/)
})

test('a wrong command line exits 2, because 1 says a claim failed', async () => {
  for (const args of [['verify', tunePath, '--mode'], ['midi', tunePath, '-o']]) {
    const { code, stderr } = await runAva8(args)
    assert.equal(code, 2, `${args.join(' ')}: ${stderr}`)
    assert.match(stderr, /needs a value/)
  }
})

test('an unknown verb exits 2 with the usage on stderr', async () => {
  const result = await runAva8(['frobnicate'])
  assert.equal(result.code, 2)
  assert.match(result.stderr, /unknown verb "frobnicate"/)
  assert.match(result.stderr, /Usage: orpheus/)
})

test('init writes music-data.json and refuses to overwrite it without --force', async () => {
  const target = join(dir, 'init')
  const first = await runAva8(['init', target, '--force'])
  assert.equal(first.code, 0, first.stderr)
  assert.match(first.text, /Music data written to/)

  const written = JSON.parse(await readFile(join(target, 'music-data.json'), 'utf8'))
  assert.deepEqual(Object.keys(written.glyphs), ['spiral', 'puzzle', 'feather', 'crystal'])
  assert.equal(written.glyphs.spiral.name, 'The Spiral Awakens')
  assert.ok(written.instruments.sine, 'the instruments travel with the cosmology')

  const again = await runAva8(['init', target])
  assert.notEqual(again.code, 0)
  assert.match(again.stderr, /already exists — pass --force/)

  const forced = await runAva8(['init', target, '--force'])
  assert.equal(forced.code, 0)
})

test('--music-data swaps the cosmology for every verb', async () => {
  const cosmology = {
    glyphs: {
      beacon: {
        id: 'beacon',
        name: 'The Beacon Turns',
        emoji: '🗼',
        color: '#123456',
        description: 'One glyph, entirely unrelated to Chaosophia.',
        notes: ['D4', 'A4', 'D5'],
        abcNotation: 'X:1\nT:The Beacon Turns\nM:4/4\nL:1/8\nK:D\nD2A2d4|',
      },
    },
    instruments: {
      lamp: {
        id: 'lamp',
        name: 'Lamp',
        icon: '💡',
        description: 'A test timbre.',
        oscillatorType: 'square',
        envelope: { attack: 0.01, decay: 0.1, sustain: 0.5, release: 0.2 },
      },
    },
    glyphInstrumentSettings: {},
  }
  const path = join(dir, 'beacon.json')
  await writeFile(path, JSON.stringify(cosmology), 'utf8')

  const listed = await runAva8(['glyphs', '--music-data', path])
  assert.equal(listed.code, 0, listed.stderr)
  assert.match(listed.text, /beacon/)
  assert.doesNotMatch(listed.text, /spiral/)
  assert.match(listed.text, /1 glyphs/)

  // The same swap through the environment variable `chaosophia.js` used.
  const composed = await runAva8(['symphony'], { env: { MUSIC_DATA_PATH: path } })
  assert.equal(composed.code, 0, composed.stderr)
  assert.match(composed.text, /T:CHAOSOPHIA Symphony — The Beacon Turns/)
  assert.doesNotMatch(composed.text, /Spiral/)
})

test('serve on a port that is taken says which one, and what to do', async () => {
  const { createServer } = await import('node:net')
  const other = createServer()
  await new Promise((resolvePromise) => other.listen(0, '127.0.0.1', resolvePromise))
  try {
    const { port } = other.address()
    const result = await runAva8(['serve', '--port', String(port)])
    assert.equal(result.code, 1)
    assert.equal(
      result.stderr,
      `orpheus: port ${port} is already in use on 127.0.0.1. Stop the program that has it, or choose another port with --port <n>.\n`,
    )
  } finally {
    await new Promise((resolvePromise) => other.close(resolvePromise))
  }
})

test('serve boots on an ephemeral port, answers, and stops on SIGTERM', async () => {
  const { spawn } = await import('node:child_process')
  const { binPath, packageRoot } = await import('./helpers/cli.mjs')

  const child = spawn(process.execPath, [binPath, 'serve', '--port', '0'], { cwd: packageRoot })
  try {
    const url = await new Promise((resolvePromise, reject) => {
      let buffered = ''
      const timer = setTimeout(() => reject(new Error(`serve printed no URL; saw ${JSON.stringify(buffered)}`)), 10_000)
      child.stdout.on('data', (chunk) => {
        buffered += chunk.toString('utf8')
        const found = /(http:\/\/127\.0\.0\.1:\d+)/.exec(buffered)
        if (found) {
          clearTimeout(timer)
          resolvePromise(found[1])
        }
      })
      child.on('error', reject)
    })

    const health = await fetch(`${url}/api/health`)
    assert.equal(health.status, 200)
    assert.deepEqual(await health.json(), { ok: true, store: 'memory', glyphs: 4 })

    const melodies = await (await fetch(`${url}/api/melodies`)).json()
    assert.equal(melodies.length, 4, 'the cosmology seeded itself on the first listing')
  } finally {
    const exited = new Promise((resolvePromise) => child.once('close', resolvePromise))
    child.kill('SIGTERM')
    await exited
  }
})
