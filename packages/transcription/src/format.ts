/**
 * What form is this transcription?
 *
 * `composition-store.spec.md` specifies `texts[].format` as a future **optional**
 * field the author may offer at gather time. Until every composition carries
 * one — and in the corpus today, none do — the form has to be read from the
 * content itself. This module does both: a declared format is honored as
 * authoritative, and inference runs only when none was offered.
 *
 * The inference works on prose, not structure, because in the real corpus
 * `content` is a **single unbroken line** — the longest is 20,574 characters
 * with exactly one newline-free blob. There are no headings to count, no turn
 * markers to split on, and no timestamps. Signals therefore come from what the
 * speaker is *doing* with the language.
 */

import type { TranscriptionIntent } from "./intent.js"

export type TranscriptionFormat =
  /** One voice thinking out loud at length — the corpus default. */
  | "monologue"
  /** An ask directed at someone. */
  | "request"
  /** Forward-looking: steps, sequencing, what will be built. */
  | "plan"
  /** Reflective, lived, past-tense. */
  | "journal"
  /** More than one voice. */
  | "dialogue"
  /** Enumerated items. */
  | "list"
  /** Authored prose with markdown structure, not speech. */
  | "document"
  /** Too short to be any of the above. */
  | "note"
  /** No content at all. */
  | "empty"

export interface FormatAssessment {
  format: TranscriptionFormat
  confidence: number
  /** Which signals fired, in the order weighed — the reasoning, shown. */
  signals: string[]
  /** Detected language of the content: `fr`, `en`, or `mixed`. */
  language: string
  wordCount: number
  charCount: number
  /** Newline count — near-zero for recorder output, high for authored docs. */
  lineCount: number
  /** Present when the author declared `texts[].format`; then inference is skipped. */
  declared?: string
}

export interface ClassifyFormatOptions {
  /** The additive `texts[].format` field, when the composition carries one. */
  declaredFormat?: string
  /** The `texts[].lang` field, when present. */
  lang?: string
  /** A parsed label — its genre is a strong prior when the content is ambiguous. */
  intent?: TranscriptionIntent
}

/** Short enough that form cannot be honestly inferred from it. */
const NOTE_WORD_CEILING = 40
/** Beyond this a single-voice piece is a monologue rather than a remark. */
const MONOLOGUE_WORD_FLOOR = 200
/** Minimum weighted marker density before a form signal counts at all. */
const FORM_SCORE_FLOOR = 2.5
/** How far the leading signal must clear the runner-up to be called decisive. */
const FORM_MARGIN = 1.7

/**
 * French function words. Deliberately words that carry no meaning on their own —
 * they survive translation-quality variation and topic drift, which content
 * words do not.
 */
const FRENCH_MARKERS = [
  "je", "j'ai", "que", "qui", "pas", "pour", "dans", "avec", "mais", "donc",
  "alors", "être", "faire", "c'est", "il y a", "on va", "puis", "très", "aussi",
  "parce que", "comme", "quand", "cette", "sont", "leur", "nous",
]

const ENGLISH_MARKERS = [
  "the", "and", "that", "with", "have", "this", "from", "they", "would",
  "there", "their", "what", "about", "which", "when", "make", "because",
  "going to", "it's", "we're",
]

/**
 * Marker sets are **discriminative, not descriptive**.
 *
 * The first cut of this module scored plain speech filler — "je vais", "then",
 * "first", "i'm going to" — as evidence of a plan. Run against the real corpus
 * it called 67 of 86 transcriptions `plan`, because a person thinking out loud
 * says "je vais" constantly. A form signal is only worth counting if it is rare
 * in the forms it must be told apart from, so every marker below had to earn
 * its place by being unusual in ordinary monologue.
 */

/** Asking. Second-person address is the discriminator. */
const REQUEST_MARKERS = [
  "j'aimerais que tu", "j'aimerais ça que tu", "peux-tu", "peux tu",
  "pourrais-tu", "est-ce que tu peux", "est-ce que tu pourrais",
  "il faudrait que tu", "je te demande", "s'il te plaît", "j'ai besoin que tu",
  "peux-tu me", "tu pourrais",
  "can you", "could you", "would you", "i'd like you to", "i would like you to",
  "i need you to", "i'm asking you", "send me", "share your", "let me know",
  "please send", "please share",
]

/**
 * Forward motion. Only *enumerated* sequencing counts — bare future tense is
 * how everyone narrates, so "je vais" and "i'm going to" are deliberately absent.
 */
