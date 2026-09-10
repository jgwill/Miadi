/**
 * Every value here was read from a manifest, a PyPI response, or a git object
 * on 2026-07-26. Nothing is carried from memory.
 *
 *   packages/webweave/package.json   @ origin/feat/webweave-ts-facade-252
 *   packages/inquiry-weave/package.json, packages/composition/package.json
 *   pypi.org/pypi/miadi-webweave/json, pypi.org/pypi/miadi-webweave-mcp/json
 *   miadi_webweave_mcp/tools.py (tool-name count)
 *
 * 2026-08-09: packages/composition was renamed packages/musical-composition,
 * then split later the same day — the weaver code moved whole to
 * packages/musical-composition-to-episode (@miadi/musical-composition-to-episode), while
 * @miadi/musical-composition became the studio domain home. The FAMILY row
 * below carries the weaver's name, its other values still as read on
 * 2026-07-26.
 */

export interface StatusPill {
  label: string
  value: string
}

export const WEBWEAVE_STATUS: StatusPill[] = [
  { label: "Facade", value: "@miadi/webweave 0.1.0 · TypeScript" },
  { label: "Implementation", value: "miadi-webweave 0.7.0 · PyPI 21:15 UTC" },
  { label: "MCP", value: "miadi-webweave-mcp 0.3.0 · 21:16 UTC" },
  { label: "Branch", value: "feat/webweave-ts-facade-252 · 438531ba" },
  { label: "Proven", value: "1 verb · 8 unit tests · no browser" },
]

/** The five exports, verbatim from packages/webweave/README.md. */
export const EXPORTS: Array<{ name: string; purpose: string }> = [
  { name: "resolveSession(dir?)", purpose: "Walks up for .miadi/webweave/session.json; returns ResolvedSession | null" },
  { name: "hasSession(dir?)", purpose: "The boolean form of the same walk" },
  { name: "sessionInfo(opts?)", purpose: "Runs miadi-webweave session info; returns its verdict and the typed record" },
  { name: "sessionSearchPath(dir?)", purpose: "The candidate paths, nearest first — for diagnostics" },
  { name: "WebweaveSession", purpose: "The record as written by the Python package, snake_case preserved" },
]

/** The weave family. Each row names the line the package will not cross. */
export interface FamilyRow {
  pkg: string
  version: string
  does: string
  refuses: string
}

export const FAMILY: FamilyRow[] = [
  {
    pkg: "@miadi/webweave",
    version: "0.1.0",
    does: "Resolves the active webweave session for a directory — the primitive every surface needs before it touches a note.",
    refuses: "No read, no write. Both wait on note-id resolution landing in Python.",
  },
  {
    pkg: "@miadi/inquiry-weave",
    version: "0.6.1",
    does: "Relates the three identities of one inquiry — artefact, GitHub issue, miadi-chronicle episode.",
    refuses: "Never generates inquiry content. Vessels and relations only, enforced by an executable test.",
  },
  {
    pkg: "@miadi/musical-composition-to-episode",
    version: "0.1.1",
    does: "Reads legacy gmtermux composition folders and weaves them into chronicle episodes, on top of inquiry-weave.",
    refuses: "Never rewrites a composition. It authors episode provenance and stops there.",
  },
  {
    pkg: "miadi-webweave-mcp",
    version: "0.3.0",
    does: "The MCP surface: 35 webweave_* tools over sessions, browser profiles, checkpoints, and note read/write.",
    refuses: "Carries the same note-id defect — which is why the fix belongs upstream of it, not in a facade.",
  },
]

export const WEBWEAVE_ISSUE_REFS: Array<[string, string]> = [
  ["jgwill/Miadi#563", "the facade — @miadi/webweave"],
  ["jgwill/Miadi#562", "the delegation record and the note-id defect"],
]
