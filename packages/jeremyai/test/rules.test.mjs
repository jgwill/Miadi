/**
 * The four rules, each asserted rather than described.
 *
 * They were paid for on 2026-08-16 rendering eleven pieces of Jerry's atelier
 * through `atelier_render.sh`. A rule that lives only in a comment is a rule
 * that gets re-learned, so each one has a test that fails if the enforcement
 * is removed.
 *
 * No test here needs an external binary except where it says so, and those
 * SKIP with a message when the binary is absent — a missing tool must never
 * read as a broken package.
 */

import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import {
  BINARIES,
  columnCount,
  EmptyArtefactError,
  logLines,
  MissingBinaryError,
  parseDimensions,
  probeBinary,
  requireBinary,
  retract,
  runLogged,
  runStep,
  SOUNDFONT_SEARCH,
  soundfontSearchList,
  SoundfontNotFoundError,
  ToolFailedError,
  ToolReportedErrorError,
  whichBinary,
} from '../dist/index.js'

const NODE = { bin: process.execPath, purpose: 'running a probe script in these tests', install: 'n/a' }

async function scratch() {
  return await mkdtemp(join(tmpdir(), 'jeremyai-test-'))
}

// ── binaries are probed, and a miss is a name, not a stack trace ───────────

test('whichBinary resolves a real binary on PATH and misses a nonsense one', () => {
  assert.ok(whichBinary('node') || whichBinary('sh'), 'neither node nor sh is on PATH')
  assert.equal(whichBinary('definitely-not-a-binary-2ee0f1'), undefined)
})

test('whichBinary accepts an absolute path, so a render bin off PATH still resolves', () => {
  assert.equal(whichBinary(process.execPath), process.execPath)
  assert.equal(whichBinary('/definitely/not/here/2ee0f1'), undefined)
})

test('a missing binary is refused BY NAME, never as a spawn stack trace', () => {
  const spec = { bin: 'definitely-not-a-binary-2ee0f1', purpose: 'proving the refusal', install: 'apt install nothing' }
  assert.throws(
    () => requireBinary(spec),
    (error) => {
      assert.ok(error instanceof MissingBinaryError)
      assert.equal(error.binary, spec.bin)
      assert.equal(error.purpose, spec.purpose)
      assert.match(error.message, /proving the refusal/)
      assert.match(error.message, /apt install nothing/)
      // the thing it must NOT be
      assert.doesNotMatch(error.message, /ENOENT|spawn /)
      return true
    },
  )
})

test('every declared binary says what it is for and how to install it', () => {
  for (const [name, spec] of Object.entries(BINARIES)) {
    assert.equal(typeof spec.bin, 'string', `${name} has no bin`)
    assert.ok(spec.purpose.length > 10, `${name} does not say what it is for`)
    assert.ok(spec.install.length > 0, `${name} does not say how to get it`)
  }
})

// ── RULE 2: nothing is piped ──────────────────────────────────────────────

