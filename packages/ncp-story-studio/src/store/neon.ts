// Neon (Postgres) provider. `@neondatabase/serverless` is an optional peer
// dependency, imported only when this store needs it, so a host that uses JSON
// files never installs a database driver.
//
// Every query goes through the driver's parameterized `query(text, values)`
// form. The only interpolated identifier is the table name, and it is checked
// against a plain-identifier pattern before it is ever used.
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

/** The slice of the Neon driver this store uses: `sql.query(text, values)`. */
export type NeonQuery = <T = Record<string, unknown>>(text: string, values?: unknown[]) => Promise<T[] | { rows: T[] }>

export interface NeonStoryStoreOptions {
  /** Postgres connection string. Never logged, never returned by `location`. */
  connectionString?: string
  /** Supply a query function directly (tests, or a client the host owns). */
  query?: NeonQuery
  /** Table name, default `ncp_story_projects`. */
  table?: string
}

interface ProjectRow {
  project_id: string
  document: NcpDocument | string
  meta: StoryProjectMeta | string | null
  created_at: string | Date
  updated_at: string | Date
}

function iso(value: string | Date | null | undefined): string {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? EPOCH : value.toISOString()
  if (typeof value === 'string') {
    const parsed = new Date(value)
    return Number.isNaN(parsed.getTime()) ? EPOCH : parsed.toISOString()
  }
  return EPOCH
}

/** Stand-in timestamp for a row whose own value cannot be read. */
const EPOCH = '1970-01-01T00:00:00.000Z'

function asJson<T>(value: T | string | null | undefined): T | undefined {
  if (value === null || value === undefined) return undefined
  return typeof value === 'string' ? (JSON.parse(value) as T) : value
}

function rowToProject(row: ProjectRow): StoryProject {
  const meta = asJson<StoryProjectMeta>(row.meta)
  const readOnly = meta?.['read_only'] === true
  return {
    project_id: row.project_id,
    document: asJson<NcpDocument>(row.document) as NcpDocument,
    meta,
    created_at: iso(row.created_at),
    updated_at: iso(row.updated_at),
    ...(readOnly ? { read_only: true } : {}),
  }
}

function rowsOf<T>(result: T[] | { rows: T[] }): T[] {
  return Array.isArray(result) ? result : result.rows
}

function safeTable(name: string): string {
  if (!/^[a-z_][a-z0-9_]{0,62}$/i.test(name)) throw new Error(`invalid table name \`${name}\``)
  return name
}

export class NeonStoryStore implements StoryStore {
  readonly kind = 'neon'
  private readonly table: string
  private queryFn: NeonQuery | undefined
  private readonly connectionString: string | undefined
  private initialized = false
  /** Rows `list()` could not read, and why. */
  private readonly unreadable = new Map<string, string>()

  /** What the last `list()` could not read. Empty when every row read cleanly. */
  problems(): { project_id: string; error: string }[] {
    return [...this.unreadable].map(([project_id, error]) => ({ project_id, error }))
  }

  constructor(options: NeonStoryStoreOptions) {
    this.table = safeTable(options.table ?? 'ncp_story_projects')
    this.queryFn = options.query
    this.connectionString = options.connectionString
    if (!this.queryFn && !this.connectionString) {
      throw new Error('NeonStoryStore needs a `connectionString` or a `query` function')
    }
  }

  /** Host and database only: never the credentials. */
  get location(): string {
    if (!this.connectionString) return `neon:${this.table}`
    try {
      const url = new URL(this.connectionString)
      return `neon:${url.host}${url.pathname}#${this.table}`
    } catch {
      return `neon:${this.table}`
    }
  }

  private async query<T>(text: string, values?: unknown[]): Promise<T[]> {
    if (!this.queryFn) {
      // A literal specifier, so a bundler resolves it instead of failing at
      // runtime with a message that blames a missing install.
      let loaded: { neon: (connectionString: string) => { query: NeonQuery } }
      try {
        loaded = (await import('@neondatabase/serverless')) as unknown as {
          neon: (connectionString: string) => { query: NeonQuery }
        }
      } catch (error) {
        throw new Error(
          'NeonStoryStore needs the optional peer dependency `@neondatabase/serverless`. Install it, or pass a `query` function.',
          { cause: error },
        )
      }
      this.queryFn = loaded.neon(this.connectionString as string).query
    }
    return rowsOf(await this.queryFn<T>(text, values))
  }

