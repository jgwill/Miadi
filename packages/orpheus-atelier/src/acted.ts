/**
 * The acted voice — the two rules a tagged script and a cloned voice are held to.
 *
 * An acted clip is speech with directions in it: `[sigh] Hello.` is a sigh and
 * then a word, not three words. The engine that renders it
 * (`Gerico1007/assembly-emotion-render`, over Resemble AI's Chatterbox) states
 * two rules, and this module carries both as data, so a caller in Node can
 * refuse before a model is loaded and so the reader in `@miadi/orpheus-measure`
 * can hold a finished clip to the same words.
 *
 *   I1  A TAG IS CONSUMED OR REFUSED. It is never spoken and never dropped.
 *   I2  NO CLONED VOICE WITHOUT THE CONSENT OF THE PERSON WHOSE VOICE IT IS.
 *
 * ## The engine stays the authority
 *
 * `parseActedScript` follows the engine's `emotion_render/script.py` rule for
 * rule: the same bracket grammar, the same normalisation, the same three
 * refusals. It is a second reader of one grammar, which is the arrangement
 * `./consent` exists to warn about, so the division is stated here: the engine
 * decides what is rendered, and this module decides only whether a script is
 * worth sending. A script this module accepts can still be refused by the
 * engine. A script this module refuses is never sent.
 *
 * ## No default tag set
 *
 * Which tags an engine acts out is a fact about one model at one version.
 * `refuseUnactedTags` takes the allowed set as a required argument for the
 * same reason `RegisterPlan` takes its bands: a default would turn a dated
 * observation into a rule. `CHATTERBOX_TURBO_TAGS` is exported as that dated
 * observation, named for what it is.
 */

/** Thrown when a script cannot be sent: empty, an empty tag, or a stray bracket. */
export class ScriptRefused extends Error {
  constructor(message: string) {
    super(message)
    this.name = "ScriptRefused"
  }
}

/** Thrown when a script carries a tag the engine does not act out. */
export class TagRefused extends Error {
  /** The tags the engine would have spoken or ignored, sorted. */
  readonly unknown: readonly string[]
  constructor(message: string, unknown: readonly string[]) {
    super(message)
    this.name = "TagRefused"
    this.unknown = unknown
  }
}

/** Thrown when a voice has no consent on record, or the consent names someone else. */
export class ConsentRefused extends Error {
  constructor(message: string) {
    super(message)
    this.name = "ConsentRefused"
  }
}

/** A script read into what the engine receives and what a transcript shows. */
export interface ActedScript {
  /** The script as it was written. */
  readonly raw: string
  /** Tags normalised and kept in place. This is what the engine is handed. */
  readonly engineText: string
  /** Tags removed. This is what a transcript, a caption or a card shows. */
  readonly cleanText: string
  /** The tags, normalised, in order of appearance. A tag used twice appears twice. */
  readonly tags: readonly string[]
}

const TAG = /\[([^\[\]]*)\]/g

function normalizeTag(tag: string): string {
  return tag.toLowerCase().split(/\s+/).filter(Boolean).join(" ")
}

/**
 * Read a tagged script, or refuse it.
 *
 * Three refusals, each one a way a direction would otherwise reach a listener
 * as a word: an empty script, an empty tag `[]`, and a bracket that is not
 * part of a whole tag. The third is the one that matters. `Hello [sigh` has no
 * tag in it, so an engine reads the bracket and the word aloud.
 */
export function parseActedScript(raw: string): ActedScript {
  if (typeof raw !== "string" || raw.trim() === "") {
    throw new ScriptRefused("the script is empty")
  }

  const tags: string[] = []
  const engineText = raw.replace(TAG, (_whole, inner: string) => {
    const tag = normalizeTag(inner)
    if (!tag) throw new ScriptRefused("empty tag [] in the script")
    tags.push(tag)
    return `[${tag}]`
  })

  const leftover = raw.replace(TAG, " ")
  if (leftover.includes("[") || leftover.includes("]")) {
    throw new ScriptRefused(
      "a bracket in the script is not part of a whole tag. The engine would " +
        "read it aloud (I1)",
    )
  }

  return {
    raw,
    engineText,
    cleanText: leftover.split(/\s+/).filter(Boolean).join(" "),
    tags,
  }
}

/**
 * The tags Chatterbox Turbo acted out, as the engine listed them on 2026-11-23
 * (`TURBO_TAGS` in `assembly-emotion-render` 0.1.0, chatterbox-tts 0.1.7).
 *
 * A dated copy, not a rule. The engine's own note says the model's tokenizer
 * files, where the full list lives, had not been read. Pass the set your engine
 * reports when you have it.
 */
export const CHATTERBOX_TURBO_TAGS: readonly string[] = [
  "laugh", "chuckle", "sigh", "gasp", "cough",
  "clear throat", "sniff", "groan", "shush",
]

/**
 * Refuse a script whose tags the engine does not act out.
 *
 * `allowed` is required and may be empty: an engine that takes no tags
 * (Chatterbox multilingual) refuses every tagged script, and an empty set says
 * so. Throws `TagRefused` naming each unknown tag once.
 */
export function refuseUnactedTags(
  script: Pick<ActedScript, "tags">,
  allowed: Iterable<string>,
  engine = "the engine",
): void {
  const accepted = new Set([...allowed].map(normalizeTag))
  const unknown = [...new Set(script.tags.filter((tag) => !accepted.has(tag)))].sort()
  if (unknown.length === 0) return
  const list = accepted.size > 0
    ? [...accepted].sort().map((tag) => `[${tag}]`).join(" ")
    : "none, this engine takes no tags"
  throw new TagRefused(
    `${engine} does not act out ${unknown.map((tag) => `[${tag}]`).join(" ")}. ` +
      `Tags it acts out: ${list}. A tag is consumed or refused, never spoken (I1)`,
    unknown,
  )
}

/** Who agreed, when, and for what. All three are required. */
export interface VoiceConsent {
  readonly person: string
  readonly given: string
  readonly scope: string
}

/** The fields of a voice entry, or of a render's record, that I2 reads. */
export interface VoicedBy {
  /** Whose voice it is. */
  readonly person?: unknown
  /** Their consent. `null` and a missing field are both a refusal. */
  readonly consent?: unknown
}

const CONSENT_FIELDS = ["person", "given", "scope"] as const

/**
 * The consent a voice is used under, or a refusal.
 *
 * Refused when the entry names nobody, when the consent is absent or lacks one
 * of `person`, `given`, `scope`, and when the consent is given by someone other
 * than the person whose voice it is. The last is the case I2 exists for: a
 * recording passed on by someone else is not that person's consent.
 */
export function voiceConsent(entry: VoicedBy): VoiceConsent {
  const person = entry.person
  if (typeof person !== "string" || !person) {
    throw new ConsentRefused("the entry does not name whose voice it is")
  }
  const consent = entry.consent
  const complete =
    consent !== null &&
    typeof consent === "object" &&
    CONSENT_FIELDS.every((key) => {
      const value = (consent as Record<string, unknown>)[key]
      return typeof value === "string" && value !== ""
    })
  if (!complete) {
    throw new ConsentRefused(
      `no consent recorded for ${person}'s voice. A consent carries ` +
        `${CONSENT_FIELDS.join(", ")}, and only ${person} can give it (I2)`,
    )
  }
  const given = consent as VoiceConsent
  if (given.person !== person) {
    throw new ConsentRefused(
      `the consent is given by ${given.person}, but the voice is ${person}'s (I2)`,
    )
  }
  return { person: given.person, given: given.given, scope: given.scope }
}
