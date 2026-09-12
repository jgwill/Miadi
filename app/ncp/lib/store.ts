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
import { readFile, readdir } from "node:fs/promises"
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

const FIXTURE_FILES: { id: string; title: string; file: string; note: string }[] = [
  {
    id: "catalyst-of-change",
    title: "Weaver of Words: The Catalyst of Change",
    file: "weaver_of_words__the_catalyst_of_change_251101.json",
    note: "The seed narrative, in the miadi-design dialect.",
  },
  {
    id: "example-story",
    title: "Minimal example story",
    file: "example-story.json",
    note: "One of each element, canonical layout.",
  },
  {
    id: "shawshank-redemption",
    title: "The Shawshank Redemption",
    file: "the-shawshank-redemption.json",
    note: "A full storyform from a subtxt export. Reports duplicate sequence numbers.",
  },
  { id: "anora", title: "Anora", file: "anora.json", note: "Storypoints without beats." },
]

function fixturesDir(): string {
  return process.env.NCP_FIXTURES_DIR ?? join(process.cwd(), "packages/ncp-story-studio/assets/examples")
}

/** The bundled examples as read-only projects. */
export async function loadFixtureProjects(): Promise<StoryProject[]> {
  const dir = fixturesDir()
  const projects: StoryProject[] = []
  for (const entry of FIXTURE_FILES) {
    try {
      const raw = await readFile(join(dir, entry.file), "utf8")
      const { document, dialect } = readNcp(JSON.parse(raw), { fallbackId: entry.id })
      projects.push({
        ...newProject(document, {
          projectId: entry.id,
          meta: { source: "bundled example (MIT)", tags: ["fixture", `dialect:${dialect}`], note: entry.note },
        }),
        read_only: true,
      })
    } catch {
      // A missing example is not a page failure; the list simply omits it.
    }
  }
  return projects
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
      description: `Neon Postgres — ${store.location}`,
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
      description: `JSON files — ${store.location}`,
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

/** Names of example files present on disk, for a status line. */
export async function fixtureFilesPresent(): Promise<number> {
  try {
    const files = await readdir(fixturesDir())
    return files.filter((name) => name.endsWith(".json") && name !== "PROVENANCE.json").length
  } catch {
    return 0
  }
}
