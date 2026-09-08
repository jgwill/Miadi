/**
 * The label grammar.
 *
 * `texts[].label` is free text the musician types by hand, and across the real
 * corpus it carries a consistent, unwritten grammar:
 *
 *     RequestToJerryFromWilliam
 *     InitByWilliamReadyForJerry
 *     Rel2ep099ep075ep103
 *     MultiHasDesiredProcesses2filmInEp103
 *     Cycle6to7deepdiverAndWilliamStructuralQuestion2Jerry-da800231fcf449bc…
 *     _rel2jerryCloudFlarePLAN4ep075-ep099-12-43-56Msg01
 *
 * That grammar lived only in William's head. This module surfaces it —
 * *parsing* the label into `{ genre, relatesTo, multi, … }` while leaving the
 * free-text label exactly as typed, which is what `composition-store.spec.md`
 * specifies for the future `texts[].intent` field.
 *
 * Every genre keyword and token pattern below was derived from the 86 labels
 * actually present in the corpus. Roughly 30% of those labels are empty, so the
 * contract is absolute: **absence means _infer_, never _invalid_.**
 */

/** The kind of speech-act the label declares. */
export type IntentGenre =
  /** A plain transcript-role label: "FR transcript", "English translation". */
  | "transcript"
  /** An ask directed at someone: "RequestToJerryFromWilliam". */
  | "request"
  /** Work passed to another pair of hands: "InitByWilliamReadyForJerry". */
  | "handoff"
  /** Forward-looking shaping: "FrenchBootstrap4Salix", "…PLAN4ep075". */
  | "plan"
  /** Two or more voices: "JerryWilliam2", "…JerryWiliamDisc". */
  | "dialogue"
  /** Where something stands: "ArtifactStatus", "Closure260628". */
  | "status"
  /** Named intent: "Intent", "WilliamContextIntentResp2class". */
  | "intent"
  /** Lived/personal: "william-perso", "ParcStMaurice…AndPlanningClarity". */
  | "journal"
  /** An enumeration of things: "EpisodeIndex", "NativeArtifactExports". */
  | "index"
  /** Response to work shown: "Feedback". */
  | "feedback"
  /** A way of working: "RelationalProductionProtocol". */
  | "protocol"
  /** No label, or nothing recognized — infer from content instead. */
  | "unknown"

/** The parsed mirror of a hand-typed label. The label itself is never altered. */
export interface TranscriptionIntent {
  genre: IntentGenre
  /** Episode/artifact references: `["ep099", "ep075"]`. */
  relatesTo: string[]
  /** The `Multi…` marker — this transcript carries several threads. */
  multi: boolean
  /** People named in the label, in the order found. */
  participants: string[]
  /** `…FromWilliam` */
  from?: string
  /** `…ToJerry`, `…2Jerry` */
  to?: string
  /** `InitByWilliam…` */
  by?: string
  /** `…ReadyForJerry` */
  readyFor?: string
  /** `Cycle4`, `Cycle6to7` */
  cycles: string[]
  /** Trailing sequence: `Part01`, `Msg01`, `…2`. */
  sequence?: number
  /** `Closure260628` → `260628` (YYMMDD as typed). */
  stampedDate?: string
  /** `…-12-43-56` → `12:43:56`. */
  stampedTime?: string
  /** The label split into its words — the evidence for everything above. */
  tokens: string[]
  /** False when the label was empty or absent. */
  labelPresent: boolean
  /** How much of this is grounded vs. defaulted. */
  confidence: number
}

/**
 * People named across the corpus labels and content. Matching is
 * case-insensitive; `Wiliam` is in the list because that misspelling is really
 * in the data (`Cycle2transitCycle3JerryWiliamDisc`) and dropping it would lose
 * a real participant.
 */
const KNOWN_PEOPLE: Record<string, string> = {
  william: "William",
  wiliam: "William",
  guillaume: "William",
  jerry: "Jerry",
  mia: "Mia",
  miette: "Miette",
  nyro: "Nyro",
  aureon: "Aureon",
  hermes: "Hermes",
  claude: "Claude",
  salix: "Salix",
  yaupon: "Yaupon",
  alex: "Alex",
  jordan: "Jordan",
  jeremy: "Jeremy",
  samira: "Samira",
  liam: "Liam",
  renaud: "Renaud",
  ellia: "Ellia",
}

/**
 * Genre keywords, checked in order — the first hit wins, so the more specific
 * acts sit above the generic ones.
 */
