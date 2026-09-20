// The belt as a narrative model.
//
// This package deliberately imports nothing. It is a peer of the NCP story
// model, not a feature of it: the moment this file knows what a `Storyform` is,
// the belt has been swallowed by the other engine and the distinction the whole
// design rests on is gone. Everything that needs to know about both lives in
// `@miadi/ncp-wampum-bridge`.

/** What a belt is for. A belt's category is a relational stance, not a genre. */
export type BeltCategory = 'treaty' | 'peace' | 'alliance' | 'memory' | 'unity'

/**
 * One bead. `W` is the white shell ground, `P` the purple quahog figure.
 * A field of all `W` is unwoven — legitimate, and the state a belt starts in.
 */
export type BeadKind = 'W' | 'P'

/**
 * The woven field. **A notation cannot be derived from a story**: no arrangement
 * of beats implies a pattern, so nothing in this package will invent one. It is
 * authored, or it is blank.
 */
export interface Notation {
  rows: number
  columns: number
  /** Row-major, exactly `rows * columns` long. */
  cells: BeadKind[]
  /** Who wove it. Absent means nobody has, which is not the same as nobody may. */
  authored_by?: string
  authored_at?: string
}

/**
 * A place on the weave that carries meaning, and the readings taken from it.
 *
 * `readings` maps a perspective id to what that position says about this anchor.
 * Several are true at once and none is promoted: there is deliberately no
 * `canonical` or `primary` field here, because adding one would collapse the
 * plurality this type exists to hold.
 */
export interface NarrativeAnchor {
  id: string
  row: number
  col: number
  title: string
  readings?: Record<string, string>
  /** Carried from elsewhere and never interpreted here. */
  annotations?: Record<string, string | number>
}

/**
 * A bond is valid while it keeps being re-affirmed. `renewed_bond` is not a
 * terminal state — it settles back to `active`, still true and due again.
 */
export type CommitmentStatus = 'active' | 'under_review' | 'renewed_bond'

export interface CommitmentLog {
  signatories: string[]
  witnesses?: string[]
  status: CommitmentStatus
  /** Why the status is what it is. */
  note?: string
  /** When the bond was last re-affirmed. */
  last_affirmed?: string
}

/**
 * The register a reading is spoken in. `sacred` exists so that a gate can refuse
 * it; nothing in this package may generate into it.
 */
export type PerspectiveRegister = 'relational' | 'analytic' | 'narrative' | 'sacred'

export interface RelationalPerspective {
  id: string
  display: string
  /** The voice this position reads in, in its own words. */
  stance: string
  register: PerspectiveRegister
  consent_required: boolean
}

/**
 * Who holds the belt's knowledge and what they permitted. Carried verbatim with
 * the belt, never derived and never defaulted: an absent record reads as absent,
 * never as permission.
 */
export interface Custodianship {
  held_by?: string
  authorization?: string
  /** When true, the belt must be refused rather than redacted. */
  cannot_be_extracted?: boolean
}

export interface Belt {
  id: string
  title: string
  /**
   * Optional on purpose. A category is a relational stance somebody takes, and
   * it cannot be read off a story. Absent means nobody has chosen one yet —
   * which is a truthful state, and better than a plausible value written into
   * the field by a tool that had no way to know.
   */
  category?: BeltCategory
  notation: Notation
  anchors: NarrativeAnchor[]
  commitment?: CommitmentLog
  custodianship?: Custodianship
}
