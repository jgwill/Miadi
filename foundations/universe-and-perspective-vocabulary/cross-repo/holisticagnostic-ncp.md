# holisticagnostic-narrative-context-protocol — "universe" survey and rename proposal

- path: `/a/src/holisticagnostic-narrative-context-protocol`
- remote: `git@github.com:avadisabelle/holisticagnostic-narrative-context-protocol.git`. A second remote, `upstream`, is `git@github.com:narrative-first/narrative-context-protocol.git` (no local refs).
- branch: `copilot/linguistic-relativity-analysis` (**not main**), HEAD `0ce0936` (2026-05-28, "Create unified foundations packet: linguistic-relativity-indigenous-epistemology")
- worktree: 2 untracked files before this survey (`LAUNCH__BuildIt.sh`, `__chg.txt`), with no hits
- measured: 2026-09-22, read-only. No fetch and no checkout. Remote state was read with `git ls-remote` and the GitHub API.
- search rule, the same as `../inventory.md`:
  `git grep -icE 'universe' -- ':!*.jsonl' ':!pnpm-lock.yaml' ':!package-lock.json' ':!tsconfig.tsbuildinfo'`
- **universe: 6 files, 15 hits** (lines). Removing the exclusions changes nothing.
- **world form: 0** in the three-reading sense. The regex matches 1 line: `foundations/linguistic-relativity-indigenous-epistemology/speech-act-theory.md:653`. That line is the book title *Storyworlds Across Media* (Ryan and Thon, 2014) in a citation, and the file exists only on this branch.

### Does main differ?

| ref | commit | universe |
|---|---|---|
| this branch | `0ce0936` | 6 files, 15 hits |
| local `main` = `origin/main` (last fetch 2026-05-29) | `1cb45e2` (2026-05-28) | 6 files, 15 hits (`git grep -c universe origin/main --`). The branch is 5 commits ahead and adds only foundations packets. `git diff origin/main HEAD` on the six files is empty. |
| remote `main` now (`git ls-remote`) | `e9b3bee` (2026-09-14), 12 commits past `1cb45e2` | **5 files, 12 hits**, derived. The GitHub compare shows `examples/the-shawshank-redemption.json` **removed** (moved to `app/public/examples/` in `6c83599`, `e14cdf0`, `c23493e`). `app/public/examples/the-shawshank-redemption.json` still has 3 hits at `e9b3bee`. The other 16 changed files have none. |
| `narrative-first/narrative-context-protocol` main | `9d5b710` (2026-08-17) | `schema/ncp-schema.json` still has the `"universe"` enum (1 line, via the GitHub API) |

## Senses

| group | sense | files | hits | disposition |
|---|---|---:|---:|---|
| **A** | three readings: code | 0 | 0 | — |
| **B** | three readings: specs, docs | 0 | 0 | — |
| **C** | three readings: public pages | 0 | 0 | — |
| **D** | terminal grouping | 0 | 0 | — |
| **E1** | a world a creator makes | 0 | 0 | — |
| **E2** | Dramatica / NCP class "Universe" | 6 | 15 | keep |
| **F** | dated records | 0 | 0 | — |
| **G** | external or generic | 0 | 0 | — |
| | **total** | **6** | **15** | |

Confirmed E2 at every hit. "Universe" is the Dramatica **Class** (one of Universe, Physics, Mind, Psychology) and the root of its method tree. It is `"kind": "class"`, defined as "seeing problems and inequity through the lens of a fixed external state" (`docs/terminology/03.narrative-functions.md:760-762`). It is the parent of Past, Present, Progress and Future (`:890,1254,1368,1448`). In the Shawshank example, "the OS Domain of Universe" means the Overall Story throughline is in the Universe class.

### E2 — file list

| hits | path |
|---:|---|
| 5 | `docs/terminology/03.narrative-functions.md` (760: the class; 890, 1254, 1368, 1448: `parent_methods`) |
| 3 | `examples/the-shawshank-redemption.json` (381: `"narrative_function": "Universe"`; 383, 384: summary and storytelling). Removed on remote main. |
| 3 | `app/public/examples/the-shawshank-redemption.json` (381, 383, 384: the same content, the copy the app serves) |
| 2 | `docs/narrative-context-protocol-schema.md` (456, 680: the `narrative_function` enum) |
| 1 | `schema/ncp-schema.json` (233: enum value `"universe"` of `narrative_function`) |
| 1 | `docs/terminology/10.dramatica-translation.md` (25: the legacy NCP term "External Framing" maps to the Dramatica term "Universe") |

## Outward surfaces

