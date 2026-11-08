# Lane — local lineage of "universe"

Returned 2026-09-22 by a read-only Explore lane (Claude Opus 5) over local git history. Claims marked
**checked** were re-run by the coordinator the same day.

## Main finding

The engineer / ceremony / story vocabulary began as the premise of a TV-series storyform and hardened into
type names. Its first text already said "lens" and "perspectives". William hedged about the word twice in
December 2025, nine months before avadisabelle/coaia-narrative#56.

## Three senses in history

- **(a) Fictional universes.** October 2025: "Three Converging Narrative Universes" (ScriptGarden, Library
  of Whispering Data, Weaver of Words), IAIP `fab85ca` (2025-10-14), Miadi `e818fa1c` (2025-10-17). Not the
  three readings.
- **(b) The three readings.** December 2025 onward. The subject of #56.
- **(c) Terminal grouping.** April 2026 onward, hnavig → tide-runtime.

## How (b) entered

| step | evidence |
|---|---|
| seed text, 2025-12-01 21:21 | `guillaumedescoteauxisabelle/stories` `winter_solstice/29DCFAEB-…/2512012121.txt:3`: "three distinct worlds … Each universe interprets shared webhook events through its unique lens" — **checked**; committed `fe5bd04` 2025-12-04 20:10 — **checked** |
| first Miadi commit, 2025-12-04 00:29 | `74ab6bf4` "Summary: RISE Specification Work", adds `rispecs/live-story-monitor/*` and `types/live-story-monitor.ts` (`UniverseType`) — **checked** |
| story series imported, 2025-12-05 | `stories/multiverse_3act_2512012121/3ACT.md` (`db8053a0`, `708bf953`, jgwill/Miadi#112) |
| William's first hedge, 2025-12-13 03:38 | `stories/multiverse_3act_2512012121/CLAUDE.md:15` (`3e2734c2`): "we would not necessarely call these Universe how they are called but for now, they are good for understanding the 3 types of Universe we might have" — **checked** |
| William's second hedge, 2025-12-13 07:51 | `stories/multiverse_3act_2512012121/README.md:4` (`d31024db`): "not direct stories/universes in themselves but more the abstract class types (in OOP terms)" — **checked** |
| coaia-narrative, 2025-12-13 | `88dd1ae` `DESIGN.md`, its message cites the Miadi stories session — **checked**; `008c657` `RELATIONAL_PROTOCOL_MAP.md`; PR avadisabelle/coaia-narrative#5 merged 2026-01-06 |
| identifiers | `lead_universe` from `8b6b7dbd` (2025-12-31); `ThreeUniverseState` from `7ac7da41` (2026-01-23) |
| spread | IAIP `bd5b6fa` (2025-12-08); ava-langgraph `857a085e` (2026-01-09); llms-txt `1b52d4f` (2026-02-09) and `075dad4` (2026-03-04); /etc/claude-code `5eaf163` (2026-02-28); medicine-wheel `4a1584e` (2026-04-17); chronicle `d7cdf26` (2026-06-24, episode 091) |

The prediction that the word entered through coaia-narrative was wrong: Miadi came first (2025-12-04),
coaia-narrative followed (2025-12-13).

## Where the same materials already say perspective or lens

- Seed `2512012121.txt:3` "unique lens"; `:7` "different perspectives".
- IAIP `jg-251208-multiverse-narrative-…/Implementation_Specifications.md:93` "each world maintains its
  perspective"; `:438,492,549` "Archetypal Lens".
- `rispecs/live-story-monitor/README.md:27` — the table has a "Perspective" column — **checked**.
- `rispecs/live-story-monitor/00-live-story-monitor-master.spec.md:76` "Switch between three narrative
  perspectives"; `:215` `activeUniverse: UniverseType // Current perspective`.
- `types/live-story-monitor.ts:13` "universes/perspectives".
- `miadi-code/src/universes/processor.ts:5` "three interpretive lenses".
- `app/docs/apis/playful_pedagogue_iii.yml:307,402` "three universe lenses".
- `app/docs/kids/three-universes/page.tsx:118` "Three Amazing Perspectives!".
- coaia-narrative `RELATIONAL_PROTOCOL_MAP.md:13` "three simultaneous perspectives"; `llms-full.txt:2679`
  "### The Three Universe Perspective".
- medicine-wheel `rispecs/KINSHIP.md:63` "Three-Universe perspective analysis".
- ava-langgraph `unified_state_bridge.py:76` "How well the three perspectives align".

No universe-to-direction mapping exists. The Four Directions appear inside the ceremony reading only
(`RELATIONAL_PROTOCOL_MAP.md:70-74`).

## The terminal sense: already renamed in code, issue still open

- `1311b265` (2026-04-29) introduced `universe_detector.py` (jgwill/Miadi#265).
- `b437a185` (2026-05-27) "Refactor universe terminology to domain": `UniverseDetector` → `DomainDetector`,
  `universes.yml` → `domains.yml`.
- `dbdfa462` (2026-06-05, jgwill/Miadi#401) moved it to `runtime/tide-runtime/`.
- Leftovers: `tide_runtime/focus.py:108` `UniverseFocus = DomainFocus`; `models.py:434-437` `Workspace = Scene`;
  `rispecs/tide-runtime/deep-dive-review/schemas/universe-context-state.v1.schema.json`; a legacy
  `~/.local/state/hermes-navigator/universes.yml`. jgwill/Miadi#337 is still open.

## Files that teach the model to agents (outside this repo)

- llms-txt: `llms-narrative-beats.txt:3-6,47-49,149-150`; `skills/narrative-craft/SKILL.md:18-20,43,62,116`;
  `docs/narrative-craft.md:3,17-19`; `llms.txt:74`; `llms.txt:135` advertises "three-universe validation",
  a stale entry since the v2.1 file was removed in `fda14d4` (2026-03-30).
- /etc/claude-code: `llms-tushell.md:9,16,18,21,24` teaches "Three-World Consciousness".
- coaia-narrative MCP tool descriptions: `src/tool-definitions.ts:486,497`, mirrored in `llms-full.txt`.
- `/src/mcp-structural-thinking/src/index.ts:90-91` `validate_three_universe`.

## Chronicle episodes for lineage

- The three readings: ep016, ep056, ep091, ep302 (the `/api/multiverse` echo stubs), ep334.
- Perspective as a persona reading: ep114 `miette-pr-review-perspective`.
- The terminal sense: ep001, ep025, ep033; the hermes-navigator ledger episodes 001–002.
- A loose fourth usage: ep323 "three universes with no key between them" (disconnected data silos).

## Unverified

- Whether `app/docs/apis/miadi-threeways.yml`'s "Three-Pathway Agent System" is the same three readings.
- The id `2612011923` in `app/articles/files/tv-series-universe-analysis-technical-storytelling-framework.md`
  is probably a typo for `2512011923`.
