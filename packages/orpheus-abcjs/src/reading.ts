import { loadAbcjs, type AbcjsSource } from './loader.js'
import { startQpm } from './tempo.js'
import type { AbcjsModule, AbcjsVisualObj } from './types.js'

/**
 * Run a synchronous abcjs call and keep what it prints.
 *
 * abcjs reports through `console.log`, which node writes on standard output:
 * the same place `orpheus midi` writes the file.
 */
export function hearing<T>(heard: unknown[][], fn: () => T): T {
  const log = console.log
  console.log = (...args: unknown[]) => {
    heard.push(args)
  }
  try {
    return fn()
  } finally {
    console.log = log
  }
}

/**
 * What abcjs could not read in each tune of an ABC file, in plain text.
 *
 * abcjs leaves out a sign it does not know, and what follows a chord nobody closed, and goes on.
 * The drawing and the MIDI file then miss notes, and neither can say so. Signs it does not know,
 * such as `!8va(!`, are here too. The lines are counted from the first line of the tune.
 *
 * One list for each tune, empty when all of it was read.
 */
export async function abcReadingWarnings(abc: string, source?: AbcjsSource): Promise<string[][]> {
  const abcjs = await loadAbcjs(source)
  return (abcjs.parseOnly?.(abc) ?? []).map((tune) => (tune.warnings ?? []).map(plainWarning))
}

/** `Music Line:7:8: Unknown character ignored:  CD<span …>?</span>EF` is written for a page. */
function plainWarning(warning: string): string {
  const text = String(warning)
    .replace(/<span[^>]*>/g, ' >>')
    .replace(/<\/span>/g, '<< ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
  const at = /^Music Line:(\d+):(\d+):\s*([\s\S]*)$/.exec(text)
  return at ? `line ${at[1]}, character ${at[2]}: ${at[3]}` : text
}

/** What a person should know about the tempo of a tune, in beats of the meter a minute. */
export interface AbcTempo {
  /** The tempo abcjs chose, because no `Q:` gives a number before the first note. `null` when one does. */
  assumed: number | null
  /**
   * The other tempos the music goes to, in order, each once.
   *
   * A MIDI file made here has one tempo. After a change the notes are written longer or shorter
   * instead: the file sounds as the score says, and what is drawn from it shows other note values.
   */
  changes: number[]
}

/** The tempo of one parsed tune. A build without `synth.sequence` tells nothing of its changes. */
export function readTempo(abcjs: AbcjsModule, tune: AbcjsVisualObj, abc: string): AbcTempo {
  const qpm = startQpm(tune, abc)
  const parts = hearing([], () => abcjs.synth?.sequence?.(tune, qpm === undefined ? {} : { qpm })) ?? []
  const isTempo = (element: { el_type?: string }): boolean => element.el_type === 'tempo'
  const [start, ...later] = parts.flatMap((part) => part.filter(isTempo).map((element) => element.qpm))
  const first = parts[0] ?? []
  // The first mark is the one abcjs starts from. A second one before any note is a `Q:` of the music.
  const setInMusic = first.slice(0, first.findIndex((element) => element.el_type === 'note')).filter(isTempo).length > 1
  const written = (tune.metaText?.tempo as { bpm?: number } | undefined)?.bpm
  return {
    assumed: written || setInMusic ? null : (qpm ?? null),
    changes: [...new Set(later)].filter((bpm): bpm is number => bpm !== undefined && bpm !== start),
  }
}

/** The tempo of each tune of an ABC file, as abcjs plays it. */
export async function abcTempos(abc: string, source?: AbcjsSource): Promise<AbcTempo[]> {
  const abcjs = await loadAbcjs(source)
  return (abcjs.parseOnly?.(abc) ?? []).map((tune) => readTempo(abcjs, tune, abc))
}