const PLAN_MARKERS = [
  "prochaine étape", "première étape", "deuxième étape", "étape un",
  "étape deux", "étape trois", "d'abord", "premièrement", "deuxièmement",
  "troisièmement", "le plan est", "notre plan", "feuille de route",
  "step one", "step two", "step three", "step four", "step five",
  "first step", "next step", "the plan is", "our plan", "roadmap",
  "phase one", "phase two", "in order to", "the sequence",
]

/** Looking back. Past-tense recollection, not past-tense narration. */
const JOURNAL_MARKERS = [
  "je me souviens", "je me rappelle", "hier", "ce matin", "cet après-midi",
  "hier soir", "la semaine dernière", "j'ai marché", "je repense",
  "i remember", "i recall", "yesterday", "this morning", "last night",
  "last week", "looking back", "i felt", "retrospective", "thinking back",
]

/** More than one voice. Salutations bracket an exchange, not a monologue. */
const DIALOGUE_MARKERS = [
  "bonne journée", "aho", "salut", "bonjour", "bonsoir", "à bientôt",
  "à suivre", "merci beaucoup", "bonne fin de",
  "thanks", "hello", "good morning", "talk to you", "see you", "goodbye",
  "thank you for", "nice to",
]

export function classifyFormat(
  content: string | undefined | null,
  options: ClassifyFormatOptions = {},
): FormatAssessment {
  const text = typeof content === "string" ? content : ""
  const trimmed = text.trim()
  const charCount = text.length
  const lineCount = text.length === 0 ? 0 : text.split("\n").length
  const words = trimmed.length === 0 ? [] : trimmed.split(/\s+/)
  const wordCount = words.length
  const language = detectLanguage(trimmed, options.lang)

  const assessment: FormatAssessment = {
    format: "empty",
    confidence: 0,
    signals: [],
    language,
    wordCount,
    charCount,
    lineCount,
  }

  // A declared format is the author speaking. It is not second-guessed.
  if (typeof options.declaredFormat === "string" && options.declaredFormat.trim().length > 0) {
    assessment.declared = options.declaredFormat.trim()
    assessment.format = normalizeDeclared(assessment.declared)
    assessment.confidence = 1
    assessment.signals.push(`author declared format '${assessment.declared}'`)
    return assessment
  }

  if (trimmed.length === 0) {
    assessment.signals.push("no content")
    return assessment
  }

  const lower = trimmed.toLowerCase()

  // Authored markdown is not speech — check before any prose signal.
  if (looksLikeDocument(trimmed)) {
    assessment.format = "document"
    assessment.confidence = 0.85
    assessment.signals.push("markdown headings or fenced blocks present")
    return assessment
  }

  if (looksLikeList(trimmed)) {
    assessment.format = "list"
    assessment.confidence = 0.8
    assessment.signals.push("majority of lines are bullets or numbered items")
    return assessment
  }

  if (wordCount < NOTE_WORD_CEILING) {
    assessment.format = "note"
    assessment.confidence = 0.7
    assessment.signals.push(`only ${wordCount} words — too short to infer a speech form`)
    return assessment
  }

  const scores: Record<string, number> = {
    request: density(lower, REQUEST_MARKERS) * 3,
    plan: density(lower, PLAN_MARKERS) * 2,
    journal: density(lower, JOURNAL_MARKERS) * 2,
    dialogue: density(lower, DIALOGUE_MARKERS) * 1.5,
  }

  for (const [name, score] of Object.entries(scores)) {
    if (score > 0) assessment.signals.push(`${name} markers: ${score.toFixed(2)}`)
  }

  // The label's genre is real evidence, weighed alongside content — never
  // overriding it, because ~30% of corpus labels are empty and many of the rest
  // name a transcript role rather than a speech act.
  const genre = options.intent?.genre
  if (genre !== undefined && genre !== "unknown" && genre !== "transcript") {
    const mapped = genreToFormat(genre)
    if (mapped !== undefined) {
      scores[mapped] = (scores[mapped] ?? 0) + 1.2
      assessment.signals.push(`label genre '${genre}' supports ${mapped}`)
    }
  }

  if (options.intent !== undefined && options.intent.participants.length >= 2) {
    scores.dialogue = (scores.dialogue ?? 0) + 0.8
    assessment.signals.push(
      `label names ${options.intent.participants.length} participants — supports dialogue`,
    )
  }

  const ranked = rank(scores)
  const best = ranked[0]
  const runnerUp = ranked[1]

  // Two conditions, both required. The floor keeps stray matches from deciding
  // a form; the margin keeps a form from winning on a hair over its neighbour,
  // which is the honest reading when several signals are equally weak.
  if (best !== undefined && best.score >= FORM_SCORE_FLOOR) {
    const second = runnerUp?.score ?? 0
    const decisive = second === 0 || best.score >= second * FORM_MARGIN
    if (decisive) {
      assessment.format = best.name as TranscriptionFormat
      assessment.confidence = Math.min(0.9, 0.45 + best.score / 10)
      assessment.signals.push(
        `strongest signal: ${best.name} (${best.score.toFixed(2)}` +
          `${second > 0 ? ` vs ${runnerUp!.name} ${second.toFixed(2)}` : ""})`,
      )
      return assessment
    }
    assessment.signals.push(
      `no decisive form: ${best.name} ${best.score.toFixed(2)} vs ${runnerUp!.name} ${second.toFixed(2)}`,
    )
  }

  // Nothing dominated. A long single-voice piece is what the corpus mostly is.
  if (wordCount >= MONOLOGUE_WORD_FLOOR) {
    assessment.format = "monologue"
    assessment.confidence = 0.6
    assessment.signals.push(`${wordCount} words of continuous single-voice prose`)
    return assessment
  }

  assessment.format = "note"
  assessment.confidence = 0.4
  assessment.signals.push("no dominant form signal and below monologue length")
  return assessment
}

