# Cross-repository survey and rename proposals

Measured 2026-09-22 on gaia after William's rulings (D1 perspective, D3 `domain`, K'é and Hózhó out of
generated ceremony code). **Nothing was renamed or removed in any repository.** Each repository's HEAD and
dirty-file count were recorded before the survey lanes ran and were identical afterwards.

Note added 2026-11-09: the sentence above describes the survey. The renames came after William's go, and the
Status table below records them.

Note added 2026-11-30: jgwill/mia-code#93 is still open for one step, removing the kept aliases in a later
minor. Lane A of that day measured jgwill/mia-code at `2244d8d`: `miaco/` and `rispecs/` have 0 hits for
"universe" (its comment on the issue). What Guillaume's words in the dance of 2026-11-29 add, and the
questions they leave open, are in `../universes-domains-and-the-engineer.md`. Q-D below stays open.

The naming rule for every file here is `../synthesis.md` D1 with **N1**: no bare `perspective` or
`perspectives` key in a shared record. Where a file below proposes a bare key (coaia-narrative's
`perspectives` field), read `perspective_types`.

## Status — 2026-09-22, after William's go

| repository | issue | commits | released | state |
|---|---|---|---|---|
| jgwill/llms-txt | jgwill/llms-txt#41 | `afe5a4f`, `5631428` | guidance synced to /etc/claude-code | done |
| jgwill/etc-claude-code | jgwill/etc-claude-code#18 | `a29264a` | live policy | done (W8 approved by Mia with three corrections) |
| jgwill/workspace | jgwill/workspace#59 | `de5736e`, `d69858c` | — | done except the `three-universe/` paths and extension id (wait on Q-C) |
| avadisabelle/avalangstack | avadisabelle/avalangstack#2 | `269817b`, `ea971f7`, `48e5a7d` | chains 0.2.0, graphs 0.3.0 (as avadisabelle) | done; aliases removed in a later major |
| avadisabelle/coaia-narrative | avadisabelle/coaia-narrative#56 | `b6341c5`, `516599d`, `dc21c19`, `b7d2a08` | 0.17.0 | done; `universes` input removed in 1.0.0 |
| jgwill/src `mcp-structural-thinking/` | jgwill/src#500 | `29de988` on origin main | unpublished | done |
| jgwill/mia-code | jgwill/mia-code#93 | six rename commits, `eea3d06`, `f61e7a0` | mia-code 0.6.0, miawa 0.2.0, mia-co 0.19.1 | done |
| jgwill/medicine-wheel | jgwill/medicine-wheel#143 | `0ea301e`, `76521c7` | app text ships with the next suite release (D4) | done |
| jgwill/Miadi | jgwill/Miadi#676 | 13 commits to `1c783eb3` | @miadi/mcp 1.5.0, @miadi/hooks-core 0.5.1; prod rebuilt on 3335, API gate 72/72 | done; scene → workspace and alias removals stay open (jgwill/Miadi#337) |
| jgwill/medicine-wheel-guillaume | jgwill/medicine-wheel-guillaume#15 | `4163cf6` | **not live**: every Vercel deploy authored by mia@jgwill.com fails since 2026-08-16 (F11) | waiting on Vercel access |
| miadisabelle/mia-code-server | miadisabelle/mia-code-server#7 | — | — | surveyed; waits on Q-A, Q-B |
| miadisabelle/mia-vscode | miadisabelle/mia-vscode#22 | — | — | surveyed; waits on Q-B, Q-C |
| jgwill/coaia-visualizer | — | `72b086a`, `f9b8da7`, `3695943` on main | 1.7.1 on npm and Docker Hub; the Vercel deployment was blocked | added 2026-11-09, it was outside the survey; beat cards read `perspective_types` and the older `universes` |

