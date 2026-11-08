// `@miadi/ncp-story-studio/store` — story projects, and the provider contract
// every backing store implements. The JSON provider lives in `./json`, the Neon
// provider in `./neon`; both satisfy this interface, so a host swaps them by
// configuration and nothing above the store changes.
import { summarizeStory } from '../schema/index.js'
import type { NcpDocument, StorySummary } from '../schema/types.js'

export * from './mutations.js'

export interface StoryProjectMeta {
  /** Where this project came from: a fixture id, an episode, an import. */
  source?: string
  /** Chronicle episode this project is related to, when there is one. */
  episode?: string
  author?: string
  tags?: string[]
  [key: string]: unknown
}

export interface StoryProject {
  project_id: string
  document: NcpDocument
  created_at: string
  updated_at: string
  meta?: StoryProjectMeta
  /** True when the store cannot accept writes for this project. */
  read_only?: boolean
}

export interface StoryProjectSummary extends StorySummary {
  project_id: string
  updated_at: string
  meta?: StoryProjectMeta
  read_only?: boolean
}

export interface SaveOptions {
  /**
   * Fail instead of overwriting when the stored project has moved on. Pass the
   * `updated_at` the caller last read.
   */
  expected_updated_at?: string
}

export class StoryStoreConflictError extends Error {
  constructor(
    readonly projectId: string,
    readonly expected: string,
    readonly actual: string,
  ) {
    super(`project \`${projectId}\` changed since it was read (expected ${expected}, found ${actual})`)
    this.name = 'StoryStoreConflictError'
  }
}

export class StoryStoreReadOnlyError extends Error {
  constructor(readonly projectId: string) {
    super(`project \`${projectId}\` is read-only in this store`)
    this.name = 'StoryStoreReadOnlyError'
  }
}

export interface StoryStore {
  /** Which provider this is, for a status line that does not have to guess. */
  readonly kind: string
  /** Human-readable location, safe to display (never a connection secret). */
  readonly location: string
  /** Prepare the backing store if it needs it. Safe to call repeatedly. */
  init?(): Promise<void>
  list(): Promise<StoryProjectSummary[]>
  get(projectId: string): Promise<StoryProject | undefined>
  save(project: StoryProject, options?: SaveOptions): Promise<StoryProject>
  remove(projectId: string): Promise<boolean>
}

/** Turn a title into a project id a filesystem and a URL both accept. */
export function toProjectId(value: string): string {
  const slug = value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
  return slug.length > 0 ? slug : 'story'
}

/** Build a project record around a document, stamping both timestamps. */
export function newProject(
  document: NcpDocument,
  options?: { projectId?: string; meta?: StoryProjectMeta; now?: string },
): StoryProject {
  const now = options?.now ?? new Date().toISOString()
  return {
    project_id: options?.projectId ?? toProjectId(document.story.id || document.story.title),
    document,
    created_at: now,
    updated_at: now,
    meta: options?.meta,
  }
}

export function summarizeProject(project: StoryProject): StoryProjectSummary {
  return {
    ...summarizeStory(project.document.story, project.updated_at),
    project_id: project.project_id,
    updated_at: project.updated_at,
    meta: project.meta,
    read_only: project.read_only,
  }
}

/** An in-memory store. Useful for tests and for a read-only fixture catalog. */
export class MemoryStoryStore implements StoryStore {
  readonly kind = 'memory'
  readonly location = 'memory'
  private readonly projects = new Map<string, StoryProject>()

  constructor(seed: readonly StoryProject[] = []) {
    for (const project of seed) this.projects.set(project.project_id, project)
  }

  async list(): Promise<StoryProjectSummary[]> {
    return [...this.projects.values()].map(summarizeProject).sort((a, b) => a.title.localeCompare(b.title))
  }

  async get(projectId: string): Promise<StoryProject | undefined> {
    const project = this.projects.get(projectId)
    return project ? structuredClone(project) : undefined
  }

  async save(project: StoryProject, options?: SaveOptions): Promise<StoryProject> {
    const existing = this.projects.get(project.project_id)
    if (existing?.read_only) throw new StoryStoreReadOnlyError(project.project_id)
    if (options?.expected_updated_at && existing && existing.updated_at !== options.expected_updated_at) {
      throw new StoryStoreConflictError(project.project_id, options.expected_updated_at, existing.updated_at)
    }
    const saved: StoryProject = {
      ...project,
      created_at: existing?.created_at ?? project.created_at,
      updated_at: new Date().toISOString(),
    }
    this.projects.set(saved.project_id, saved)
    return structuredClone(saved)
  }

  async remove(projectId: string): Promise<boolean> {
    const existing = this.projects.get(projectId)
    if (existing?.read_only) throw new StoryStoreReadOnlyError(projectId)
    return this.projects.delete(projectId)
  }
}
