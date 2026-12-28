import { loadAbcjs, type AbcjsSource } from './loader.js'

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
