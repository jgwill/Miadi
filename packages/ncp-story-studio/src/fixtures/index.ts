// `@miadi/ncp-story-studio/fixtures` — the example documents that ship with the
// package. Node only: the files are read from `assets/`, so a browser consumer
// receives them from a route handler rather than importing this module.
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { readNcp, type NcpDialect, type NcpDocument, type NormalizeNote } from '../schema/index.js'
import { MemoryStoryStore, newProject, type StoryProject } from '../store/index.js'

export interface FixtureEntry {
  id: string
  title: string
  file: string
  /** Where the document came from. */
  source: string
  /** What the fixture is useful for. */
  note: string
}

export const FIXTURES: readonly FixtureEntry[] = [
  {
    id: 'catalyst-of-change',
    title: 'Weaver of Words: The Catalyst of Change',
    file: 'weaver_of_words__the_catalyst_of_change_251101.json',
    source: 'holisticagnostic-narrative-context-protocol/examples (MIT)',
    note: 'The seed narrative, written in the miadi-design dialect: 5 perspectives, 6 players, 13 storypoints, 90 beats, 23 moments.',
  },
  {
    id: 'example-story',
    title: 'Minimal example story',
    file: 'example-story.json',
    source: 'holisticagnostic-narrative-context-protocol/examples (MIT)',
    note: 'One of each element, in the canonical `{schema_version, story}` layout.',
  },
  {
    id: 'shawshank-redemption',
    title: 'The Shawshank Redemption',
    file: 'the-shawshank-redemption.json',
    source: 'holisticagnostic-narrative-context-protocol/examples (MIT)',
    note: 'A full storyform: 8 players, 47 storypoints, 97 beats, in the subtxt-export dialect. It does not validate clean: the export numbers some signposts and events twice inside one series, which the validator reports.',
  },
  {
    id: 'anora',
    title: 'Anora',
    file: 'anora.json',
    source: 'holisticagnostic-narrative-context-protocol/examples (MIT)',
    note: 'Storypoints without beats, in the subtxt-export dialect: what a partially structured story looks like.',
  },
] as const

const ASSET_DIR = new URL('../../assets/examples/', import.meta.url)

export function fixture(id: string): FixtureEntry | undefined {
  return FIXTURES.find((entry) => entry.id === id)
}

export interface LoadedFixture {
  entry: FixtureEntry
  document: NcpDocument
  /** Which dialect the file on disk is written in. */
  dialect: NcpDialect
  /** What reading it had to adapt. */
  notes: NormalizeNote[]
}

export async function loadFixture(id: string): Promise<LoadedFixture> {
  const entry = fixture(id)
  if (!entry) throw new Error(`no fixture \`${id}\`. Known: ${FIXTURES.map((f) => f.id).join(', ')}`)
  const path = fileURLToPath(new URL(entry.file, ASSET_DIR))
  const raw = await readFile(path, 'utf8')
  const { document, dialect, notes } = readNcp(JSON.parse(raw), { fallbackId: entry.id })
  return { entry, document, dialect, notes }
}

export async function loadAllFixtures(): Promise<LoadedFixture[]> {
  return Promise.all(FIXTURES.map((entry) => loadFixture(entry.id)))
}

export async function fixtureProject(id: string): Promise<StoryProject> {
  const loaded = await loadFixture(id)
  return {
    ...newProject(loaded.document, {
      projectId: loaded.entry.id,
      meta: { source: loaded.entry.source, tags: ['fixture', `dialect:${loaded.dialect}`] },
    }),
    read_only: true,
  }
}

/** A read-only store holding every bundled fixture, for a first run with no data. */
export async function fixtureStore(): Promise<MemoryStoryStore> {
  const projects = await Promise.all(FIXTURES.map((entry) => fixtureProject(entry.id)))
  return new MemoryStoryStore(projects)
}
