/**
 * The `%%MIDI` instructions of a tune: what abcjs does with them, and what it drops.
 *
 * abcjs keeps an instruction in one of two places. Written before the first
 * music line it goes to `tune.formatting.midi`, one value per command. Written
 * after, it becomes an element of its part. The two are read by different code,
 * so the same instruction can be obeyed in a part and ignored in the head:
 * `gchordoff` is one of these.
 */

import type { AbcjsVisualObj } from './types.js'

interface VoiceElement {
  el_type?: string
  cmd?: string
  params?: unknown[]
}

interface MidiTune {
  formatting?: { midi?: Record<string, unknown> }
  lines?: Array<{ staff?: Array<{ voices?: VoiceElement[][] }> }>
}

/**
 * Write every `I:MIDI …` line as `%%MIDI …`.
 *
 * The ABC standard gives the two the same meaning. abcjs reads the first as a
 * remark and obeys nothing in it. The length does not change, so neither does
 * any position in the text.
 */
export function readInstructionFields(abc: string): string {
  return abc.replace(/^I:(?=[ \t]*midi[ \t])/gim, '%%')
}

/** What abcjs 6.6.4 obeys in the head of a tune, with `gchordoff`, which {@link silenceChordsFromHead} obeys. */
const OBEYED_IN_HEAD: ReadonlySet<string> = new Set([
  'program', 'transpose', 'channel', 'beat', 'beataccents', 'nobeataccents',
  'drum', 'drumbars', 'drumon', 'drumoff', 'drummap',
  'gchord', 'gchordon', 'gchordoff', 'bassprog', 'bassvol', 'chordprog', 'chordvol',
])

/** Every part of the tune at its first line, in the order abcjs plays them. */
function firstLineOfEachPart(tune: MidiTune): VoiceElement[][] {
  const parts: VoiceElement[][] = []
  for (const line of tune.lines ?? []) {
    let part = 0
    for (const staff of line.staff ?? []) {
      for (const voice of staff.voices ?? []) {
        parts[part] ??= voice
        part += 1
      }
    }
  }
  return parts
}

/**
 * Obey a `%%MIDI gchordoff` that stands in the head of the tune.
 *
 * It is written at the start of every part, where abcjs reads it. abcjs's own
 * `chordsOff` option would also silence a part that turns the chords back on.
 */
export function silenceChordsFromHead(visualObj: AbcjsVisualObj): void {
  const tune = visualObj as MidiTune
  const switches = Object.keys(tune.formatting?.midi ?? {}).filter((cmd) => cmd === 'gchordoff' || cmd === 'gchordon')
  if (switches[switches.length - 1] !== 'gchordoff') return
  for (const part of firstLineOfEachPart(tune)) {
    part.unshift({ el_type: 'midi', cmd: 'gchordoff', params: [] })
  }
}

/** The text abcjs parses for the first tune: the lines above `X:`, then the tune up to its blank line. */
function firstTuneText(abc: string): string {
  const text = abc.trim()
  const start = Math.max(text.search(/^X:/m), 0)
  const [tune = ''] = text.slice(start).split(/\nX:|\r?\n\r?\n/)
  return text.slice(0, start) + tune
}

const INSTRUCTION = /^%%[ \t]*midi[ \t]+=?[ \t]*([^%\r\n]+)|\[I:[ \t]*midi[ \t]+=?[ \t]*([^\]%\r\n]+)\]/gim

/**
 * The instructions of the first tune that abcjs did not handle, as they are written.
 *
 * @param refused the commands abcjs said it did not handle while it read the parts
 */
export function unhandledInstructions(abc: string, visualObj: AbcjsVisualObj, refused: ReadonlySet<string>): string[] {
  const tune = visualObj as MidiTune
  const written = [...firstTuneText(abc).matchAll(INSTRUCTION)].map((match) => {
    const text = (match[1] ?? match[2] ?? '').trim().replace(/\s+/g, ' ')
    return { text, cmd: text.split(' ')[0] ?? '' }
  })

  // The head keeps one value per command, so a second `control` erases the
  // first. Counting what stands in the parts tells which written ones were in the head.
  const inHead = new Map<string, number>()
  for (const { cmd } of written) inHead.set(cmd, (inHead.get(cmd) ?? 0) + 1)
  for (const line of tune.lines ?? []) {
    for (const element of (line.staff ?? []).flatMap((staff) => staff.voices ?? []).flat()) {
      if (element.el_type === 'midi' && element.cmd) inHead.set(element.cmd, (inHead.get(element.cmd) ?? 0) - 1)
    }
  }

  const seen = new Map<string, number>()
  const unhandled = new Set<string>()
  for (const { text, cmd } of written) {
    const nth = (seen.get(cmd) ?? 0) + 1
    seen.set(cmd, nth)
    const lostInHead = nth <= (inHead.get(cmd) ?? 0) && !OBEYED_IN_HEAD.has(cmd)
    if (refused.has(cmd) || lostInHead) unhandled.add(`%%MIDI ${text}`)
  }
  return [...unhandled]
}

/** One `console.log` call of abcjs, read: a command it refused, or anything else as text. */
export function readAbcjsMessage(args: readonly unknown[]): { refused: string } | { message: string } {
  const first = String(args[0] ?? '')
  if (first.startsWith('MIDI seq: midi cmd not handled')) return { refused: String(args[1]) }
  if (first === 'unhandled midi param') {
    return { refused: String((args[1] as VoiceElement | undefined)?.el_type) }
  }
  return {
    message: args.map((arg) => (typeof arg === 'string' ? arg : (JSON.stringify(arg) ?? String(arg)))).join(' ').trim(),
  }
}
