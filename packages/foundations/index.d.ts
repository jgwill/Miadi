// Type declarations for @miadi/foundations.

export interface FoundationEntry {
  /** Directory name under foundations/, e.g. "software-supply-chain-and-release-engineering". */
  slug: string;
  /** Bundled file names inside the packet (relative to the packet dir). */
  files: string[];
  /** Human-readable fields the packet grounds, when declared in its ledger. */
  fields: string[];
  /** ISO date the packet's ledger reports, when present. */
  generated: string | null;
  /** Whether the packet ships a source-ledger.yaml. */
  hasLedger: boolean;
  /** The commit (12 hex) the packet's content was bundled from, when git was there to ask. */
  commit?: string;
  /** True when the packet had uncommitted changes at bundle time. */
  dirty?: boolean;
}

export interface SkillEntry {
  slug: string;
  hasSkillMd: boolean;
}

export interface Manifest {
  package: string;
  generated: string;
  foundations: FoundationEntry[];
  skills: SkillEntry[];
}

export const FOUNDATIONS_DIR: string;
export const SKILLS_DIR: string;
export const MANIFEST_PATH: string;

export function loadManifest(): Manifest;
export function listFoundations(): FoundationEntry[];
export function getFoundation(slug: string): FoundationEntry | undefined;
export function readFoundationFile(slug: string, file: string): string;
export function readFoundation(slug: string): Record<string, string>;
export function listSkills(): SkillEntry[];
export function getSkill(slug: string): string;
