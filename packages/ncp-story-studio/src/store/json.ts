// JSON-file provider. One directory per project:
//   <root>/<project_id>/story.ncp.json   the NCP document, exactly as exported
//   <root>/<project_id>/project.json     timestamps and host metadata
// The document stays a plain NCP file, so exporting a project is copying it.
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import type { NcpDocument } from '../schema/types.js'
import {
  StoryStoreConflictError,
  StoryStoreReadOnlyError,
  summarizeProject,
  type SaveOptions,
  type StoryProject,
  type StoryProjectMeta,
  type StoryProjectSummary,
  type StoryStore,
} from './index.js'

const DOCUMENT_FILE = 'story.ncp.json'
const PROJECT_FILE = 'project.json'

interface ProjectSidecar {
  project_id: string
  created_at: string
  updated_at: string
  meta?: StoryProjectMeta
  read_only?: boolean
}

/**
 * A project id names one directory under the root and nothing else. `.` and `''`
 * both resolve to the root itself, which would make the root a project and let
 * `remove` delete every project in it, so they are rejected here rather than
 * caught downstream.
 */
const PROJECT_ID = /^[A-Za-z0-9][A-Za-z0-9._~@+-]{0,127}$/

export function assertProjectId(projectId: string): void {
  if (typeof projectId !== 'string' || !PROJECT_ID.test(projectId) || projectId === '.' || projectId === '..') {
    throw new Error(
      `invalid project id \`${projectId}\`: 1-128 characters, letters/digits/._~@+- only, not \`.\` or \`..\``,
    )
  }
}

export interface JsonStoryStoreOptions {
  /** Directory that holds one folder per project. Created on demand. */
  root: string
}

export class JsonStoryStore implements StoryStore {
  readonly kind = 'json'
  readonly root: string
  /** Project directories `list()` could not read, and why. */
  private readonly unreadable = new Map<string, string>()
  /** One save at a time per project, so a concurrent write cannot interleave. */
  private readonly saveQueue = new Map<string, Promise<unknown>>()

  constructor(options: JsonStoryStoreOptions) {
    this.root = resolve(options.root)
  }

  /** What the last `list()` could not read. Empty when everything read cleanly. */
  problems(): { project_id: string; error: string }[] {
    return [...this.unreadable].map(([project_id, error]) => ({ project_id, error }))
  }

  get location(): string {
    return this.root
  }

  async init(): Promise<void> {
    await mkdir(this.root, { recursive: true })
  }

  private projectDir(projectId: string): string {
    assertProjectId(projectId)
    const dir = resolve(this.root, projectId)
    // Belt and braces: the id pattern already excludes separators.
    if (dir === this.root || dirname(dir) !== this.root) {
      throw new Error(`invalid project id \`${projectId}\``)
    }
    return dir
  }

  async list(): Promise<StoryProjectSummary[]> {
    let entries: string[]
    try {
      entries = (await readdir(this.root, { withFileTypes: true }))
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
      throw error
    }
    const projects: StoryProjectSummary[] = []
    for (const projectId of entries) {
      // A project that cannot be read is skipped and recorded, never allowed to
      // take the whole listing down with it.
      try {
        const project = await this.get(projectId)
        if (project) projects.push(summarizeProject(project))
      } catch (error) {
        this.unreadable.set(projectId, error instanceof Error ? error.message : String(error))
      }
    }
    return projects.sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  }