/**
 * Map an author's free-text format string onto the known vocabulary. An
 * unrecognized string is *not* an error — it degrades to `monologue` while the
 * original stays visible in `declared`.
 */
function normalizeDeclared(declared: string): TranscriptionFormat {
  const known: TranscriptionFormat[] = [
    "monologue", "request", "plan", "journal", "dialogue", "list", "document", "note", "empty",
  ]
  const lower = declared.toLowerCase().trim()
  const exact = known.find((format) => format === lower)
  if (exact !== undefined) return exact

  if (/(ask|demande|question)/.test(lower)) return "request"
  if (/(plan|roadmap|étape|step)/.test(lower)) return "plan"
  if (/(journal|diary|perso)/.test(lower)) return "journal"
  if (/(dialog|discussion|meeting|convers)/.test(lower)) return "dialogue"
  if (/(doc|markdown|spec)/.test(lower)) return "document"
  if (/(list|index)/.test(lower)) return "list"
  return "monologue"
}

function genreToFormat(genre: TranscriptionIntent["genre"]): TranscriptionFormat | undefined {
  switch (genre) {
    case "request": return "request"
    case "plan": return "plan"
    case "handoff": return "request"
    case "dialogue": return "dialogue"
    case "journal": return "journal"
    case "index": return "list"
    case "protocol": return "document"
    case "status": return "note"
    case "feedback": return "request"
    case "intent": return "plan"
    default: return undefined
  }
}

/** Matches per 1000 words — length-independent, so a 20k blob is not favored. */
function density(lowerText: string, markers: readonly string[]): number {
  const wordCount = Math.max(1, lowerText.split(/\s+/).length)
  let hits = 0
  for (const marker of markers) {
    let from = 0
    for (;;) {
      const at = lowerText.indexOf(marker, from)
      if (at === -1) break
      hits += 1
      from = at + marker.length
    }
  }
  return (hits / wordCount) * 1000
}

function detectLanguage(text: string, declared?: string): string {
  const lower = text.toLowerCase()
  const french = density(lower, FRENCH_MARKERS)
  const english = density(lower, ENGLISH_MARKERS)

  // Both strongly present: the corpus really does contain French monologues with
  // English passages spliced in ("Bonne journée. Aho! That's interesting.").
  if (french > 8 && english > 8) return "mixed"
  if (french > english * 1.3) return "fr"
  if (english > french * 1.3) return "en"

  const declaredLang = declared?.trim().toLowerCase()
  return declaredLang && declaredLang.length > 0 ? declaredLang : "unknown"
}

function looksLikeDocument(text: string): boolean {
  const lines = text.split("\n")
  if (lines.length < 3) return false
  const headings = lines.filter((line) => /^\s{0,3}#{1,6}\s+\S/.test(line)).length
  const fences = lines.filter((line) => /^\s*```/.test(line)).length
  return headings >= 2 || fences >= 2
}

function looksLikeList(text: string): boolean {
  const lines = text.split("\n").filter((line) => line.trim().length > 0)
  if (lines.length < 3) return false
  const items = lines.filter((line) => /^\s*(?:[-*+•]|\d+[.)])\s+\S/.test(line)).length
  return items / lines.length >= 0.6
}

function rank(scores: Record<string, number>): Array<{ name: string; score: number }> {
  return Object.entries(scores)
    .map(([name, score]) => ({ name, score }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score)
}