  async init(): Promise<void> {
    if (this.initialized) return
    await this.query(
      `CREATE TABLE IF NOT EXISTS ${this.table} (
         project_id text PRIMARY KEY,
         document jsonb NOT NULL,
         meta jsonb,
         created_at timestamptz NOT NULL DEFAULT now(),
         updated_at timestamptz NOT NULL DEFAULT now()
       )`,
    )
    this.initialized = true
  }

  async list(): Promise<StoryProjectSummary[]> {
    await this.init()
    const rows = await this.query<ProjectRow>(
      `SELECT project_id, document, meta, created_at, updated_at FROM ${this.table} ORDER BY updated_at DESC`,
    )
    const summaries: StoryProjectSummary[] = []
    for (const row of rows) {
      try {
        summaries.push(summarizeProject(rowToProject(row)))
      } catch (error) {
        this.unreadable.set(row.project_id, error instanceof Error ? error.message : String(error))
      }
    }
    return summaries
  }

  async get(projectId: string): Promise<StoryProject | undefined> {
    await this.init()
    const rows = await this.query<ProjectRow>(
      `SELECT project_id, document, meta, created_at, updated_at FROM ${this.table} WHERE project_id = $1 LIMIT 1`,
      [projectId],
    )
    const row = rows[0]
    return row ? rowToProject(row) : undefined
  }

  /**
   * The version guard is part of the statement, not a read before it: the
   * `ON CONFLICT` update only fires while the stored `updated_at` still matches,
   * so two concurrent writers cannot both succeed.
   */
  async save(project: StoryProject, options?: SaveOptions): Promise<StoryProject> {
    await this.init()
    const existing = options?.expected_updated_at ? await this.get(project.project_id) : undefined
    if (existing?.read_only) throw new StoryStoreReadOnlyError(project.project_id)
    if (options?.expected_updated_at && existing && existing.updated_at !== options.expected_updated_at) {
      throw new StoryStoreConflictError(project.project_id, options.expected_updated_at, existing.updated_at)
    }

    const meta = project.read_only ? { ...(project.meta ?? {}), read_only: true } : project.meta
    const guarded = options?.expected_updated_at !== undefined
    const rows = await this.query<ProjectRow>(
      `INSERT INTO ${this.table} (project_id, document, meta, created_at, updated_at)
       VALUES ($1, $2::jsonb, $3::jsonb, $4, now())
       ON CONFLICT (project_id) DO UPDATE SET
         document = EXCLUDED.document,
         meta = EXCLUDED.meta,
         updated_at = now()
       ${
         guarded
           ? // `updated_at` is a timestamptz with microsecond precision, and the
             // version a caller carries is an ISO string with milliseconds — a
             // plain equality never matches. Both sides are truncated so the
             // guard compares the value the caller was actually given.
             `WHERE date_trunc('milliseconds', ${this.table}.updated_at) = date_trunc('milliseconds', $5::timestamptz)`
           : ''
       }
       RETURNING project_id, document, meta, created_at, updated_at`,
      guarded
        ? [
            project.project_id,
            JSON.stringify(project.document),
            meta ? JSON.stringify(meta) : null,
            project.created_at,
            options?.expected_updated_at,
          ]
        : [project.project_id, JSON.stringify(project.document), meta ? JSON.stringify(meta) : null, project.created_at],
    )
    const row = rows[0]
    if (!row) {
      if (guarded) {
        const current = await this.get(project.project_id)
        throw new StoryStoreConflictError(
          project.project_id,
          options?.expected_updated_at as string,
          current?.updated_at ?? 'gone',
        )
      }
      throw new Error(`save returned no row for project \`${project.project_id}\``)
    }
    return rowToProject(row)
  }

  async remove(projectId: string): Promise<boolean> {
    await this.init()
    const existing = await this.get(projectId)
    if (existing?.read_only) throw new StoryStoreReadOnlyError(projectId)
    const rows = await this.query<{ project_id: string }>(
      `DELETE FROM ${this.table} WHERE project_id = $1 RETURNING project_id`,
      [projectId],
    )
    return rows.length > 0
  }
}
