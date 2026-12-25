import { joinAbcTunes, setAbcHeader } from './abc.js'
import { ava8Config } from './config.js'
import { getGlyph, glyphIds } from './glyphs.js'
import { clampTempo } from './tempo.js'

/**
 * Compose a multi-movement piece from the loaded cosmology.
 *
 * The prototype had no composition layer — glyph melodies were played one at a
 * time from a React component. This is the smallest structure that lets a
 * sequence of glyphs become one score.
 */

export interface SymphonyMovement {
  /** Glyph id, resolved against whatever cosmology is loaded at render time. */
  glyph: string
  tempo?: number
  instrumentId?: string
  /** How many times the movement's body repeats. Default 1. */
  repeats?: number
}

export interface Symphony {
  title: string
  movements: SymphonyMovement[]
}

/**
 * Build a symphony from a terse spec. With no `glyphs`, every glyph of the
 * loaded cosmology becomes one movement, in declaration order.
 */
export function buildSymphony(spec: {
  title?: string
  glyphs?: string[]
  tempo?: number
  instrumentId?: string
} = {}): Symphony {
  const ids = spec.glyphs && spec.glyphs.length > 0 ? spec.glyphs : glyphIds()
  const tempo = clampTempo(spec.tempo ?? ava8Config.defaults.tempo)
  const instrumentId = spec.instrumentId ?? ava8Config.defaults.instrumentId

  return {
    title: spec.title ?? `${ava8Config.app.name} Symphony`,
    movements: ids.map((glyph) => ({ glyph, tempo, instrumentId, repeats: 1 })),
  }
}

/**
 * Render the symphony as one multi-tune ABC file.
 *
 * Each movement contributes one tune carrying the glyph's own notation, with
 * `T:` rewritten to `<symphony title> — <glyph name>` and `Q:` set to the
 * movement tempo. `X:` is renumbered 1..n by `joinAbcTunes`, so the indices are
 * always sequential no matter what the source glyphs declared (every shipped
 * glyph declares `X:1`).
 *
 * @throws {UnknownGlyphError} when a movement names a glyph absent from the
 * loaded cosmology.
 */
export function symphonyToAbc(symphony: Symphony): string {
  const tunes = symphony.movements.map((movement) => {
    const glyph = getGlyph(movement.glyph)
    const repeats = Math.max(1, Math.trunc(movement.repeats ?? 1))

    let abc = glyph.abcNotation
    abc = setAbcHeader(abc, 'T', `${symphony.title} — ${glyph.name}`)
    abc = setAbcHeader(abc, 'Q', String(clampTempo(movement.tempo ?? ava8Config.defaults.tempo)))

    if (repeats > 1) {
      const lines = abc.replace(/\r\n?/g, '\n').split('\n')
      const keyLine = lines.findIndex((line) => /^[ \t]*K:/.test(line))
      if (keyLine !== -1) {
        const body = lines.slice(keyLine + 1).filter((line) => line.trim() !== '')
        const repeated: string[] = []
        for (let i = 0; i < repeats; i++) repeated.push(...body)
        abc = [...lines.slice(0, keyLine + 1), ...repeated].join('\n')
      }
    }

    return abc
  })

  return joinAbcTunes(tunes)
}

/**
 * Total length in beats, counting one beat per note of each glyph's `notes`
 * array times the movement's repeat count. `notes` — not the ABC body — is the
 * canonical melody in core, so this stays correct across cosmology swaps.
 */
export function symphonyDurationBeats(symphony: Symphony): number {
  return symphony.movements.reduce((total, movement) => {
    const glyph = getGlyph(movement.glyph)
    const repeats = Math.max(1, Math.trunc(movement.repeats ?? 1))
    return total + glyph.notes.length * repeats
  }, 0)
}
