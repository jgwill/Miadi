/**
 * Compatibility-first observations of heterogeneous episode sources.
 *
 * An observation describes source material without requiring it to satisfy the
 * authored EpisodicMemory schema. Consumers can inspect the diagnostics and
 * decide whether a later, explicit projection is appropriate.
 */

export type EpisodeSourceZone =
  | "composition-intake"
  | "chronicle"
  | "runtime-projection"

export type EpisodeSourceFormat =
  | "composition-json"
  | "episode-yaml"
  | "directory-inferred"
  | "episodic-memory"

export interface SourceDocumentRef {
  format: EpisodeSourceFormat
  relativePath: string
}

export interface EpisodeIdentityCandidate {
  kind: "episode-number" | "slug" | "title" | "path"
  value: string
}

export type ArtifactKind = "audio" | "transcript" | "image" | "text" | "other"

export interface ArtifactReference {
  id: string
  kind: ArtifactKind
  relativePath: string
  label?: string
  sourceArtifact?: string
  metadata: Record<string, unknown>
}

export type EpisodeRelationKind = "related-to" | "branch-of" | "continues-from"

export interface EpisodeRelation {
  id: string
  kind: EpisodeRelationKind
  target: EpisodeIdentityCandidate
  metadata?: Record<string, unknown>
}

export interface CompatibilityDiagnostic {
  level: "info" | "warning" | "error"
  code: string
  message: string
  path?: string
}

export interface EpisodeSourceMetadata {
  title?: string
  slug?: string
  created?: string
  updated?: string
  notes?: string
  skillSeeds?: string[]
  date?: string
  status?: string
  sessionTitle?: string
  primaryIssue?: string
}

export interface EpisodeObservation {
  id: string
  zone: EpisodeSourceZone
  sourceDocuments: SourceDocumentRef[]
  identityCandidates: EpisodeIdentityCandidate[]
  sourceMetadata: EpisodeSourceMetadata
  artifacts: ArtifactReference[]
  relations: EpisodeRelation[]
  diagnostics: CompatibilityDiagnostic[]
  /** Source fields that were preserved but not structurally projected. */
  unmappedFields: Record<string, unknown>
}

export interface ObserveCompositionManifestOptions {
  relativePath: string
  zone?: "composition-intake"
}

export interface ObserveEpisodeYamlManifestOptions {
  relativePath: string
  zone?: "chronicle"
}

export interface EpisodeDirectoryEntry {
  relativePath: string
  type?: "file" | "directory"
  size?: number
  modifiedAt?: string
}

export interface EpisodeDirectorySnapshot {
  entries: readonly (string | EpisodeDirectoryEntry)[]
}

export interface ObserveEpisodeDirectoryOptions {
  relativePath: string
  zone?: "chronicle"
}
