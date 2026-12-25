/**
 * The provenance block — what makes a generated score answerable.
 *
 * Every generator in the atelier carries a header that separates three things
 * a reader would otherwise have to guess at:
 *
 *   MESURÉ                              what was measured, and by what method
 *   DONNÉ PAR LUI / PAR ELLE            what came from the person
 *   CHOISI PAR MOI, ET QU'IL DÉFAIT     what the agent chose, and can be undone
 *     D'UN MOT                          with a word
 *
 * The headings stay in French because they are quoted from the sessions that
 * produced them, and a translated quote is no longer a quote.
 *
 * All three sections are required. A block missing one is worse than no block:
 * it implies the missing category was empty. Most often the section an author
 * wants to skip is the third, and the third is the one that matters — a choice
 * presented as a measurement is the only dishonest move available here.
 */

export class ProvenanceMissing extends Error {}

export interface Provenance {
  /** What was measured, each line carrying its method or its figure. */
  measured: readonly string[]
  /** What came from the person: their pitches, their timing, their form. */
  given: readonly string[]
  /** What the agent chose. Tempo, timbre, order, register windows. */
  chosen: readonly string[]
  /** Optional: what was got wrong on the way, written in the past tense. */
  corrected?: readonly string[]
  /** Optional title for the block. */
  title?: string
  /** Comment prefix. `%` for ABC, which is the default. */
  comment?: string
  /** Total line width including the prefix. */
  width?: number
}

const HEADINGS = {
  measured: "MESURÉ",
  given: "DONNÉ PAR LUI / PAR ELLE",
  chosen: "CHOISI PAR MOI, ET QU'IL DÉFAIT D'UN MOT",
  corrected: "CORRIGÉ APRÈS MESURE",
} as const

function wrap(text: string, width: number): string[] {
  const words = String(text).split(/\s+/).filter(Boolean)
  if (words.length === 0) return [""]
  const lines: string[] = []
  let line = ""
  for (const word of words) {
    if (line && line.length + 1 + word.length > width) {
      lines.push(line)
      line = word
    } else {
      line = line ? `${line} ${word}` : word
    }
  }
  if (line) lines.push(line)
  return lines
}

/**
 * Render the block. Throws `ProvenanceMissing` when any required section is
 * empty, naming which — because the author who omitted it is the one person
 * who can say what belonged there.
 */
export function provenance(p: Provenance): string {
  const missing = (["measured", "given", "chosen"] as const).filter(
    (key) => !p[key] || p[key]!.length === 0,
  )
  if (missing.length > 0) {
    throw new ProvenanceMissing(
      `provenance is missing: ${missing.map((m) => HEADINGS[m]).join(", ")}. ` +
        "All three are required. An absent section reads as an empty one, and " +
        "the section an author skips is usually the third — which is the one " +
        "that lets a person undo a choice they never agreed to.",
    )
  }

  const mark = p.comment ?? "%"
  const width = p.width ?? 73
  const rule = mark + " " + "═".repeat(Math.max(4, width - mark.length - 1))
  const out: string[] = [rule]

  if (p.title) {
    for (const line of wrap(p.title, width - mark.length - 3)) {
      out.push(`${mark} ${line}`)
    }
    out.push(`${mark}`)
  }

  const sections: Array<[string, readonly string[] | undefined]> = [
    [HEADINGS.measured, p.measured],
    [HEADINGS.given, p.given],
    [HEADINGS.chosen, p.chosen],
    [HEADINGS.corrected, p.corrected],
  ]

  for (const [heading, lines] of sections) {
    if (!lines || lines.length === 0) continue
    const dashes = Math.max(3, width - mark.length - heading.length - 6)
    out.push(`${mark} ─── ${heading} ${"─".repeat(dashes)}`)
    for (const entry of lines) {
      const wrapped = wrap(entry, width - mark.length - 5)
      wrapped.forEach((line, i) => {
        out.push(`${mark}   ${i === 0 ? "" : "  "}${line}`)
      })
    }
    out.push(`${mark}`)
  }

  out.push(rule)
  return out.join("\n")
}
