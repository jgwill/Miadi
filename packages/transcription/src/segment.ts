/**
 * Segmenting the blob.
 *
 * This is the piece the whole decomposer rests on. A transcription arrives as
 * one unbroken line — 20,000 characters of speech with no paragraphs, no
 * timestamps, and no speaker turns — and a decomposer cannot route what it
 * cannot address. Segmentation turns that blob into **addressable units**.
 *
 * The boundaries come from how people actually talk: a speaker signals a turn in
 * their own thinking with discourse markers ("alors", "donc", "bref", "so",
 * "anyway", "next"). Those markers, plus sentence boundaries and a size ceiling,
 * are the seams. Nothing is invented and nothing is removed — concatenating
 * every segment's text reproduces the source exactly, which the tests assert.
 */

/** What the speaker is *doing* in a segment. This is what routes a decomposition. */
export type SegmentMove =
  /** Asking something of someone. */
  | "ask"
  /** Putting forward what could be done. */
  | "propose"
  /** Settling something. */
  | "decide"
  /** Recounting what happened. */
  | "recall"
  /** Turning something over. */
  | "reflect"
  /** Stating how something is. */
  | "describe"
  /** Opening or closing the exchange. */
  | "greet"

export interface TranscriptionSegment {
  /** Position in the sequence, 0-based. */
  index: number
  /** The segment's text, verbatim — including its leading/trailing whitespace. */
  text: string
  /** Offset into the source content where this segment begins. */
  charStart: number
  /** Offset one past this segment's last character. */
  charEnd: number
  sentenceCount: number
  wordCount: number
  move: SegmentMove
  moveConfidence: number
  /** The discourse markers that opened this segment — the seam's evidence. */
  markers: string[]
  /** A short human-readable handle, for printing a segment without its body. */
  gist: string
}

export interface SegmentOptions {
  /** Split at discourse markers, not only sentences. Default true. */
  useDiscourseMarkers?: boolean
  /** Soft ceiling in words; a segment is cut at the next sentence past it. Default 220. */
  maxWords?: number
  /** A segment shorter than this merges forward. Default 25. */
  minWords?: number
}

const DEFAULT_MAX_WORDS = 220
const DEFAULT_MIN_WORDS = 25
/** How sure a passage's move must be to act as a seam between segments. */
const MOVE_SEAM_CONFIDENCE = 0.5

/**
 * Phrases that open a new movement in speech. Ordered longest-first at match
 * time so "par contre" wins over "par".
 */
const DISCOURSE_MARKERS = [
  // French
  "alors", "donc", "puis", "ensuite", "bref", "finalement", "par contre",
  "d'abord", "en fait", "du coup", "mais là", "bon", "voilà", "à suivre",
  "premièrement", "deuxièmement", "maintenant", "après ça", "cela dit",
  "par ailleurs", "en résumé", "ceci dit", "au fond",
  // English
  "so", "now", "then", "next", "anyway", "however", "meanwhile", "finally",
  "first", "second", "third", "also", "besides", "in fact", "actually",
  "that said", "on the other hand", "to sum up", "step one", "step two",
  "step three", "step four", "moving on", "okay", "alright",
]

/** Asking. */
const ASK_MARKERS = [
  "j'aimerais", "peux-tu", "peux tu", "pourrais-tu", "est-ce que tu",
  "j'ai besoin que", "je te demande", "s'il te plaît", "partage",
  "can you", "could you", "would you", "i'd like you", "i would like you",
  "please", "i need you to", "send me", "share your", "let me know",
]

/** Putting forward. */
const PROPOSE_MARKERS = [
  "on pourrait", "je pourrais", "peut-être que", "ça serait", "ce serait",
  "il faudrait", "on devrait", "je propose", "une idée",
  "we could", "i could", "maybe", "perhaps", "it would be", "we should",
  "i suggest", "what if", "an idea",
]

/** Settling. */
const DECIDE_MARKERS = [
  "je vais", "on va", "il faut que", "je décide", "c'est décidé", "je choisis",
  "définitivement", "alors je", "i will", "i'm going to", "we're going to",
  "let's", "i've decided", "the decision", "definitely", "i'll",
]

/** Recounting. */
const RECALL_MARKERS = [
  "j'ai fait", "j'avais", "hier", "ce matin", "c'était", "j'étais",
  "je me souviens", "on avait", "précédemment",
  "i did", "i had", "yesterday", "this morning", "it was", "i was",
  "i remember", "we had", "previously", "earlier",
]

/** Turning over. */
const REFLECT_MARKERS = [
  "je pense", "je trouve", "je crois", "il me semble", "c'est intéressant",
  "je me demande", "je ressens", "ça me fait",
  "i think", "i find", "i believe", "it seems", "that's interesting",
  "i wonder", "i feel", "it strikes me",
]

/** Opening/closing. */
const GREET_MARKERS = [
  "bonne journée", "aho", "salut", "bonjour", "bonsoir", "merci", "à bientôt",
  "hello", "hi ", "good morning", "thanks", "thank you", "see you", "bye",
  "talk to you",
]