const GENRE_KEYWORDS: ReadonlyArray<{ genre: IntentGenre; words: readonly string[] }> = [
  { genre: "request", words: ["request", "ask", "demande", "question"] },
  { genre: "handoff", words: ["init", "readyfor", "ready", "handoff", "bootstrap"] },
  { genre: "plan", words: ["plan", "planning", "roadmap", "brief", "proposal", "desired", "processes"] },
  { genre: "dialogue", words: ["disc", "discussion", "meeting", "conversation", "message", "msg", "call", "gathering"] },
  { genre: "status", words: ["status", "closure", "closer", "state", "intake", "received", "done"] },
  { genre: "feedback", words: ["feedback", "review", "resp", "response", "reply"] },
  { genre: "protocol", words: ["protocol", "instructions", "contract", "policy", "acknowledgement"] },
  { genre: "index", words: ["index", "exports", "list", "packet", "catalog", "inventory", "material"] },
  { genre: "intent", words: ["intent", "purpose", "context"] },
  { genre: "journal", words: ["perso", "journal", "mode", "letting", "disposal", "recovery", "community"] },
  { genre: "transcript", words: ["transcript", "transcription", "translation", "transcribed", "english", "french", "fr", "en"] },
]

/** `Rel2ep099ep075ep103` → `["ep099","ep075","ep103"]`; also bare `Ep109`, `4ep103`. */
const EPISODE_REF = /ep\s?(\d{2,4})/gi
/** `Cycle4`, `Cycle6to7`, `Cycle2transitCycle3`. */
const CYCLE_REF = /cycle\s?(\d+)(?:\s?to\s?(\d+))?/gi
/** A 32-hex or dashed uuid tail the recorder sometimes appends. */
const UUID_TAIL = /[-_]?[0-9a-f]{8}-?(?:[0-9a-f]{4}-?){3}[0-9a-f]{12}|[-_][0-9a-f]{32}\b/gi
/** `-12-43-56` → a wall-clock stamp. */
const TIME_STAMP = /(?:^|[-_])(\d{2})-(\d{2})-(\d{2})(?=$|[-_a-z])/i
/** A bare `260628`-style YYMMDD stamp. */
const DATE_STAMP = /(?:^|[^\d])(2[5-9]\d{4}|\d{6})(?=$|[^\d])/

/**
 * Parse a hand-typed label into its intent.
 *
 * Never throws and never returns undefined: an absent label yields
 * `genre: "unknown"` with `labelPresent: false`, which is the signal for a
 * caller to infer from content instead.
 */
export function parseIntentLabel(label: string | undefined | null): TranscriptionIntent {
  const raw = typeof label === "string" ? label.trim() : ""

  const base: TranscriptionIntent = {
    genre: "unknown",
    relatesTo: [],
    multi: false,
    participants: [],
    cycles: [],
    tokens: [],
    labelPresent: raw.length > 0,
    confidence: 0,
  }

  if (raw.length === 0) return base

  // Strip the uuid tail before tokenizing — it is provenance, not grammar.
  const withoutUuid = raw.replace(UUID_TAIL, " ")

  const timeMatch = TIME_STAMP.exec(withoutUuid)
  if (timeMatch) base.stampedTime = `${timeMatch[1]}:${timeMatch[2]}:${timeMatch[3]}`

  const dateMatch = DATE_STAMP.exec(withoutUuid.replace(TIME_STAMP, " "))
  if (dateMatch) base.stampedDate = dateMatch[1]

  base.relatesTo = collectEpisodes(withoutUuid)
  base.cycles = collectCycles(withoutUuid)
  base.tokens = tokenize(withoutUuid)

  const lowerTokens = base.tokens.map((token) => token.toLowerCase())
  base.multi = lowerTokens.includes("multi")
  base.participants = collectParticipants(lowerTokens)

  assignRoles(base, lowerTokens)
  base.sequence = trailingSequence(base.tokens)
  base.genre = chooseGenre(lowerTokens, base)
  base.confidence = scoreConfidence(base, lowerTokens)

  return base
}

/**
 * Split `RequestToJerryFromWilliam`, `william-perso`, `FR transcript`, and
 * `_rel2jerryCloudFlarePLAN4ep075` into words.
 *
 * Handles camelCase, the ALLCAPS→Word boundary (`PLAN4ep075`), separators, and
 * the digit-as-preposition convention where `2` means "to" and `4` means "for".
 */