- **The protocol schema**: `schema/ncp-schema.json:233`, enum value `"universe"` of `narrative_function`. It is the machine-readable contract that story files validate against. Its copies downstream: Miadi `packages/ncp-story-studio/assets/ncp-schema.json` and the generated `src/schema/generated.ts` and `generated-terms.ts` (Miadi inventory, group E2), and Miadi `stories/multiverse_3act_2512012121/schema/ncp-schema.json`.
- **Persisted story data**: `"narrative_function": "Universe"` inside story files (`app/public/examples/the-shawshank-redemption.json:381`, and `examples/…:381` on this branch).
- **The web app** (`app/package.json`, name `app`, version `0.0.0`, not published) serves `app/public/examples/`. Remote main adds `app/vercel.json`.
- No npm package, CLI, MCP tool or exported TypeScript type in this repo carries the term. `app/src` has no hits.

## Proposed renames

None. Every hit is Dramatica's class name, which the ruling keeps.

| current | proposed | where | kind | migration |
|---|---|---|---|---|
| enum value `"universe"` | keep | `schema/ncp-schema.json:233`; `docs/narrative-context-protocol-schema.md:456,680` | schema contract | none |
| class `"Universe"` and `parent_methods` `"Universe"` | keep | `docs/terminology/03.narrative-functions.md:760,890,1254,1368,1448` | terminology data | none |
| `"narrative_function": "Universe"`, "OS Domain of Universe" | keep | `examples/the-shawshank-redemption.json:381,383,384`; `app/public/examples/the-shawshank-redemption.json:381,383,384` | example story data | none |
| "External Framing → Universe" | keep | `docs/terminology/10.dramatica-translation.md:25` | legacy-term table | none |

## K'é and Hózhó

### Code sites

None.

### Doc and spec mentions, for William's ruling

- `foundations/decolonization-protocol-extensions/synthesis.md:243` (only on this branch, commit `28ec6ab`, 2026-05-28). It is a worked example in a research packet. "hózhó" is listed under `untranslatable_concepts`: "No NCP narrative function or dynamic captures this", with semantic loss "severe". The packet argues NCP cannot represent the concept, and no program uses it. The same packet mentions Diné or Navajo 4 times. The linguistic-relativity packet mentions them 4 times: `indigenous-epistemology.md` 1, `linguistic-relativity.md` 2, `synthesis.md` 1.

## Keep

- All 15 hits: Dramatica's "Universe" class is an external standard vocabulary (inventory group E2, synthesis D2). It originates upstream in `narrative-first/narrative-context-protocol`, where the terminology commits are authored by `jhull` (for example `c8cc965`, 2025-10-28). This fork mirrors it.
- The citation *Storyworlds Across Media*.

## Order and consumers

1. Nothing to change here, and nothing here blocks another repo. Miadi's `@miadi/ncp-story-studio` copies this schema and keeps its own E2 hits for the same reason.
2. **A new homonym risk.** NCP already uses **"perspective"** for Dramatica's four throughlines:
   - `schema/ncp-schema.json:44` is `subtext.perspectives[]`, with `author_structural_pov` ∈ `i`, `you`, `we`, `they` (`:52-58`).
   - `perspective_id` references are at `:107,112,397`.
   - `docs/terminology/01.perspectives.md` defines the four throughlines as `"kind": "perspective"`.

   Miadi's NCP episode files carry both concepts side by side. `stories/multiverse_3act_2512012121/episodes/s01e01-pilot.ncp.json` has NCP `subtext.perspectives` at line 14 and the three-reading `players[].universe` (`ENGINEER`, `CEREMONY`, `STORY_ENGINE`, `ALL`) at lines 39, 46, 53, 60. Those files are Miadi group E1 and stay. But any new NCP-extended record, and the miatel / ncp-story-studio code that reads both, would hold a three-reading field named `perspective` next to NCP's `perspectives` with a different meaning. The rename would then recreate the homonym that D1 removes. Wherever a record is NCP-shaped, the three-reading field needs a qualified name (`reading_perspective`, `lead_perspective` or `perspective_type`) rather than a bare `perspective` or `perspectives`.
3. If this fork's `main` is brought up to date, the count becomes 5 files, 12 hits. The 3 hits left `examples/`, and the app's copy keeps them.

## Unverified

- Remote main's count (5 files, 12 hits) is derived from the GitHub compare list plus a read of the one changed file that has hits. It was not grepped on a fetched tree, because nothing was fetched.
- Upstream `narrative-first/narrative-context-protocol` was checked only for `schema/ncp-schema.json`. The rest of its tree was not counted.
- Whether the app is deployed from remote main (the `app/vercel.json` added there) and so serves the example file publicly.
- `llms` is a submodule or linked path changed on remote main. `git grep` does not descend into it, and it was not read.
