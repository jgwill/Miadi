// Which store the NCP studio reads and writes, chosen by environment.
//
//   NCP_DATABASE_URL  → Neon (Postgres), in a database named for this purpose
//   NCP_STORY_ROOT    → JSON files, one folder per project
//   neither           → the bundled examples, read-only
//
// The app's own `DATABASE_URL` is deliberately NOT consulted: this store creates
// a table on first use, and claiming a table in the portal's main database
// because a variable happened to be set is not a decision a module should make.
// Point `NCP_DATABASE_URL` at a database on purpose.
//
// The choice is reported on the page, so nobody has to guess which one is live.
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import {
  MemoryStoryStore,
  newProject,
  type StoryProject,
  type StoryStore,
} from "@miadi/ncp-story-studio/store"
import { JsonStoryStore } from "@miadi/ncp-story-studio/store/json"
import { NeonStoryStore } from "@miadi/ncp-story-studio/store/neon"
import { readNcp } from "@miadi/ncp-story-studio/schema"
import { FIXTURES } from "@miadi/ncp-story-studio/fixtures/catalog"

/** A project id must name one project — not a path, and not a rewrite of itself. */
const PROJECT_ID = /^[A-Za-z0-9][A-Za-z0-9._~@+-]{0,127}$/

export function isProjectId(value: unknown): value is string {
  return typeof value === "string" && PROJECT_ID.test(value)
}

export interface ResolvedStore {
  store: StoryStore
  /** Whether this surface can save. */
  writable: boolean
  /** One line for the status strip: what is live and where it writes. */
  description: string
  /** The env var that would change it. */
  configuredBy: string
}

/**
 * The bundled stories, listed by the package rather than re-listed here.
 *
 * The files are read by path rather than through the package's own loader: that
 * loader resolves them relative to `import.meta.url`, which is the bundle chunk
 * once Next has compiled the route, not the installed package. `NCP_FIXTURES_DIR`
 * overrides the location when a host keeps them elsewhere.
 */
function fixturesDir(): string {
  return (
    process.env.NCP_FIXTURES_DIR ??
    join(process.cwd(), "node_modules/@miadi/ncp-story-studio/assets/examples")
  )
}

/** The bundled examples as read-only projects. */
export async function loadFixtureProjects(): Promise<StoryProject[]> {
  const dir = fixturesDir()
  const projects: StoryProject[] = []
  for (const entry of FIXTURES) {
    try {
      const loaded = await loadFromDirectory(entry, dir)
      projects.push({
        ...newProject(loaded.document, {
          projectId: entry.id,
          meta: {
            source: entry.source,
            tags: ["fixture", `family:${entry.family}`, `dialect:${loaded.dialect}`],
            note: entry.note,
            // A story's own reading positions travel with the project, so the
            // agent layer never has to know which story it is looking at.
            ...(entry.guest_personas ? { personas: entry.guest_personas } : {}),
          },
        }),
        read_only: true,
      })
    } catch {
      // A story that cannot be read is omitted rather than failing the page.
    }
  }
  return projects
}

async function loadFromDirectory(entry: (typeof FIXTURES)[number], dir: string) {
  const raw = await readFile(join(dir, entry.file), "utf8")
  return { ...readNcp(JSON.parse(raw), { fallbackId: entry.id }), entry }
}

// The module is compiled once per webpack layer (rsc and action-browser), so a
// module-level variable would give a server action and a route handler two
// different stores — two save queues, and a conditional write that cannot see
// the other one. One process, one store.
const STORE_KEY = "__miadiNcpStore__"
type StoreHolder = { [STORE_KEY]?: ResolvedStore }

export async function resolveStore(): Promise<ResolvedStore> {
  const holder = globalThis as unknown as StoreHolder
  const cached = holder[STORE_KEY]
  if (cached) return cached

  const resolved = await buildStore()
  holder[STORE_KEY] = resolved
  return resolved
}

async function buildStore(): Promise<ResolvedStore> {
  const connectionString = process.env.NCP_DATABASE_URL
  if (connectionString) {
    const store = new NeonStoryStore({ connectionString })
    return {
      store,
      writable: true,
      // The kind, not the host: this line is printed on /ncp (jgwill/Miadi#712).
      description: "Neon Postgres",
      configuredBy: "NCP_DATABASE_URL",
    }
  }

  const root = process.env.NCP_STORY_ROOT
  if (root) {
    const store = new JsonStoryStore({ root })
    await store.init()
    return {
      store,
      writable: true,
      description: "JSON files",
      configuredBy: "NCP_STORY_ROOT",
    }
  }

  return {
    store: new MemoryStoryStore(await loadFixtureProjects()),
    writable: false,
    description: "Bundled examples, read-only. Set NCP_STORY_ROOT or NCP_DATABASE_URL to author.",
    configuredBy: "NCP_STORY_ROOT or NCP_DATABASE_URL",
  }
}

/** Seed a writable store with the bundled examples it does not already hold. */
export async function seedFixtures(): Promise<{ added: string[]; skipped: string[] }> {
  const resolved = await resolveStore()
  if (!resolved.writable) return { added: [], skipped: [] }
  const existing = new Set((await resolved.store.list()).map((entry) => entry.project_id))
  const added: string[] = []
  const skipped: string[] = []
  for (const project of await loadFixtureProjects()) {
    if (existing.has(project.project_id)) {
      skipped.push(project.project_id)
      continue
    }
    await resolved.store.save({ ...project, read_only: false })
    added.push(project.project_id)
  }
  return { added, skipped }
}

/** How many stories the package ships, for a status line. */
export function bundledStoryCount(): number {
  return FIXTURES.length
}