Decisions taken along the way: D4 no dedicated medicine-wheel suite release for one string; D5 `@miadi/voice`
persona text ships with its next release, and miadi-code keeps its unused ava-lang ranges because the 0.3.0
graphs need `@langchain/langgraph ^1.4.15` (miadi-code pins 0.2.74); `@miadi/hooks-core` took 0.5.1 so its
four siblings' `^0.5.0` ranges reach it.

Open for William: Q-A (server value `story` → `story_engine`?), Q-B (is `lake` a fourth perspective or
Tushell's created world?), Q-C (keep or rename the extension id `mia.three-universe`), and Vercel access for
the portfolio.

Also open for William, added 2026-11-09: **Q-D**, are Tushell, Chimera and Miadi universes a creator makes?
`MULTIVERSE_3ACT_ANALYSIS_251231.md` section V.8 assigns one of those stories to each perspective, and that
assignment does not survive D1, because all three perspectives read any event in any story. The story names are
a separate matter: `coaia-narrative.md` under "Keep" reads those lines as William's creator sense, which is the
sense avadisabelle/coaia-narrative#56 keeps for "universe". The file's own header calls it a scope error and says
not to use it for coaia-narrative decisions, so it settles nothing either way.

## Summary

| repository | file | `universe` files / hits | published surfaces | K'é / Hózhó in code |
|---|---|---|---|---|
| jgwill/Miadi (private) | `miadi.md` | 268 / 2,486; world form 86 / 481; `multiverse` 123 / 432 | `@miadi/code` 0.1.4, `@miadi/hooks-core` 0.5.0, MCP tools, HTTP `/api/live-story-monitor/scene`, `/api/multiverse/*` stubs | a type comment and the "K'é protocol" name in API docs |
| avadisabelle/avalangstack | `avalangstack.md` | 44 / 592, all the three-readings sense | `ava-langgraph-narrative-intelligence` 0.2.1, `ava-langgraph-prompt-decomposition-engine` 0.2.1, `ava-langchain-narrative-tracing` 0.1.11; Redis keys, Langfuse attributes | K1 a comment; K2 a detection term in `value_gate.ts:113` (W1) |
| avadisabelle/coaia-narrative | `coaia-narrative.md` | 43 / 246; world form 21 / 216 | `coaia-narrative` 0.16.2 MCP server, persisted `universes` field, generated `llms-full.txt` | handlers: ceremony assessment, issues, push, story generator, one test (not in the npm tarball) |
| jgwill/src `mcp-structural-thinking/` | `mcp-structural-thinking.md` | 9 / 42 | none (not on npm, no consumers); MCP tool `validate_three_universe` | none |
| jgwill/mia-code | `mia-code.md` | 39 / 184 | `mia-code` 0.5.0 (narrative code not in the tarball), `miawa` 0.1.0 (`miawa ke`), `mia-co` 0.19.0 README, miatel `--universe` flag | `miawa ke` command, a `circle` comment, a miatel placeholder row |
| jgwill/medicine-wheel | `medicine-wheel.md` | 6 / 15 | `@medicine-wheel/app` 0.15.2 display text "Universes" | none |
| avadisabelle/holisticagnostic-narrative-context-protocol | `holisticagnostic-ncp.md` | 6 / 15, all Dramatica's class | keep | none |
| jgwill/llms-txt and jgwill/etc-claude-code | `llms-txt-and-etc-claude-code.md` | 13 / 33 and 2 / 2; `llms-tushell.md` "Three-World Consciousness" | agent guidance on every host; `llms-narrative-beats.txt` also ships inside coaia-narrative | none |
| jgwill/workspace (`/workspace`) | `workspace-root.md` | rispecs 6 files; `TUSHELL.md` | loaded into every `/workspace` session by `CLAUDE.md` | none |
| jgwill/medicine-wheel-guillaume | `medicine-wheel-guillaume.md` | 10, all dated records | the portfolio site guillaume.tushell.com | none in code; K'é in the ceremony mirror records |

## Order across repositories

1. **Guidance prose that names no stored key**: llms-txt (except the lines about the `universes` parameter),
   `/etc/claude-code/llms-tushell.md` together with `/workspace/TUSHELL.md`, `/workspace/rispecs`, Miadi specs
   and docs. Delete the stale "three-universe validation" phrase at llms-txt `llms.txt:135`.
2. **avalangstack**: `ava-langchain-narrative-tracing` 0.1.12 accepting both names, then
   `narrative-intelligence` and the PDE engine 0.2.2 with deprecated aliases.
3. **coaia-narrative** 0.17.0 accepting both keys (old records keep `universes`, the store's preservation
   check requires it), the repo-only handlers with the K'é, SNBH and Hózhó removal, regenerated
   `llms-full.txt`, then the llms-txt lines about the key.
4. **mia-code**: move to the 0.2.x ava-lang packages, rename the unpublished narrative code before the next
   release, accept both on the miatel flag and MCP property, retire `miawa ke`.
5. **mcp-structural-thinking**: rename directly (no consumers).
6. **medicine-wheel**: the display text, with N1 respected.
7. **jgwill/Miadi**: types behind aliases, HTTP and MCP accepting both, persisted keys with a dated
   transition, D3's table, the `@miadi/code` major, the URL redirect, then close jgwill/Miadi#337.
8. **Removals**: aliases and old keys come out in major releases after the transition dates.
9. **Portfolio**: after the guidance renames, so the public page and the agent guidance say the same thing.

## Open questions for William

| code | question | from |
|---|---|---|
| W1 | `value_gate.ts:113` lists "k'é" among words that stop a flow until ceremony context is gathered. It guards against misuse rather than invoking K'é. Keep it as a guard, or remove it? | `avalangstack.md` Q1 |
| W2 | Normalize stored values to `engineer`, `ceremony`, `story_engine` (readers map the `-world` form)? coaia-narrative writes `engineer-world`, miadi-code writes `engineer`. | `coaia-narrative.md` Q1 |
| W3 | coaia-narrative's schema docs describe `universes` as fictional timelines (`alternate_universe`). Drop that text, or give timelines their own field? | `coaia-narrative.md` Q2 |
| W4 | Is coaia-narrative `RELATIONAL_PROTOCOL_MAP.md` a live map (renamed) or a 2025-12-13 record (kept)? | `coaia-narrative.md` Q3 |
| W5 | K'é, SNBH and Hózhó in docs, specs, stories and dated records across the repositories: remove, annotate, or keep as records? | several files, "for William's ruling" sections |
| W6 | mcp-structural-thinking output keys: rename directly or emit both? Its untracked `rispecs/` and `STUDY_REPORT.md`: commit, or leave? | `mcp-structural-thinking.md` Q6, Q7 |
| W7 | "Three-World Consciousness" becomes "Three Perspectives on One Event" or "Three-Perspective Awareness"? | `llms-txt-and-etc-claude-code.md` |
| W8 | `llms-tushell.md:22` and `/workspace/TUSHELL.md:35,45` tie Two-Eyed Seeing to holding the three views. Reword? | R1, two files |
| W9 | `/api/multiverse/*` echo stubs and the `miadi-get-multiverse-state` MCP tool: delete (episode 302's recommendation) or rename? | `miadi.md` |
| W10 | Portfolio entry: O1 a finding in "What Has Been Learned", O2 a principle, O3 a sentence in the chronicles section? | `medicine-wheel-guillaume.md` |
| W11 | Which repository goes first once William says go? | this file |

## Not surveyed

- `/workspace/repos/miadisabelle/mia-code-server/rispecs/three-universe/` (7 specs) and
  `/workspace/repos/miadisabelle/mia-vscode/extensions/mia-three-universe/` (extension id
  `mia.three-universe`). `/workspace/rispecs` points at both.
- `/src/Miadi` checkouts other than `/a/src/Miadi-18`, and other hosts.
