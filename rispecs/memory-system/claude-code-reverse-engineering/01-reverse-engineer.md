# Reverse-engineering the memory evidence

Observed 2026-10-21. Issue: jgwill/Miadi#844. Normative future behavior lives in [SPEC.md](./SPEC.md) and [02-honcho-integration.spec.md](./02-honcho-integration.spec.md), not in the historical notes.

## R: What the preserved corpus shows

S1 is an immutable Git baseline, not a database export or a record of every preceding conversation.

| Observation | Measured result | What can be learned |
|---|---|---|
| Project directories | 55 memory folders, 29 non-empty, 26 empty | Keep source-directory identity, but do not assume every directory names a distinct project. |
| Files and size | 338 Markdown files, 635,954 bytes | A complete initial file baseline is small enough to inspect and replay deterministically. |
| Indexes | 29 `MEMORY.md` files | Progressive disclosure is useful: a short overview followed by relevant detailed evidence. |
| Other notes | 309 topic files | The index is not the whole memory. Import discovery enumerates all selected files, including notes not linked by an index. |
| Observed type fields | 132 feedback, 143 project, 30 reference, two user, 31 untyped | Corrections, ongoing project context, pointers, and personal preferences need different applicability and review rules. |
| Existing Git coverage | Eight files previously tracked | Earlier Git history exists only where files were already tracked. This baseline cannot reconstruct missing history. |
| Index length | None exceeds 200 lines or 25KB | The local corpus does not demonstrate startup truncation. The size rule comes from S2, not an observed failure here. |
| Exact duplicate content | Zero identical-content groups by SHA-256 | This says nothing about semantic duplicates or contradictory statements. |
| Relative Markdown links | 305 links found, one unresolved local target in a simple scan | Preserve links and report unresolved targets. This was not a full Markdown/wiki-link or semantic link audit. |

The manifest's type measurement is a textual scan, not validated YAML parsing. Twenty-nine of the 31 untyped files are indexes. Samples show both top-level `type` and nested `metadata.type`, so migration needs an explicit normalization policy rather than silently dropping legacy forms.

### Sampled meanings, not a semantic census

The inventory and hash checks cover every file. Detailed reading sampled the home index and a feedback note, the Miadi circle-memory project note, the wheel index, and an infrastructure reference note. This pass does not claim to have adjudicated every assertion in the corpus.

**F4: A correction often includes its reason and application conditions.** The sampled feedback note explains why explicit Git paths matter in a shared home tree. Preserving only a keyword or imperative would discard the conditions that make the correction useful.

**F5: Memory can already name its authority.** A sampled reference points to a canonical runbook elsewhere. Its future projection should preserve that pointer and verify current operations against the runbook, not become a competing runbook.

**F6: Memory records can contain their own revisions.** The sampled Miadi project note records successive changes to the circle-memory integration. Reading an early paragraph as the current architecture would be incorrect. Source history and current applicability are different fields.

These are transferable qualities: concise orientation, preserved rationale, explicit applicability, named sources, and corrections that can revise prior understanding. They do not establish that every note is correct or belongs in shared memory.

## Documented Claude behavior, not locally reproduced

S2 is Anthropic's memory documentation, retrieved 2026-10-21. The installed CLI reports `2.1.306 (Claude Code)`. No isolated startup experiment was performed to verify the loader or the model's decisions.

| Vendor-documented behavior | Consequence for this design |
|---|---|
| Auto memory is model-written learning, separate from maintained `CLAUDE.md`/`AGENTS.md` instructions | Treat imported notes as attributed evidence, not automatically binding policy. |
| Four types are `user`, `feedback`, `project`, `reference` | Retain useful source types, allow unknown types, and separate type from trust. |
| Directory is normally `~/.claude/projects/<project>/memory/`; worktrees/subdirectories of a repository share it | An encoded local path is a source alias, not a portable project ID. |
| Location can be overridden, including with `autoMemoryDirectory` | This baseline covers the requested tree only. It does not prove all custom-location memory was discovered. |
| First 200 lines or 25KB of `MEMORY.md`, whichever comes first, load at startup; topic files are read on demand | Preserve bounded orientation and targeted recall, not a permanent dump of every file into every prompt. |
| Claude decides what is worth remembering and does not save something every session | A file-only synchronizer would continue depending on Claude's selection decisions. |
| Auto memory is machine-local and not automatically shared across machines/cloud environments | Versioning and a shared service are separate capabilities from the loader. |
| Main-session memory is generally not loaded into subagents, apart from documented fork behavior | Cross-runtime and cross-agent continuity need an explicit, testable delivery contract. |

The future system need not imitate Claude's exact byte limit, path encoding, prompts, or private learning algorithm.

## Existing wheel/Honcho integration

### S3: Miadi authorizes a reach

`POST /api/ceremony/[id]/memory` checks `ask_memory`, verifies ceremony read access, and supports ceremony, circle, subject, and mine. It supplies an explicit ceremony allowlist to `wheel().memory.ask`. This is the inspected source behavior, not a new feature of this packet.

