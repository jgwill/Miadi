/**
 * The semantic-correction advisory.
 *
 * A hosted transcription faithfully reproduces recurring mishearings. This
 * module resolves that **by warning, never by rewriting** — per
 * `rispecs/transcription.spec.md`. There is deliberately no `applyCorrections`
 * export here, and there never should be: the spoken original is sovereign, and
 * a downstream reader is free to honor or ignore what this flags.
 *
 * Every entry below was verified against the real 47-manifest / 86-transcript
 * corpus at `_miadi_composition_samples/compositions-nyro/` before being
 * encoded. Two plausible-looking candidates were *rejected* on inspection:
 * `Ermes` (11 corpus hits — all the French "en termes de", not Hermes) and
 * `Media` (Plex media center, spelled correctly). A correction table that
 * flags correct speech is worse than no table.
 */

/** One flagged mishearing. The shape the composition-store carries as `texts[].corrections`. */
export interface SemanticCorrection {
  /** The phrase as heard, exactly as it appears in the transcription. */
  term: string
  /** The phrase the speaker is understood to have intended. */
  suggestion: string
  /** Language of the transcription this was found in. */
  lang: string
  /** Short note of why — so a reader can judge the advisory rather than obey it. */
  note?: string
  /** Character offset of the match in the transcription, for addressability. */
  at?: number
  /** How strongly this is believed. Below 0.7 means "look at it yourself." */
  confidence: number
}

/** An entry in the per-language correction table. */
export interface CorrectionEntry {
  /** Phrases as heard. Matched whole-word, case-insensitively. */
  heard: readonly string[]
  /** The intended phrase. */
  intended: string
  /** Languages this applies to; `"*"` means any. */
  langs: readonly string[]
  note: string
  confidence: number
  /** Where this entry's evidence came from — provenance, not decoration. */
  source: "corpus" | "spec"
}

/**
 * The table. Additive and openly incomplete: absence of a flag means "nothing
 * noticed," never "clean."
 */
export const SEMANTIC_CORRECTIONS: readonly CorrectionEntry[] = [
  {
    heard: ["TallyScale", "Tally Scale", "TaylorSkills", "Taylor Skills", "TaylorSkill", "Tailscal"],
    intended: "Tailscale",
    langs: ["*"],
    note: "The mesh network William and Jerry share devices over; heard three different ways across the corpus.",
    confidence: 0.95,
    source: "corpus",
  },
  {
    heard: ["Niro", "Nero"],
    intended: "Nyro",
    langs: ["*"],
    note: "The recording workspace — the corpus folder is literally 'compositions-nyro'.",
    confidence: 0.9,
    source: "corpus",
  },
  {
    heard: ["Thermux", "Ther Mux"],
    intended: "Termux",
    langs: ["*"],
    note: "The Android terminal the recorder runs in.",
    confidence: 0.95,
    source: "corpus",
  },
  {
    heard: ["Kauaia", "Kawaia", "Koaia"],
    intended: "coaia",
    langs: ["*"],
    note: "The structural-tension services; French pronunciation lands far from the spelling.",
    confidence: 0.9,
    source: "corpus",
  },
  {
    heard: ["Orion"],
    intended: "Aureon",
    langs: ["*"],
    note: "A named workspace/agent. Lower confidence — 'Orion' could legitimately be meant; read the passage before honoring this.",
    confidence: 0.55,
    source: "corpus",
  },
  {
    heard: ["medicine roll", "medicine role"],
    intended: "medicine wheel",
    langs: ["*"],
    note: "The canonical example named in transcription.spec.md.",
    confidence: 0.9,
    source: "spec",
  },
]

export interface AdviseOptions {
  /** Language of the text; entries scoped to other languages are skipped. */
  lang?: string
  /** Override the table entirely — for callers carrying their own vocabulary. */
  table?: readonly CorrectionEntry[]
  /** Flag only entries at or above this confidence. Default 0 (flag everything). */
  minConfidence?: number
}

/**
 * Read a transcription and note what looks misheard.
 *
 * Returns one `SemanticCorrection` per distinct heard-phrase found — not one per
 * occurrence — carrying the offset of the first match so a reader can go look.
 * The input string is returned to no one and modified in no way.
 */
export function adviseCorrections(
  content: string,
  options: AdviseOptions = {},
): SemanticCorrection[] {
  if (typeof content !== "string" || content.length === 0) return []

  const lang = (options.lang ?? "*").toLowerCase()
  const table = options.table ?? SEMANTIC_CORRECTIONS
  const minConfidence = options.minConfidence ?? 0
  const found: SemanticCorrection[] = []

  for (const entry of table) {
    if (entry.confidence < minConfidence) continue
    if (!entry.langs.includes("*") && lang !== "*" && !entry.langs.includes(lang)) continue

    for (const heard of entry.heard) {
      const match = matchWhole(content, heard)
      if (match === undefined) continue
      found.push({
        term: content.slice(match, match + heard.length),
        suggestion: entry.intended,
        lang: options.lang ?? "*",
        note: entry.note,
        at: match,
        confidence: entry.confidence,
      })
    }
  }

  return found.sort((a, b) => (a.at ?? 0) - (b.at ?? 0))
}

/**
 * Whole-word, case-insensitive search returning the first offset.
 *
 * Built with explicit boundary checks rather than `\b` because the heard phrases
 * contain spaces and the corpus is accented French — `\b` around non-ASCII is a
 * reliable source of wrong answers.
 */
function matchWhole(haystack: string, needle: string): number | undefined {
  const lowerHay = haystack.toLowerCase()
  const lowerNeedle = needle.toLowerCase()
  let from = 0

  for (;;) {
    const at = lowerHay.indexOf(lowerNeedle, from)
    if (at === -1) return undefined

    const before = at === 0 ? "" : lowerHay[at - 1]!
    const afterIndex = at + lowerNeedle.length
    const after = afterIndex >= lowerHay.length ? "" : lowerHay[afterIndex]!

    if (!isWordChar(before) && !isWordChar(after)) return at
    from = at + 1
  }
}

function isWordChar(char: string): boolean {
  if (char === "") return false
  return /[\p{L}\p{N}_]/u.test(char)
}