function tokenize(label: string): string[] {
  const spaced = label
    // Split ALLCAPS runs from a following Capitalized word: "PLANFor" → "PLAN For".
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    // Split camelCase: "RequestTo" → "Request To".
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    // Digits abutting letters are their own token: "4ep103" → "4 ep103".
    .replace(/([A-Za-z])(\d)/g, "$1 $2")
    .replace(/(\d)([A-Za-z])/g, "$1 $2")
    .replace(/[-_./]+/g, " ")

  return spaced
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 0)
}

function collectEpisodes(label: string): string[] {
  const found: string[] = []
  EPISODE_REF.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = EPISODE_REF.exec(label)) !== null) {
    const ref = `ep${match[1]!.padStart(3, "0")}`
    if (!found.includes(ref)) found.push(ref)
  }
  return found
}

function collectCycles(label: string): string[] {
  const found: string[] = []
  CYCLE_REF.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = CYCLE_REF.exec(label)) !== null) {
    const ref = match[2] ? `${match[1]}-${match[2]}` : match[1]!
    if (!found.includes(ref)) found.push(ref)
  }
  return found
}

function collectParticipants(lowerTokens: string[]): string[] {
  const found: string[] = []
  for (const token of lowerTokens) {
    const person = KNOWN_PEOPLE[token]
    if (person !== undefined && !found.includes(person)) found.push(person)
  }
  return found
}

/**
 * Read the directional grammar: `To<P>`, `From<P>`, `By<P>`, `ReadyFor<P>`, and
 * the digit form `2<P>` ("Question2Jerry").
 */
function assignRoles(intent: TranscriptionIntent, lowerTokens: string[]): void {
  for (let index = 0; index < lowerTokens.length; index += 1) {
    const token = lowerTokens[index]!
    const nextPerson = personAt(lowerTokens, index + 1)
    if (nextPerson === undefined) continue

    if (token === "to" || token === "2") {
      intent.to ??= nextPerson
    } else if (token === "from") {
      intent.from ??= nextPerson
    } else if (token === "by") {
      intent.by ??= nextPerson
    } else if (token === "for" || token === "4") {
      // "ReadyForJerry" — only a handoff when "ready" preceded it.
      if (lowerTokens[index - 1] === "ready") intent.readyFor ??= nextPerson
      else intent.to ??= nextPerson
    }
  }
}

function personAt(lowerTokens: string[], index: number): string | undefined {
  const token = lowerTokens[index]
  return token === undefined ? undefined : KNOWN_PEOPLE[token]
}

/** `…Part01`, `…Msg01`, `JerryWilliam2` → the trailing ordinal. */
function trailingSequence(tokens: string[]): number | undefined {
  for (let index = tokens.length - 1; index >= 0; index -= 1) {
    const token = tokens[index]!
    if (!/^\d+$/.test(token)) continue
    // A 6-digit run is a datestamp, not a sequence number.
    if (token.length >= 5) return undefined
    const previous = tokens[index - 1]?.toLowerCase()
    if (previous === "ep" || previous === "cycle") continue
    return Number.parseInt(token, 10)
  }
  return undefined
}

function chooseGenre(lowerTokens: string[], intent: TranscriptionIntent): IntentGenre {
  // A label that is *only* a transcript role ("FR transcript", "English
  // translation") is a role marker, not a speech-act — check it last so a
  // richer label like "FrenchBootstrap4Salix" reads as the plan it is.
  for (const { genre, words } of GENRE_KEYWORDS) {
    if (genre === "transcript") continue
    if (lowerTokens.some((token) => words.includes(token))) return genre
  }

  const transcriptWords = GENRE_KEYWORDS.find((row) => row.genre === "transcript")!.words
  if (lowerTokens.some((token) => transcriptWords.includes(token))) return "transcript"

  // Two people named and nothing else said: the corpus means a dialogue
  // ("JerryWilliam2", "JerryMessageAudio2PlusWilliam01").
  if (intent.participants.length >= 2) return "dialogue"

  return "unknown"
}

/**
 * Confidence is evidence-counting, not a guess: how many independent signals
 * the label actually carried.
 */
function scoreConfidence(intent: TranscriptionIntent, lowerTokens: string[]): number {
  if (!intent.labelPresent) return 0

  let score = 0.2
  if (intent.genre !== "unknown") score += 0.3
  if (intent.relatesTo.length > 0) score += 0.15
  if (intent.participants.length > 0) score += 0.15
  if (intent.to || intent.from || intent.by || intent.readyFor) score += 0.1
  if (intent.cycles.length > 0) score += 0.05
  if (lowerTokens.length >= 3) score += 0.05

  return Math.min(1, Number(score.toFixed(2)))
}
