/**
 * The port to whichever registry holds the published skills. Provider-neutral: a version is files,
 * labels and tags, and nothing here names a project, an internal id or a key. The first adapter is
 * `langfuse.ts`; another one answers the same five questions.
 */

import type { Domain } from "../vocabulary.js"
import type { SkillFile } from "./package.js"

export interface RegistrySkill {
  name: string
  description: string
  tags: string[]
  latestVersion: number
  /** The version labelled `production`, or null when none is. */
  productionVersion: number | null
}

export interface RegistrySkillVersion {
  name: string
  description: string
  version: number
  labels: string[]
  tags: string[]
  commitMessage?: string
  createdAt?: string
  files: SkillFile[]
}

export interface SkillRegistry {
  /** The domains this host holds keys for. */
  domains(): Domain[]
  /** Every skill of a domain, all pages. A failure throws: a list is never partial. */
  list(domain: Domain): Promise<RegistrySkill[]>
  /** One version with the content of every file, each checked against the registry's own hash. Null when there is none. */
  get(domain: Domain, name: string, selector: { version: number } | { label: string }): Promise<RegistrySkillVersion | null>
  /** A new immutable version. The name and the description are SKILL.md's. */
  create(domain: Domain, files: readonly SkillFile[], commitMessage: string): Promise<{ name: string; version: number }>
  /** Exactly these labels on the version (`latest` is the registry's own); a label held by another version moves here. */
  setLabels(domain: Domain, name: string, version: number, labels: readonly string[]): Promise<void>
  /** Exactly these tags on the skill, every version. */
  setTags(domain: Domain, name: string, tags: readonly string[]): Promise<void>
}

/** A registry that refused or failed, with the status a route answers with. */
export class SkillRegistryError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message)
    this.name = "SkillRegistryError"
  }
}