/**
 * Split a transcription into addressable segments.
 *
 * Total fidelity is a hard guarantee: `segments.map(s => s.text).join("")`
 * equals the input, and every `charStart`/`charEnd` indexes the original string.
 */
export function segmentTranscription(
  content: string | undefined | null,
  options: SegmentOptions = {},
): TranscriptionSegment[] {
  const text = typeof content === "string" ? content : ""
  if (text.trim().length === 0) return []

  const maxWords = options.maxWords ?? DEFAULT_MAX_WORDS
  const minWords = options.minWords ?? DEFAULT_MIN_WORDS
  const useMarkers = options.useDiscourseMarkers !== false

  const sentences = splitSentences(text)
  if (sentences.length === 0) return []

  const groups = groupSentences(text, sentences, { useMarkers, maxWords, minWords })

  return groups.map((group, index) => {
    const body = text.slice(group.start, group.end)
    const move = detectMove(body)
    return {
      index,
      text: body,
      charStart: group.start,
      charEnd: group.end,
      sentenceCount: group.sentenceCount,
      wordCount: countWords(body),
      move: move.move,
      moveConfidence: move.confidence,
      markers: group.markers,
      gist: makeGist(body),
    }
  })
}

interface SentenceSpan {
  start: number
  end: number
}

/**
 * Sentence boundaries for French and English speech-to-text output.
 *
 * Whisper output punctuates but does not paragraph, and it emits French
 * abbreviations and decimals that a naive split on `.` would shatter. The guard
 * list below is checked before accepting any boundary.
 */
function splitSentences(text: string): SentenceSpan[] {
  const spans: SentenceSpan[] = []
  let start = 0

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]!
    if (char !== "." && char !== "!" && char !== "?" && char !== "…") continue

    // Consume a run of terminators ("?!", "...").
    let end = index
    while (end + 1 < text.length && ".!?…".includes(text[end + 1]!)) end += 1

    if (!isRealBoundary(text, index, end)) {
      index = end
      continue
    }

    // Absorb the whitespace that follows so segments concatenate losslessly.
    let after = end + 1
    while (after < text.length && /\s/.test(text[after]!)) after += 1

    spans.push({ start, end: after })
    start = after
    index = after - 1
  }

  if (start < text.length) spans.push({ start, end: text.length })
  return spans
}

/** French/English abbreviations that end in a period without ending a sentence. */
const ABBREVIATIONS = [
  "m", "mm", "mme", "dr", "st", "ste", "etc", "ex", "cf", "vs", "no", "nos",
  "mr", "mrs", "ms", "prof", "inc", "ltd", "jr", "sr", "p", "pp", "fig", "al",
]

function isRealBoundary(text: string, dotIndex: number, runEnd: number): boolean {
  const char = text[dotIndex]!

  // "!" and "?" and "…" are unambiguous.
  if (char !== ".") return true

  // A decimal number: "44.1 kHz".
  const before = text[dotIndex - 1]
  const after = text[runEnd + 1]
  if (before !== undefined && after !== undefined && /\d/.test(before) && /\d/.test(after)) {
    return false
  }

  // An abbreviation.
  const wordStart = findWordStart(text, dotIndex)
  const word = text.slice(wordStart, dotIndex).toLowerCase()
  if (ABBREVIATIONS.includes(word)) return false

  // A single initial: "G. Isabelle".
  if (word.length === 1 && /\p{L}/u.test(word)) return false

  // Nothing but whitespace to the end — still a boundary.
  const rest = text.slice(runEnd + 1)
  if (rest.trim().length === 0) return true

  // Require whitespace after the terminator; "example.com" is not a boundary.
  return after === undefined || /\s/.test(after)
}

function findWordStart(text: string, index: number): number {
  let start = index
  while (start > 0 && /[\p{L}\p{N}]/u.test(text[start - 1]!)) start -= 1
  return start
}

interface SentenceGroup {
  start: number
  end: number
  sentenceCount: number
  markers: string[]
}

