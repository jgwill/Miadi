/**
 * NCP-aligned narrative layer.
 *
 * Conceptually mirrors the Narrative Context Protocol (NCP) two-layer model:
 *   - Subtext      — authorial intent (perspectives, players, storypoints, storybeats, dynamics)
 *   - Storytelling — surface presentation (overviews, moments)
 *
 * Reference: holisticagnostic-narrative-context-protocol
 * Stewardship: The Dramatica Co. / USC Entertainment Technology Center
 * License: MIT (compatible)
 */

export interface NarrativeContribution {
  subtext?: Subtext
  storytelling?: Storytelling
}

export interface Subtext {
  perspectives?: Perspective[]
  players?: Player[]
  storypoints?: Storypoint[]
  storybeats?: Storybeat[]
  dynamics?: Dynamic[]
}

export type Throughline =
  | "Main Character"
  | "Influence Character"
  | "Objective Story"
  | "Relationship"

export interface Perspective {
  id: string
  throughline: Throughline
  summary: string
  storytelling?: string
}

export interface Player {
  id: string
  name: string
  role: string
  summary?: string
  perspectiveId?: string
}

export interface Storypoint {
  id: string
  perspectiveId?: string
  appreciation: string
  illustration?: string
  storytelling?: string
}

export interface Storybeat {
  id: string
  perspectiveId?: string
  sequence?: number
  narrativeFunction?: string
  illustration: string
  summary?: string
  storytelling?: string
  timestamp?: string
  stageId?: string
  tones?: BeatTones
}

export interface BeatTones {
  abstraction?: string
  spatial?: string
  temporal?: string
}

export interface Dynamic {
  id: string
  name: string
  choice: string
}

export interface Storytelling {
  overviews?: Overview[]
  moments?: Moment[]
}

export interface Overview {
  id: string
  summary: string
  storytelling?: string
}

export interface Moment {
  id: string
  type: "Act" | "Scene" | "Sequence" | "Chapter" | "Level" | string
  summary: string
  synopsis?: string
  storybeats?: Array<{ order: number; storybeatId: string }>
}
