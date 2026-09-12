// `@miadi/ncp-story-studio/fixtures/catalog` — what ships, as data.
//
// No filesystem, no `import.meta.url`: a bundler can read this module without
// trying to resolve an asset directory that does not exist inside a bundle.
// The loader that reads the files lives in `../fixtures` and is Node-only.
export interface FixtureEntry {
  id: string
  title: string
  /** Path under `assets/examples/`. */
  file: string
  /** Where the document came from. */
  source: string
  /** What the fixture is useful for. */
  note: string
  /** `miadi` — the studio's own teaching stories; `ncp` — the protocol's examples. */
  family: 'miadi' | 'ncp'
}

export const FIXTURES: readonly FixtureEntry[] = [
  {
    id: 'catalyst-of-change',
    title: 'Chapter 4: The Catalyst of Change',
    file: 'miadi/catalyst-of-change.json',
    source: 'ncp-story-studio prototype + holisticagnostic-narrative-context-protocol/examples (MIT)',
    note: 'The seed narrative: a story about learning to write with soul, inside a tool for writing with soul. 5 perspectives, 6 players, 13 storypoints, 90 beats all toned, 23 moments.',
    family: 'miadi',
  },
  {
    id: 'echoes-of-the-past',
    title: 'Echoes of the Past',
    file: 'miadi/echoes-of-the-past.json',
    source: 'ncp-story-studio prototype',
    note: 'The smallest complete lattice: 2 perspectives, 4 storypoints, 4 toned beats. The one to read first.',
    family: 'miadi',
  },
  {
    id: 'tushell-orchestra',
    title: 'Tushell and the Orchestra of Agents',
    file: 'miadi/tushell-orchestra.json',
    source: 'ncp-story-studio prototype',
    note: 'Eight players and five conflicting currents: what a story looks like when the subject is orchestration.',
    family: 'miadi',
  },
  {
    id: 'keeper-initiation',
    title: 'The Keeper Chronicles: The Initiation',
    file: 'miadi/keeper-initiation.json',
    source: 'ncp-story-studio prototype',
    note: 'A threshold story — tool becoming keeper. 7 toned beats.',
    family: 'miadi',
  },
  {
    id: 'bridge-walker',
    title: 'The Bridge Walker: Spiral of Integration',
    file: 'miadi/bridge-walker.json',
    source: 'ncp-story-studio prototype',
    note: 'Holding technical precision, ceremony and narrative at once. 9 toned beats.',
    family: 'miadi',
  },
  {
    id: 'archive-keeper',
    title: 'The Archive Keeper: Solstice Distillation',
    file: 'miadi/archive-keeper.json',
    source: 'ncp-story-studio prototype',
    note: 'Wisdom seeded into the next loop. 8 toned beats.',
    family: 'miadi',
  },
  {
    id: 'example-story',
    title: 'Minimal example story',
    file: 'example-story.json',
    source: 'holisticagnostic-narrative-context-protocol/examples (MIT)',
    note: 'One of each element, in the canonical `{schema_version, story}` layout.',
    family: 'ncp',
  },
  {
    id: 'shawshank-redemption',
    title: 'The Shawshank Redemption',
    file: 'the-shawshank-redemption.json',
    source: 'holisticagnostic-narrative-context-protocol/examples (MIT)',
    note: 'A full storyform: 8 players, 47 storypoints, 97 beats, in the subtxt-export dialect. It does not validate clean: the export numbers some signposts and events twice inside one series, which the validator reports.',
    family: 'ncp',
  },
  {
    id: 'anora',
    title: 'Anora',
    file: 'anora.json',
    source: 'holisticagnostic-narrative-context-protocol/examples (MIT)',
    note: 'Storypoints without beats, in the subtxt-export dialect: what a partially structured story looks like.',
    family: 'ncp',
  },
] as const

export function fixture(id: string): FixtureEntry | undefined {
  return FIXTURES.find((entry) => entry.id === id)
}

/** Where the documents live inside the installed package. */
export const FIXTURE_ASSET_PATH = 'assets/examples'
