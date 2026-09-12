// `@miadi/ncp-story-studio` — the studio as modules. This entry carries the
// package identity and re-exports the schema, which every other module and
// every consumer needs. The heavier surfaces are subpath imports:
//
//   @miadi/ncp-story-studio/schema        types, validator, normalizer
//   @miadi/ncp-story-studio/graph         headless lattice layout + SVG
//   @miadi/ncp-story-studio/graph/react   the React renderer
//   @miadi/ncp-story-studio/store         project contract + JSON/Neon providers
//   @miadi/ncp-story-studio/agents        personas, lattice context, link protocol
//   @miadi/ncp-story-studio/terminology   the canonical vocabulary as data
//   @miadi/ncp-story-studio/fixtures      bundled example documents (Node only)
export * from './schema/index.js'

export const PACKAGE_NAME = '@miadi/ncp-story-studio'

/** The module surfaces this package publishes, for a consumer that lists them. */
export const MODULES = [
  { subpath: 'schema', needs: [], purpose: 'NCP types, validator, normalizer, completeness' },
  { subpath: 'graph', needs: [], purpose: 'Story lattice geometry and SVG output' },
  { subpath: 'graph/react', needs: ['react'], purpose: 'The lattice as a React component' },
  { subpath: 'store', needs: [], purpose: 'Story projects, pure edits, JSON and Neon providers' },
  { subpath: 'agents', needs: [], purpose: 'Personas, lattice context, the agent link protocol' },
  { subpath: 'terminology', needs: [], purpose: 'Canonical NCP vocabulary as data' },
  { subpath: 'fixtures', needs: ['node'], purpose: 'Bundled example documents' },
] as const