  async get(projectId: string): Promise<StoryProject | undefined> {
    const dir = this.projectDir(projectId)
    let documentRaw: string
    try {
      documentRaw = await readFile(join(dir, DOCUMENT_FILE), 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
      throw error
    }
    const document = JSON.parse(documentRaw) as NcpDocument
    const now = new Date().toISOString()
    const adopted: ProjectSidecar = {
      project_id: projectId,
      created_at: now,
      updated_at: now,
      meta: { source: 'adopted-directory' },
    }
    let sidecar: ProjectSidecar = adopted
    try {
      const parsed = JSON.parse(await readFile(join(dir, PROJECT_FILE), 'utf8')) as unknown
      if (typeof parsed === 'object' && parsed !== null) {
        const holder = parsed as Record<string, unknown>
        sidecar = {
          project_id: projectId,
          created_at: typeof holder['created_at'] === 'string' ? holder['created_at'] : adopted.created_at,
          updated_at: typeof holder['updated_at'] === 'string' ? holder['updated_at'] : adopted.updated_at,
          meta: (holder['meta'] ?? undefined) as StoryProjectMeta | undefined,
          read_only: holder['read_only'] === true,
        }
      }
    } catch (error) {
      // A hand-placed document with no sidecar is still a project; a corrupt
      // sidecar is treated the same way rather than hiding the document.
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        sidecar = { ...adopted, meta: { source: 'unreadable-sidecar' } }
      }
    }
    this.unreadable.delete(projectId)
    return {
      project_id: projectId,
      document,
      created_at: sidecar.created_at,
      updated_at: sidecar.updated_at,
      meta: sidecar.meta,
      ...(sidecar.read_only ? { read_only: true } : {}),
    }
  }

  /**
   * Saves for one project run one at a time. Two processes writing the same
   * project still race — a filesystem gives no atomic compare-and-set — so
   * `expected_updated_at` is a guard within this process and best-effort across
   * processes. Use the Neon provider when several writers are real.
   */
  async save(project: StoryProject, options?: SaveOptions): Promise<StoryProject> {
    const dir = this.projectDir(project.project_id)
    const previous = this.saveQueue.get(project.project_id) ?? Promise.resolve()
    const run = previous
      .catch(() => undefined)
      .then(() => this.writeProject(dir, project, options))
    this.saveQueue.set(
      project.project_id,
      run.catch(() => undefined),
    )
    try {
      return await run
    } finally {
      if (this.saveQueue.get(project.project_id) === run) this.saveQueue.delete(project.project_id)
    }
  }

  private async writeProject(dir: string, project: StoryProject, options?: SaveOptions): Promise<StoryProject> {
    const existing = await this.get(project.project_id)
    if (existing?.read_only) throw new StoryStoreReadOnlyError(project.project_id)
    if (options?.expected_updated_at && existing && existing.updated_at !== options.expected_updated_at) {
      throw new StoryStoreConflictError(project.project_id, options.expected_updated_at, existing.updated_at)
    }
    const saved: StoryProject = {
      ...project,
      created_at: existing?.created_at ?? project.created_at,
      updated_at: new Date().toISOString(),
    }
    await mkdir(dir, { recursive: true })
    const sidecar: ProjectSidecar = {
      project_id: saved.project_id,
      created_at: saved.created_at,
      updated_at: saved.updated_at,
      meta: saved.meta,
      ...(saved.read_only ? { read_only: true } : {}),
    }
    // Write to a temporary name and rename, so a crash mid-save never leaves a
    // half-written document behind.
    await writeAtomic(join(dir, DOCUMENT_FILE), `${JSON.stringify(saved.document, null, 2)}\n`)
    await writeAtomic(join(dir, PROJECT_FILE), `${JSON.stringify(sidecar, null, 2)}\n`)
    return saved
  }

  async remove(projectId: string): Promise<boolean> {
    const dir = this.projectDir(projectId)
    const existing = await this.get(projectId)
    if (!existing) return false
    if (existing.read_only) throw new StoryStoreReadOnlyError(projectId)
    await rm(dir, { recursive: true, force: true })
    this.unreadable.delete(projectId)
    return true
  }
}

async function writeAtomic(path: string, contents: string): Promise<void> {
  const temporary = `${path}.${process.pid}.${Date.now().toString(36)}.tmp`
  await writeFile(temporary, contents, 'utf8')
  await rename(temporary, path)
}
