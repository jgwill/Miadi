/**
 * The Author's Desk model, reverse-engineered from three builds (Pto2 in AI
 * Studio, the Codex v7 Sites build, the Episode 120 v0 interface analysis) and
 * held to what reviews d7dcde0c and 61d8dab8 say the desk is. The rispec is
 * `rispecs/authors-desk.rispec.md`. Ref: jgwill/Miadi#780.
 */

/** The six writing surfaces, in the order every build and review lists them. */
export const SURFACES = [
  { kind: "my-take", label: "My Take" },
  { kind: "question", label: "A Question" },
  { kind: "spark", label: "A Spark" },
  { kind: "character", label: "A Character" },
  { kind: "scene", label: "A Scene" },
  { kind: "story-hook", label: "A Story Hook" },
] as const

export type SurfaceKind = (typeof SURFACES)[number]["kind"]

/**
 * A card written before its surface was chosen (Episode 560, B1: "write first,
 * file later"). It stays unsorted until the author moves it, or accepts a move
 * an agent proposed. No card is moved back to unsorted.
 */
export const UNSORTED = "unsorted" as const
export type CardSurface = SurfaceKind | typeof UNSORTED

/** The surfaces an agent may propose on: discoveries come to the desk as questions or sparks (review 61d8dab8, prompt v7 §3). */
export const SUGGESTION_SURFACES = ["question", "spark"] as const satisfies readonly SurfaceKind[]
export type SuggestionSurface = (typeof SUGGESTION_SURFACES)[number]

/** A card's state, shared by all three builds. Only `selected` cards may be staged. */
export const CARD_STATES = ["scratch", "draft", "selected"] as const
export type CardState = (typeof CARD_STATES)[number]

/** How far a cited claim has been checked (prompt v7 §1). Provenance shows origin, not truth. */
export const CLAIM_STATUSES = ["verified", "agent-reported", "interpreted", "proposed", "unresolved"] as const
export type ClaimStatus = (typeof CLAIM_STATUSES)[number]

/**
 * How the cited words relate to what was said, after the compaction checkpoint
 * `miadi-chronicle:557/compaction/checkpoint-261015-01` (provisional there;
 * Episode 558 owns the schema).
 */
export const STORY_LEVELS = ["verbatim", "retold", "experience"] as const
export type StoryLevel = (typeof STORY_LEVELS)[number]

/**
 * Backstage material, cited by address and never copied. The address is one
 * the chronicle's open door resolves: `miadi-chronicle:`, `miadi-review:<uuid>`,
 * `miadi-tracing:` and the other forms `@miadi/inquiry-weave/references`
 * parses. A citation has no field for the cited text.
 */
export interface Citation {
  address: string
  claimStatus?: ClaimStatus
  storyLevel?: StoryLevel
  /** The author's own words on why this source matters. Never the source's text. */
  note?: string
}

/** One saved version of the author's words. Revisions are appended, never edited or removed. */
export interface Revision {
  /** 1, 2, 3, … in the order saved. */
  n: number
  text: string
  title?: string
  at: string
}

/** One move of a card to another surface. Moves are appended; the last one names where the card is. */
export interface CardMove {
  from: CardSurface
  to: SurfaceKind
  at: string
}

/** One revision of a card the author said in a ceremony, as a diary entry in their own name. */
export interface CardSaid {
  /** `miadi-ceremony:<ceremony id>` */
  ceremony: string
  /** The diary entry's id on the wheel. */
  entry: string
  revision: number
  at: string
}

export interface Card {
  id: string
  surface: CardSurface
  state: CardState
  /** The author's text, oldest first. The current text is the last revision. */
  revisions: Revision[]
  cites?: Citation[]
  tags?: string[]
  /** Suggestions the author accepted onto this card, by id. Their text stays in the suggestion. */
  promptedBy?: string[]
  /** Where the card was moved, oldest first. Its revisions are not touched by a move. */
  moves?: CardMove[]
  /** Where the author said this card in a ceremony, oldest first (Episode 560, B6). */
  said?: CardSaid[]
  createdAt: string
}

/** `withdrawn` takes back an acceptance; it follows an `accepted` decision and keeps it in the record. */
export const DECISION_KINDS = ["accepted", "declined", "unresolved", "withdrawn"] as const
export type DecisionKind = (typeof DECISION_KINDS)[number]

/** The author's decision on a suggestion. A suggestion with no decision is pending. */
export interface Decision {
  kind: DecisionKind
  /** Always the desk's author. */
  by: string
  at: string
  /** For `accepted`: the card the suggestion now prompts. */
  cardId?: string
  /**
   * For `accepted` (and the `withdrawn` that takes it back): the Creative-domain
   * prompt the acceptance makes a version of. The version's address is in
   * `prompt` once it exists; an acceptance naming only `promptName` waits for it.
   */
  promptName?: string
  /** `miadi-tracing:creative/prompt/<name>@<version>`, the version this acceptance made. */
  prompt?: string
  note?: string
}

/** An agent's proposal, kept as its own record beside the cards. */
export interface Suggestion {
  id: string
  surface: SuggestionSurface
  /** The agent's words. They never become a revision. */
  text: string
  /** The agent (or person) who proposed it. */
  by: string
  at: string
  /** Where the idea came from. At least one. */
  sources: Citation[]
  rationale?: string
  uncertainty?: string
  /**
   * A proposal to move one of the author's cards to another surface. Accepting
   * it moves the card; its text is the question asked to the author.
   */
  move?: { cardId: string; to: SurfaceKind }
  /** Decisions, oldest first; the last one stands. Appended, never edited. */
  decisions?: Decision[]
}

export type ActNumber = 1 | 2 | 3

/** The three acts, as every build names them. */
export const ACTS = [
  { act: 1, label: "Setup" },
  { act: 2, label: "Development" },
  { act: 3, label: "Climax and Resolution" },
] as const

/** One card revision the author approved for the stage. The text is read from the pinned revision, not copied. */
export interface StagedScene {
  cardId: string
  revision: number
  approvedAt: string
}

export interface Act {
  act: ActNumber
  scenes: StagedScene[]
}

/** A Backstage address the author chose to show behind the story. */
export interface DoorwayItem {
  address: string
  approvedAt: string
  /** The author's own words for the reader. */
  note?: string
}

export interface Onstage {
  title?: string
  /** Exactly three, acts 1, 2, 3 in order. */
  acts: Act[]
  /** Optional. When present, only the addresses the author approved. */
  doorway?: DoorwayItem[]
}

/**
 * The frame of the work, in the author's words: the genre, the world, the
 * transformation (Episode 560, B3). Revised like a card, never edited in place.
 * Its address is the desk file's `#frame`, which a suggestion cites.
 */
export interface Frame {
  revisions: Revision[]
}

/** A desk: one author's cards, the suggestions made to them, and what they staged. */
export interface AuthorsDesk {
  format: "miadi-authors-desk"
  version: 1
  /** The person whose words these are, and the only one who decides. */
  author: string
  /** The episode holding this desk's work, as a `miadi-chronicle:` address. */
  episode?: string
  frame?: Frame
  /**
   * The agents' turn after the author saves (Episode 560, B4): on only when the
   * author switched it on. Absent is off.
   */
  turn?: { on: boolean; at: string }
  cards: Card[]
  suggestions: Suggestion[]
  onstage?: Onstage
}
