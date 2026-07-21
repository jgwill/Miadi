/**
 * Types for the Wampum Narrative Engine foundation beacon.
 *
 * This package is a *beacon*: a small, installable carrier of an academic
 * foundation. The data below is the minimal index an audience needs to reach
 * the grounded fields, their cited sources, and the governance that binds any
 * use of them. The full prose lives in `foundations/*.md` (shipped alongside).
 */

/** Verification posture recorded in the source ledger. */
export type VerificationStatus = "verified" | "unverified" | "mixed";

/** One grounded academic field of the foundation (MECE set of four). */
export interface FoundationField {
  /** Stable id, kebab-case, matches the foundation markdown filename stem. */
  id: string;
  /** Academic discipline this field draws on. */
  discipline: string;
  /** One-line statement of what this field grounds in the engine. */
  summary: string;
  /** The primary scholarly/community anchor for the field. */
  primaryAnchor: string;
  /** Engine construct(s) this field explains. */
  engineConstructs: string[];
  /** Relative path (within this package) to the full field markdown. */
  doc: string;
  /** Source ids (see `sources`) that ground this field. */
  sourceIds: string[];
}

/** A cited source from the foundation's provenance ledger. */
export interface FoundationSource {
  id: string;
  field: string;
  title: string;
  author?: string;
  venue?: string;
  url: string;
  supports: string;
  verified: boolean;
}

/**
 * The load-bearing cultural-protocol notice. Any consumer presenting this
 * foundation must carry it. It is data, not decoration.
 */
export interface GovernanceNotice {
  frameworks: string[];
  statement: string;
  custodians: string;
  permittedUse: string;
  forbiddenUse: string;
}

/** The whole beacon payload. */
export interface WampumFoundation {
  packet: string;
  repo: string;
  topicRoot: string;
  date: string;
  method: string;
  verificationStatus: VerificationStatus;
  /** The one-sentence central finding of the synthesis. */
  centralFinding: string;
  fields: FoundationField[];
  sources: FoundationSource[];
  governance: GovernanceNotice;
  /** Where the canonical, upgradable version of this foundation lives. */
  provenance: {
    canonicalRepo: string;
    canonicalPath: string;
    originArtifact: string;
    pullRequest: string;
    issues: Record<string, string>;
    chronicleEpisode: string;
  };
}
