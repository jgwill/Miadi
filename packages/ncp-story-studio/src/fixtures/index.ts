// `@miadi/ncp-story-studio/fixtures` — the bundled documents, read from disk.
//
// Node only. A bundler (Next, webpack) cannot resolve the asset directory from
// inside a bundle, so a web consumer imports `./catalog` for the list and reads
// the files itself, or receives them from a route handler.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readNcp, type NcpDialect, type NcpDocument, type NormalizeNote } from '../schema/index.js'
import { MemoryStoryStore, newProject, type StoryProject } from '../store/index.js'
import { FIXTURES, FIXTURE_ASSET_PATH, fixture, type FixtureEntry } from './catalog.js'

export * from './catalog.js'

export interface LoadedFixture {
  entry: FixtureEntry
  document: NcpDocument
  /** Which dialect the file on disk is written in. */
  dialect: NcpDialect
  /** What reading it had to adapt. */
  notes: NormalizeNote[]
}

export interface LoadOptions {
  /** Directory holding the documents. Defaults to the installed package's own. */
  dir?: string
}

function defaultDir(): string {
  return fileURLToPath(new URL('../../' + FIXTURE_ASSET_PATH + '/', import.meta.url))
}

export async function loadFixture(id: string, options?: LoadOptions): Promise<LoadedFixture> {
  const entry = fixture(id)
  if (!entry) throw new Error(`no fixture \`${id}\`. Known: ${FIXTURES.map((f) => f.id).join(', ')}`)
  const raw = await readFile(join(options?.dir ?? defaultDir(), entry.file), 'utf8')
  const { document, dialect, notes } = readNcp(JSON.parse(raw), { fallbackId: entry.id })
  return { entry, document, dialect, notes }
}

export async function loadAllFixtures(options?: LoadOptions): Promise<LoadedFixture[]> {
  return Promise.all(FIXTURES.map((entry) => loadFixture(entry.id, options)))
}

export async function fixtureProject(id: string, options?: LoadOptions): Promise<StoryProject> {
  const loaded = await loadFixture(id, options)
  return {
    ...newProject(loaded.document, {
      projectId: loaded.entry.id,
      meta: {
        source: loaded.entry.source,
        tags: ['fixture', `family:${loaded.entry.family}`, `dialect:${loaded.dialect}`],
        note: loaded.entry.note,
        ...(loaded.entry.guest_personas ? { personas: loaded.entry.guest_personas } : {}),
      },
    }),
    read_only: true,
  }
}

/** A read-only store holding every bundled story, for a first run with no data. */
export async function fixtureStore(options?: LoadOptions): Promise<MemoryStoryStore> {
  const projects = await Promise.all(FIXTURES.map((entry) => fixtureProject(entry.id, options)))
  return new MemoryStoryStore(projects)
}