### S4: The wheel owns the provider-neutral memory contract

`MemoryScope` names ceremonies, subjects, circles, episodes, and participants. These fields form a union, with exclusions applied last. An empty scope reaches nothing. There is no explicit project selector or file-source ingestion contract in this inspected interface.

`MemorySource` attributes wheel records and marks provider-only material `outside_wheel`. The wheel remains authoritative for its recorded ceremonies, turns, and diary entries. Honcho's interpretation is not a replacement for those records.

### S5: The provider is configured for one workspace per client

`honchoFromEnv` reads a single `HONCHO_WORKSPACE_ID`, defaulting to `medicine-wheel`. `createHonchoClient` binds API paths to that workspace. `sessionsForReach` maps the authorized wheel reach to Honcho sessions.

`askWithin` uses session filters and falls back to search when the server's OpenAPI schema does not advertise dialectic filters. That capability check is cached for five minutes. It is not by itself proof of deployed behavioral isolation.

Search messages returned alongside a dialectic answer are independently retrieved nearby evidence. They are not guaranteed to be an exhaustive citation trace of every inference in the generated answer. A future source-backed claim contract needs to make that distinction explicit.

A file imported directly into a new Honcho session would not automatically become reachable through this ceremony-based route. Source reach and project routing need a designed extension, not merely a batch upload.

### S6/S7: Workspaces already exist

The fork's workspace routes support workspace-scoped operations. Its current source also contains named session scopes with asynchronous membership reconciliation. Neither capability needs to be invented from scratch.

The live read-only MCP health check returned upstream `status: ok`. A complete workspace listing returned nine workspaces on one page, including `medicine-wheel` and `miadisabelle-workspace`. This proves those API reads worked, not that all projects are isolated, that the fork source matches deployment, or that any baseline note is already ingested.

Recommendation: project-to-workspace routing belongs in the integration layer. Evaluate native scopes for within-project subsets only after checking deployment and source/derivation confinement. Workspace names alone are not authorization.

## Source ledger

All local source paths below are accompanied by repository identity. The inspected integration files had no local diff from the cited commits.

| ID | Source and pin | Evidence kind and limits |
|---|---|---|
| S1 | [miadisabelle/home baseline `7efa556859b8953b3eaca07327d38dbc100f042a`](https://github.com/miadisabelle/home/tree/7efa556859b8953b3eaca07327d38dbc100f042a), `memory/claude-code-baseline.json`, `memory/README.md`, `.claude/projects/*/memory/` | All 338 Git blobs verified against SHA-256 and byte length. Sampled semantic reading only. Private access required. |
| S2 | [Anthropic: How Claude remembers your project](https://code.claude.com/docs/en/memory.md), retrieved 2026-10-21; response SHA-256 `880f8371930be20fa8679619c84e2c0da2086d1b5fcd29d48ac7b27c07595a7a`; local CLI 2.1.306 | Vendor documentation, not closed-source implementation inspection. URL is mutable. Relevant claims are recorded above, full response not redistributed. |
| S3 | jgwill/Miadi `108409b3142c5015227121191f9942266a7acc2c`, `app/api/ceremony/[id]/memory/route.ts` | Inspected route, not a deployed end-to-end test. Local checkout `/a/src/Miadi-18`. |
| S4 | jgwill/medicine-wheel `1908cfa993547560b2bd529d1a1aadff0f157cb2`, `src/memory/README.md`, `src/memory/src/index.ts` | Existing provider-neutral scope and source contracts. |
| S5 | Same wheel commit, `src/honcho/README.md`, `src/honcho/src/index.ts` | Existing workspace binding, projection, filtered recall, capability detection. |
| S6 | miadisabelle/mia-honcho `8d34a20093a1d2cce3c8e836a36191f7d5adca9f`, branch `deploy/eury-8133`, `src/routers/workspaces.py`, `src/routers/scopes.py`, `deploy/eury.md` | Workspace/scopes source and deployment notes. Notes are historical, not a current authorization or capability audit. |
| S7 | Read-only Honcho MCP `honcho_health`, `list_workspaces`, 2026-10-21 | Healthy upstream and nine workspace rows, no message ingestion or isolation test. Used the credential-safe relational-workspace-honcho adapter, no credentials recorded. |
| S8 | miadisabelle/home `.pde/2610210822--79ecf11e-1a57-4ce8-9772-c6ab013e0a1f/`, child `2610210828--a6066c8b-fa09-4cc0-926c-6c3eba492d33/` | Original request, follow-up, paired decompositions and schema validation. Decomposition suggestions are interpretations, not new consent gates. |

Open evidence needs: runtime-independent capture instrumentation, deployed project/credential boundaries, actual source-level reasoning traces, correction/retraction behavior, latency/cost measurements, and semantic evaluation across projects. No claim of implemented capability is made for these.