test('RULE 2 — a tool writes a log file, and the log is read back', async () => {
  const dir = await scratch()
  try {
    const logPath = join(dir, 'run.log')
    const result = await runLogged({
      spec: NODE,
      args: ['-e', 'process.stdout.write("out-line\\n"); process.stderr.write("err-line\\n")'],
      logPath,
    })
    assert.equal(result.code, 0)
    // BOTH streams landed in the one file — no pipe, no filter, no truncation
    assert.match(result.log, /out-line/)
    assert.match(result.log, /err-line/)
    assert.equal(await readFile(logPath, 'utf8'), result.log)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('RULE 2 — a non-zero exit is the tool own status, carrying its log', async () => {
  const dir = await scratch()
  try {
    await assert.rejects(
      runStep({
        spec: NODE,
        args: ['-e', 'process.stderr.write("boom\\n"); process.exit(3)'],
        logPath: join(dir, 'fail.log'),
      }),
      (error) => {
        assert.ok(error instanceof ToolFailedError)
        assert.equal(error.code, 3)
        assert.match(error.message, /boom/)
        return true
      },
    )
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

// ── RULE 1: exit 0 while printing errors ──────────────────────────────────

test('RULE 1 — a tool that exits 0 while printing an error FAILS the step', async () => {
  const dir = await scratch()
  try {
    await assert.rejects(
      runStep({
        spec: NODE,
        args: ['-e', 'process.stdout.write("Error: bar 12 has 9 units instead of 8\\n"); process.exit(0)'],
        logPath: join(dir, 'exit0.log'),
      }),
      (error) => {
        assert.ok(error instanceof ToolReportedErrorError)
        assert.equal(error.lines.length, 1)
        assert.match(error.message, /still returned 0/)
        return true
      },
    )
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('RULE 1 — a benign line is allowlisted BY NAME, not by loosening the scan', async () => {
  const dir = await scratch()
  try {
    const artefact = join(dir, 'page.svg')
    const result = await runStep({
      spec: NODE,
      args: [
        '-e',
        `require('node:fs').writeFileSync(${JSON.stringify(artefact)}, 'x');` +
          `process.stdout.write("svg close: stack not empty (error)\\n")`,
      ],
      logPath: join(dir, 'benign.log'),
      artefact,
      benign: [/svg close: stack not empty/],
    })
    assert.equal(result.bytes, 1)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('warnings are surfaced, and are not fatal', async () => {
  const dir = await scratch()
  try {
    const result = await runStep({
      spec: NODE,
      args: ['-e', 'process.stdout.write("source.abc:57:9: warning: Line underfull\\n")'],
      logPath: join(dir, 'warn.log'),
    })
    assert.equal(result.warnings.length, 1)
    assert.match(result.warnings[0], /Line underfull/)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

// ── the failure this package exists to catch ──────────────────────────────

test('a zero-byte artefact from a tool that reported SUCCESS is a failure', async () => {
  const dir = await scratch()
  try {
    const artefact = join(dir, 'empty.mid')
    await assert.rejects(
      runStep({
        spec: NODE,
        args: ['-e', `require('node:fs').writeFileSync(${JSON.stringify(artefact)}, '')`],
        logPath: join(dir, 'empty.log'),
        artefact,
      }),
      (error) => {
        assert.ok(error instanceof EmptyArtefactError)
        assert.match(error.message, /worse than one that is absent/)
        return true
      },
    )
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('an artefact the tool never wrote at all is the same failure', async () => {
  const dir = await scratch()
  try {
    await assert.rejects(
      runStep({
        spec: NODE,
        args: ['-e', '0'],
        logPath: join(dir, 'none.log'),
        artefact: join(dir, 'never-written.mid'),
      }),
      EmptyArtefactError,
    )
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

// ── RULE 4: a failed step retracts its own output ─────────────────────────

test('RULE 4 — the artefact of a failed step is DELETED, not left for the next step', async () => {
  const dir = await scratch()
  try {
    const artefact = join(dir, 'poisoned.mid')
    await assert.rejects(
      runStep({
        spec: NODE,
        args: [
          '-e',
          `require('node:fs').writeFileSync(${JSON.stringify(artefact)}, 'plausible bytes');` +
            `process.stdout.write("Error: out of sequence voice\\n")`,
        ],
        logPath: join(dir, 'poison.log'),
        artefact,
      }),
      ToolReportedErrorError,
    )
    await assert.rejects(stat(artefact), /ENOENT/, 'the poisoned artefact survived the failure')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('retract never throws on a path that is not there', async () => {
  await retract(join(tmpdir(), 'jeremyai-nothing-here-2ee0f1'))
  await retract(undefined)
})

// ── RULE 3: identify prints no trailing newline ───────────────────────────

test('RULE 3 — dimensions parse with NO trailing newline, which is what identify prints', () => {
  const withoutNewline = parseDimensions('1224 8590')
  assert.deepEqual(withoutNewline, { width: 1224, height: 8590, measured: true })
  assert.deepEqual(parseDimensions('1224 8590\n'), withoutNewline)
  assert.deepEqual(parseDimensions('  1224   8590  '), withoutNewline)
})

test('RULE 3 — an unreadable measurement downgrades, it does not throw', () => {
  for (const text of ['', '\n', 'identify: no decode delegate', '0 0', '1224']) {
    const dims = parseDimensions(text)
    assert.equal(dims.measured, false, `"${text}" should not read as measured`)
    assert.equal(dims.width, 0)
  }
})

test('column count aims near 1.4 and clamps to 1..4', () => {
  assert.equal(columnCount(1000, 1000), 1)
  assert.equal(columnCount(1000, 3000), 2)
  assert.equal(columnCount(1000, 20000), 4, 'a very tall strip clamps rather than exploding')
  assert.equal(columnCount(0, 0), 1, 'an unmeasured page tiles into one column, never zero')
  assert.equal(columnCount(-1, 500), 1)
})

test('logLines tolerates a log with no trailing newline', () => {
  assert.deepEqual(logLines('a\nb'), ['a', 'b'])
  assert.deepEqual(logLines('a\r\nb\n'), ['a', 'b'])
  assert.deepEqual(logLines(''), [])
})

// ── the soundfont search ──────────────────────────────────────────────────

test('the soundfont search list is non-empty and every entry is a path, not a URL', () => {
  assert.ok(SOUNDFONT_SEARCH.length >= 8)
  for (const path of SOUNDFONT_SEARCH) {
    assert.doesNotMatch(path, /^https?:/, 'a URL is the browser player meaning; fluidsynth needs a path')
    assert.ok(path.startsWith('/') || path.startsWith('~/'))
    assert.match(path, /\.sf2$/)
  }
})

test('the env names come first, in order, and ~ is resolved against HOME', () => {
  const list = soundfontSearchList({
    MIADI_SOUNDFONT: '/primary.sf2',
    JAMAI_SOUNDFONT: '/legacy.sf2',
    ATELIER_SOUNDFONT: '/atelier.sf2',
    HOME: '/home/someone',
  })
  assert.deepEqual(list.slice(0, 3), ['/primary.sf2', '/legacy.sf2', '/atelier.sf2'])
  assert.ok(list.includes('/home/someone/.local/share/soundfonts/FluidR3_GM.sf2'))
  assert.equal(list.some((path) => path.startsWith('~')), false)
})

test('the refusal prints every path tried, so "I set the variable" is checkable', () => {
  // Built from the list rather than by emptying the host: a machine that HAS a
  // soundfont must still be able to run this test.
  const searched = soundfontSearchList({ MIADI_SOUNDFONT: '/not/here/bank-2ee0f1.sf2', HOME: '/nowhere' })
  const error = new SoundfontNotFoundError(searched)
  assert.equal(error.searched[0], '/not/here/bank-2ee0f1.sf2', 'an explicit path that missed must still be shown')
  assert.match(error.message, /Search list tried, in order/)
  assert.match(error.message, /MIADI_SOUNDFONT=/)
  for (const path of searched) assert.ok(error.message.includes(path), `${path} is not in the refusal`)
})

test('findSoundfont returns a readable bank when the host has one', async (t) => {
  const { findSoundfont } = await import('../dist/index.js')
  let found
  try {
    found = findSoundfont()
  } catch (error) {
    assert.ok(error instanceof SoundfontNotFoundError)
    t.skip('no soundfont on this host — apt install fluid-soundfont-gm')
    return
  }
  const size = (await stat(found)).size
  assert.ok(size > 0, `${found} is empty`)
})

// ── one guarded end-to-end touch of a real binary ─────────────────────────

test('RULE 1 + RULE 4 against the REAL abc2midi: exit 0, an error printed, a .mid written', async (t) => {
  if (!probeBinary(BINARIES.abc2midi.bin)) {
    t.skip(`${BINARIES.abc2midi.bin} is not installed — ${BINARIES.abc2midi.install}`)
    return
  }
  const dir = await scratch()
  try {
    // An unclosed chord. Observed on abc2midi 4.88 (2026-08-17):
    //   exit 0 · stdout "Error in line-char 7-10 : Sustained notes beyond end
    //   of track" · 122 bytes of plausible-looking MIDI on disk.
    // This is the whole reason the package exists, reproduced.
    const abc = join(dir, 'broken.abc')
    await writeFile(abc, 'X:1\nT:broken\nM:4/4\nL:1/8\nK:C\n[CEG CDEF |\n')
    const midi = join(dir, 'broken.mid')
    await assert.rejects(
      runStep({
        spec: BINARIES.abc2midi,
        args: [abc, '-o', midi],
        logPath: join(dir, 'abc2midi.log'),
        artefact: midi,
      }),
      (error) => {
        assert.ok(
          error instanceof ToolReportedErrorError || error instanceof ToolFailedError,
          `unexpected ${error?.constructor?.name}: ${error?.message}`,
        )
        return true
      },
    )
    await assert.rejects(stat(midi), /ENOENT/, 'RULE 4: the rejected .mid must not survive')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
