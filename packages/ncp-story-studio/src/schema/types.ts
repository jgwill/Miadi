// Canonical Narrative Context Protocol shapes, plus the extension fields this
// workspace declares. Enum members come from `generated.ts`, which is produced
// from the canonical schema — never hand-written here.
import type {
  AudienceExperientialPov,
  AuthorStructuralPov,
  DynamicKind,
  DynamicVector,
  MomentFabricType,
  StorybeatAppreciation,
  StorybeatNarrativeFunction,
  StorypointAppreciation,
  StorypointNarrativeFunction,
  ToneAbstraction,
  ToneSpatial,
  ToneTemporal,
} from './generated.js'

/** A reference from a subtext element to a perspective. */
export interface PerspectiveRef {
  perspective_id: string
}

export interface Perspective {
  id: string
  author_structural_pov?: AuthorStructuralPov
  summary?: string
  storytelling?: string
  /** EXTENSION `perspective.throughline` — the Dramatica throughline label. */
  throughline?: string
}

export interface PlayerMotivation {
  narrative_function: string
  illustration?: string
  storytelling?: string
}

export interface Player {
  id: string
  name: string
  role: string
  visual?: string
  audio?: string
  summary?: string
  storytelling?: string
  perspectives?: PerspectiveRef[]
  /** EXTENSION `player.motivations` — per-player narrative-function motivations. */
  motivations?: PlayerMotivation[]
}

export interface Dynamic {
  id: string
  /** Canonical dynamic identifier. Absent when the source names something outside the set. */
  dynamic?: DynamicKind | string
  /** Canonical vector identifier. Absent when the source names something outside the set. */
  vector?: DynamicVector | string
  summary?: string
  storytelling?: string
  /** EXTENSION `dynamic.custom_dynamic` — names a dynamic outside the canonical set. */
  custom_dynamic?: string
  /** EXTENSION `dynamic.custom_vector` — names a vector outside the canonical set. */
  custom_vector?: string
}

export interface Storypoint {
  id: string
  appreciation: StorypointAppreciation | string
  narrative_function: StorypointNarrativeFunction | string
  illustration?: string
  summary?: string
  storytelling?: string
  perspectives?: PerspectiveRef[]
  /** EXTENSION `storypoint.custom_appreciation` — names an appreciation outside the canonical set. */
  custom_appreciation?: string
  /** EXTENSION `storypoint.custom_narrative_function` — names a function outside the canonical set. */
  custom_narrative_function?: string
}

export interface StorybeatTones {
  abstraction: ToneAbstraction
  spatial: ToneSpatial
  temporal: ToneTemporal
}

export interface Storybeat {
  id: string
  appreciation: StorybeatAppreciation
  sequence: number
  narrative_function: StorybeatNarrativeFunction | string
  illustration?: string
  summary?: string
  storytelling?: string
  tones?: StorybeatTones
  perspectives?: PerspectiveRef[]
  /** EXTENSION `storybeat.custom_narrative_function` — names a function outside the canonical set. */
  custom_narrative_function?: string
}

export interface Subtext {
  perspectives: Perspective[]
  players: Player[]
  dynamics: Dynamic[]
  storypoints: Storypoint[]
  storybeats: Storybeat[]
}

export interface Overview {
  id: string
  summary?: string
  storytelling?: string
}

export interface MomentFabric {
  type: MomentFabricType
  limit: number
}

export interface MomentStorybeatRef {
  sequence: number
  storybeat_id: string
}

export interface Moment {
  id: string
  summary?: string
  synopsis?: string
  setting?: string
  timing?: string
  imperatives?: string
  fabric?: MomentFabric[]
  audience_experiential_pov?: AudienceExperientialPov
  storybeats?: MomentStorybeatRef[]
}

export interface Storytelling {
  overviews: Overview[]
  moments: Moment[]
}

export interface Narrative {
  id: string
  title: string
  subtext: Subtext
  storytelling: Storytelling
}

export interface Story {
  id: string
  title: string
  genre?: string
  logline?: string
  created_at?: string
  narratives: Narrative[]
}

/** A whole NCP document: the schema version plus one story. */
export interface NcpDocument {
  schema_version: string
  story: Story
}

/** Metadata a project list shows without loading the whole document. */
export interface StorySummary {
  id: string
  title: string
  genre?: string
  logline?: string
  created_at?: string
  last_modified?: string
  narrative_count: number
  beat_count: number
}
