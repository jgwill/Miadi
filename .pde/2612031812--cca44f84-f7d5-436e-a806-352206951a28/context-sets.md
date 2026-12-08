# Context sets for the Orpheus episode companion

Written 2026-12-03 for the room `2612031812--cca44f84`. Paths were listed, not read: a follow-up prompt names the column it needs and the agent reads only that column. `kit` is jgwill/miadi-orchestration-kit. Every path was seen on disk or on the named branch during this session.

## The five columns

| CS-A · Companion (top centre) | CS-B · Diagrams (bottom centre) | CS-C · Music studio (left) | CS-D · Story and cinema (right) | CS-E · Ceremony and room |
|---|---|---|---|---|
| kit `claude/mia-episode-companion/README.md` | kit `claude/miadi-stateloom/README.md` | jgwill/eury `apps/studio/app/page.tsx` | jgwill/Miadi `app/ncp/` (desk, studio, terminology) | miadi-chronicle://587 `synopsis.md` |
| kit `claude/mia-episode-companion/phone-capture/public/index.html` | kit `claude/miadi-stateloom/.mcp.json` | jgwill/eury `apps/studio/components/` (RecorderBar, Player, AbcView, Songbird, Songwriting, Clips, Chords, Episodes) | jgwill/Miadi `packages/ncp-story-studio` | miadi-chronicle://587 `chapter-02-the-interpretation-layer-script.md` |
| kit `claude/mia-episode-companion/skills/mia-episode-companion/SKILL.md` | kit `claude/miadi-stateloom/skills/` and `commands/` | jgwill/eury `apps/studio/lib/` (studio, takes, episodes, gate) | avadisabelle/holisticagnostic-narrative-context-protocol `app/src/pages/` | miadi-chronicle://587 `diagrams/interpretation-layer.sys.md` |
| kit `claude/mia-episode-companion/scripts/mia-listen.mjs` | jgwill/smcraft `bridge-canvas/` | jgwill/Miadi `packages/songbird`, `songbird-ui` | jgwill/Miadi `rispecs/ncp/`, `rispecs/storytelling`, `rispecs/live-story-monitor` | jgwill/Miadi `rispecs/ceremony-threshold/` (on `origin/main`, #1184) |
| kit `rispecs/mia-episode-companion/SPEC.md` and `reply-to-a-take.sqdf.json` | jgwill/smcraft `web/src/app/page.tsx` | jgwill/Miadi `packages/capture`, `capture-ui`, `capture-service`, `episode-capture` | kit `claude/miadi-film/README.md`, `skills/`, `commands/` | jgwill/Miadi `rispecs/ceremony/`, `rispecs/scenario-participation/` |
| kit `hermes-agent/kherix-episode-companion/public/` and `README.md` | jgwill/smcraft `rispecs/83-stage-and-marks.spec.md`, `84-talking-on-the-canvas.spec.md` | jgwill/Miadi `packages/ava8*`, `jeremyai`, `musical-composition`, `musical-composition-to-episode` | jgwill/Miadi `packages/passages`, `story-format`, `wampum-ui`, `ncp-wampum-bridge` | kit `teams/teams.json`, `teams/README.md` (T1 to T9) |
| jgwill/Miadi `app/chronicle/[episode]/companion/page.tsx` | jgwill/Miadi `rispecs/stateloom-stage-embed/SPEC.md` | jgwill/Miadi `packages/movement-conductor`, `termux-motion`, `osc` | jgwill/Miadi `app/shoot/[episode]/`, `app/screenwalks/`, `app/chronicle/books/` | kit branch `origin/feat/team-definitions-261120` (T10 Embodied Performance & Capture) |
| jgwill/Miadi `app/chronicle/components/RoomCompanion.tsx`, `EpisodeCompanion.tsx` | jgwill/Miadi `app/chronicle/components/EpisodeDiagrams.tsx` | miadisabelle/gmtermux `web/pixel/`, `web/movement/`, `web/lib/songbird-take-card.js` | jgwill/Miadi `rispecs/screenwalk-entry-door/` | miadisabelle/workspace `.pde/2612031030--0a83c925…/` (mails uid 322 and 327) |
| jgwill/Miadi `packages/companion-ui` | kit branch `origin/claude/diagram-agent-control-annotation-zoworq` (stateloom 0.2.1) | miadisabelle/jamai-core `mcp/jamai-mcp` (11 tools), `listen/` | jgwill/eury `rispecs/film-music-commission/` | jgwill/Miadi `packages/connector/README.md`, `src/tools.ts` (the connector Jerry's D5 names) |
| kit branch `origin/claude/orpheus-companion-specs-g7tg4b` `rispecs/orpheus-episode-companion/` | kit branch `…specs-g7tg4b` `rispecs/orpheus-episode-companion/*.erdf.json`, `*.sysdf.json` | jgwill/Miadi#1136 `packages/movement-interpretation` (branch `…specs-g7tg4b`) | jgwill/eury branch `…specs-g7tg4b` `rispecs/lan-capture-companion/composition-to-film.erd.mmd` | this room's `input-prompt.md` (Jerry's page as read from the screenshots) |

## What each column is for

| code | pane of the interface | question a follow-up prompt answers with it |
|---|---|---|
| CS-A | Companion: recorder, feed, references of the episode | What does the Mia episode companion do today that Orpheus keeps unchanged? |
| CS-B | Diagrams: state machine, entity-relationship, sequence | How does a pane embed the stateloom canvas and let the agent walk a drawing? |
| CS-C | Music studio: takes, ABC, Songbird, movement, JamAI tools | Which studio panels already exist as packages, and which only in the eury studio or gmtermux? |
| CS-D | Story and cinema: NCP studio, film plugin, screenwalks, books | What does the NCP studio show, and what does the film plugin prepare on the desktop? |
| CS-E | The room itself: ceremony type, threshold, the session's seat | Which ceremony is this session born in, and what does Jerry's page ask of the factory? |

## Not found (searched, absent on disk)

- A specification of a portal or shell with panes for the companion, on any branch. The interface design in this room is the first.
- Jerry's plan for the JamAI door, `jamai-connector`, or the G.Music Accounts (Authentik) phase 1 in any repository this session can reach. They are on Eury and in his NotebookLM notebook. The session knows them only from the sixteen screenshots.
- A specification or package for the end-of-day short film of pull requests and issues. The nearest relatives are `app/screenwalks/`, `packages/passages` and the kit's `claude/miadi-film/`.
- A drum gesture anywhere as a specification. It is named once, as a possibility, in mail uid 327.