function groupSentences(
  text: string,
  sentences: SentenceSpan[],
  options: { useMarkers: boolean; maxWords: number; minWords: number },
): SentenceGroup[] {
  const groups: SentenceGroup[] = []

  let current: SentenceGroup = {
    start: sentences[0]!.start,
    end: sentences[0]!.end,
    sentenceCount: 1,
    markers: openingMarkers(text.slice(sentences[0]!.start, sentences[0]!.end)),
  }
  let currentWords = countWords(text.slice(current.start, current.end))

  let currentMove = confidentMove(text.slice(current.start, current.end))

  for (let index = 1; index < sentences.length; index += 1) {
    const span = sentences[index]!
    const body = text.slice(span.start, span.end)
    const words = countWords(body)
    const markers = options.useMarkers ? openingMarkers(body) : []

    // A discourse marker opens a new movement — but only once the current
    // segment carries enough substance to stand on its own. Without that floor
    // a monologue full of "alors" would shatter into fragments.
    const markerBreak = markers.length > 0 && currentWords >= options.minWords
    const sizeBreak = currentWords >= options.maxWords

    // A shift in what the speaker is *doing* is itself a seam. Without this, an
    // ask followed by a stretch of deciding is one span whose dominant move is
    // "decide" — and the ask, which is the most decomposable thing in the
    // transcription, stops being separately addressable. Only a confident move
    // on both sides counts, so ordinary description never fragments a segment.
    const sentenceMove = confidentMove(body)
    const moveBreak =
      sentenceMove !== undefined &&
      currentMove !== undefined &&
      sentenceMove !== currentMove &&
      currentWords >= options.minWords

    if (markerBreak || sizeBreak || moveBreak) {
      groups.push(current)
      current = { start: span.start, end: span.end, sentenceCount: 1, markers }
      currentWords = words
      currentMove = sentenceMove
      continue
    }

    current.end = span.end
    current.sentenceCount += 1
    currentWords += words
    currentMove ??= sentenceMove
  }

  groups.push(current)
  return mergeRunts(text, groups, options.minWords)
}

/**
 * A trailing fragment ("Aho!") is not its own movement. Merge anything under the
 * floor backwards, preserving contiguity so the fidelity guarantee holds.
 */
function mergeRunts(
  text: string,
  groups: SentenceGroup[],
  minWords: number,
): SentenceGroup[] {
  if (groups.length <= 1) return groups

  const merged: SentenceGroup[] = []
  for (const group of groups) {
    const words = countWords(text.slice(group.start, group.end))
    const previous = merged[merged.length - 1]
    if (words < minWords && previous !== undefined) {
      previous.end = group.end
      previous.sentenceCount += group.sentenceCount
      continue
    }
    merged.push({ ...group })
  }

  return merged
}

/**
 * The move a passage makes, but only when it is unambiguous.
 *
 * Returns `undefined` for plain description — which is most speech — so that
 * move-shift seams fire on a genuine change of doing rather than on noise.
 */
function confidentMove(body: string): SegmentMove | undefined {
  const detected = detectMove(body)
  if (detected.move === "describe") return undefined
  return detected.confidence >= MOVE_SEAM_CONFIDENCE ? detected.move : undefined
}

/** Discourse markers at the very start of a sentence — nowhere else. */
function openingMarkers(sentence: string): string[] {
  const lower = sentence.trimStart().toLowerCase()
  const found: string[] = []

  for (const marker of [...DISCOURSE_MARKERS].sort((a, b) => b.length - a.length)) {
    if (!lower.startsWith(marker)) continue
    const next = lower[marker.length]
    // Must be followed by a boundary, so "sofa" never matches "so".
    if (next === undefined || /[\s,.:;!?']/.test(next)) {
      found.push(marker)
      break
    }
  }

  return found
}

function detectMove(body: string): { move: SegmentMove; confidence: number } {
  const lower = body.toLowerCase()
  const scores: Array<{ move: SegmentMove; score: number }> = [
    { move: "ask", score: countMarkers(lower, ASK_MARKERS) * 3 },
    { move: "decide", score: countMarkers(lower, DECIDE_MARKERS) * 2 },
    { move: "propose", score: countMarkers(lower, PROPOSE_MARKERS) * 2 },
    { move: "recall", score: countMarkers(lower, RECALL_MARKERS) * 1.5 },
    { move: "reflect", score: countMarkers(lower, REFLECT_MARKERS) * 1.5 },
    { move: "greet", score: countMarkers(lower, GREET_MARKERS) * 2 },
  ]

  scores.sort((a, b) => b.score - a.score)
  const top = scores[0]!

  // A short segment that is mostly greeting is a greeting; a long one that
  // merely says "merci" in passing is not.
  if (top.move === "greet" && countWords(body) > 60) {
    const nonGreet = scores.find((row) => row.move !== "greet" && row.score > 0)
    if (nonGreet !== undefined) {
      return { move: nonGreet.move, confidence: Math.min(0.85, 0.4 + nonGreet.score / 8) }
    }
    return { move: "describe", confidence: 0.4 }
  }

  if (top.score === 0) return { move: "describe", confidence: 0.35 }
  return { move: top.move, confidence: Math.min(0.9, 0.4 + top.score / 8) }
}

function countMarkers(lowerText: string, markers: readonly string[]): number {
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
  return hits
}

function countWords(text: string): number {
  const trimmed = text.trim()
  return trimmed.length === 0 ? 0 : trimmed.split(/\s+/).length
}

/** First ~90 characters, cut at a word boundary — enough to recognize a segment. */
function makeGist(body: string): string {
  const flat = body.trim().replace(/\s+/g, " ")
  if (flat.length <= 90) return flat
  const cut = flat.slice(0, 90)
  const lastSpace = cut.lastIndexOf(" ")
  return `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trim()}…`
}
