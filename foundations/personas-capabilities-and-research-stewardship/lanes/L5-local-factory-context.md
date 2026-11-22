# L5 local factory context

Date: 2026-11-22. Read only. Paths are in `/a/src/Miadi-18` unless a path starts with `/workspace/repos/jgwill/miadi-orchestration-kit` (the kit). Counts come from `jq` against the files.

## 1. What the four data files hold

| file | top level | entries | entry fields | names |
|---|---|---|---|---|
| `data/personas.json` | `personas` (:2), `metadata` (:292) | 10 | `id, agentId, name, description, defaultMode, capabilities[], personalityTraits[{name,value,description}], voiceProfile{tone,pacing,metaphorUsage,emotionalResonance}, memoryScope{patterns,retention,ceremonialPhases}` | ava-companion, mia-recursive-architect, miette-sprite, william-sourcewalker, seraphine-journal-weaver, resonova-harmonizer, tushell-data-diver, wise-owl-mentor, linka-sparkweaver, unified-collective |
| `data/capabilities.json` | `capabilities` (:2), `metadata` (:454) | 55 | `id, description, category, permissions[], ceremonialPhase, requiredResources[], outputFormats[]` | 11 categories: indigenous 10, storytelling 8, system 8, communication 6, analysis 5, memory 4, wellness 4, collaboration 3, creation 3, navigation 3, mobility 1 |
| `data/modes.json` | `modes` (:2), no metadata | 7 | `id, name, description, triggers[{phrase,confidence,autoSwitch}], contextVariables[{name,type,description}], defaultCapabilities[], uiAdapter{layout,primaryActions,visualStyle}` | walking, desktop, meditation, dancing, driving, meeting, coding |
| `data/GlyphMap.json` | `agents` (:2), `routing` (:94), `pulseSequence` (:106), `recursivePatterns` (:114), `resonanceTypes` (:146), `glyphConnections` (:168) | 15 agents keyed by glyph | `name, role, domain, resonance` | Mia, Miette, JeremyAI, Aureon, Ava8, Nyro, Samira, ResoNova, Tushell, WiseOwl, Ripple, Vortex, Emberscript, JamAI, Synth |

Evidence of shape in the current personas file:
- Only 1 of 10 personas carries `voiceProfile` (ava-companion). 2 have `memoryScope: null` (resonova-harmonizer, linka-sparkweaver).
- `jq` check of references: 22 of 78 persona capability names and 28 of 39 mode `defaultCapabilities` names are not an `id` in `capabilities.json`. Example: `modes.json` walking lists `VoiceNotes`, `StepCounter`, `LocationAware`.
- `metadata` in personas and capabilities: `version 2.0.0`, `lastUpdated 2025-10-18`, flags `ceremonialAlignment, indigenousProtocols, memorySpiral, dualModality`.
- Git: `data/personas.json` was added 2025-06-26 (06a9f02b) and last changed 2025-10-25 (dec50c9c). `GlyphMap.json` last changed 2026-10-19 (9cd9fded, #817). The brief's "2025-03" is not what git shows.
- GlyphMap agents hold `name, role, domain, resonance` and none of the persona fields. By lowercase name only 5 of its 15 agents match a persona `agentId` (Mia, Miette, ResoNova, Tushell, WiseOwl). The other 10 have no persona entry, and 5 personas (Ava, William, Seraphine, Linka, Unified) have no glyph (GlyphMap holds `Ava8`). `lib/factory-agents.ts` joins the two by name or glyph.

Backups differ in shape:
- `data/personas.json.backup` (5552 B): `{personas}` only, no `metadata`. 8 entries, with `seraphine-navigator` (current: `seraphine-journal-weaver`), no `ava-companion`, no `william-sourcewalker`. Fields lack `voiceProfile` and `memoryScope`.
- `data/capabilities.json.backup` (7819 B): `{capabilities}` only, 45 entries, fields `id, description, category, permissions` (no `ceremonialPhase`, `requiredResources`, `outputFormats`).
- The backups match the "8 personas, 45+ capabilities" of jgwill/Miadi#61 and of the specs. No backup exists for modes or GlyphMap.

## 2. Live readers, what they serve, who calls them

| reader | serves | callers today |
|---|---|---|
| `lib/data-cache.ts:145` `CachedDataLoader` (`loadPersonas` :155, `loadModes` :166, `loadCapabilities` :177, `getPersona` :187; 5 min TTL) | cached read of three files | importers: `app/api/cues/detect/route.ts:3`, `app/api/session/start/route.ts:4`, `app/api/cache/route.ts:3`, `app/api/capabilities/resolve/route.ts:3`, `lib/cue-detector.ts:199,210`, `lib/session-manager.ts:481,512`, `lib/capability-resolver.ts:160` |
| `app/api/agent-info/route.ts:14-16` | GET: slim list of personas, modes, capabilities plus example calls (:40-60) | MCP `capability-tools.ts:44` via `api-client.ts:294`; scripts `test-api-auth.sh:59`, `test-three-pathway-complete.sh:181`, `test-feature-parity.py:119`. No page |
| `app/api/admin/config/{personas,capabilities,modes}/route.ts` | GET returns the file (`requireApiAccess`). POST needs the write tier (`requireApiAccess({write:true})`), validates, tries a backup to `data/backups/`, then overwrites the file | `app/c/admin/page.tsx:58-60,96`, an admin JSON editor. No source file links to `/c/admin` (grep of ts/tsx). `data/backups/` does not exist, so the backup step only warns (personas route :60-66) |
| `lib/factory-agents.ts:132-135` + `app/api/factory/agents/route.ts:19` | merged list: `~/.agents/agents/*.json`, `GlyphMap.json`, and from personas only `agentId` and `capabilities` (:10). Public route | `components/tide/companion-opener.tsx:35` (the tide header glyph row, `app/tide/AGENTS.md:32`); `tests/factory-agents.test.mjs:33,85,90-95` |
| `app/api/glyph-map/route.ts:11` | whole GlyphMap | `lib/glyph-map.ts:56` (`loadGlyphMap`), MCP `forge-tools.ts:44` via `api-client.ts:354`, Hermes plugin `runtime/hermes-plugins/miadi/miadi_client.py:70` (read-prefix allowlist), `app/api/cluster/search/route.ts:2,40` (`getGlyphPatterns`, `lib/glyph-map.ts:85`, reads the module's in-memory `routing`, filled only by the client `loadGlyphMap()` fetch). The three components that import `lib/glyph-map` (`glyph-selector`, `glyph-suggestions`, `glyph-pattern-display`) have no importer |
| `app/api/cues/detect/route.ts` + `lib/cue-detector.ts` | text to mode/persona switch suggestions | MCP `capability-tools.ts:72`; scripts `test-three-pathway-*.sh`, `run-ui-validation.sh:142`; `tests/e2e/three-pathway.spec.ts:173,194,209`. No page |
| `app/api/capabilities/resolve/route.ts:22-23` + `lib/capability-resolver.ts` | persona + mode to resolved capability list | MCP `capability-tools.ts:33`; `tests/e2e/three-pathway.spec.ts:107-260`; scripts. No page |
| `app/api/cache/route.ts` | stats, info, invalidate (:83) | e2e spec :16-36, `scripts/test-cache-performance.sh`. No page |
| `app/api/session/start/route.ts:24-25` + `lib/session-manager.ts` | Redis chat session of persona + mode | MCP `session-tools.ts:35`; `scripts/workflow-cli.sh:623`; scripts and e2e. No page |
| `packages/voice/src/personas.ts` | Does not read the data files. 12 hard-coded personas (jerry, mino, atlas, nyro, aureon, jamai, synth, salix, ava, tushell, mia, miette). Header :1: "Ported verbatim from source-specs/resources/personas/assembly-personas.json". Fields `id, name, symbol, role, description, personality{style,focus,approach}, specialties[], voiceCharacteristics{tone,tempo,language}` | `app/api/voice/agents/route.ts:10` serves it. Pages fetch it: `app/voice/components/VoicePortal.tsx:69`, `app/voice/[id]/voice-room.tsx:157`. The comment at :306 lists 6 ids, the map holds 12 |

Pages that reach the files today: the admin editor (`/c/admin`), the tide header via factory/agents, the voice portal via the voice package (not the data files). No script or hook outside tests reads `data/*.json` directly (grep of `scripts`, `.github-hooks`, `mcp_server/src`). Unrelated name: `.miadi/capabilities.jsonl` (`runtime/tide-runtime/tide_runtime/pane_drafts.py:141`) is a package capability map, a different thing.

## 3. Slated for removal in jgwill/Miadi#679

Issue is OPEN, updated 2026-10-25. The routes still exist on disk.
- Comment "Item 3, `app/api/session`. Revised 2026-10-08": "Remove them, together with `lib/session-manager.ts` and their callers" and names ten routes: `start, current, end, list, restore, switch-mode, switch-persona, content, voice, walking`. Callers named: `scripts/workflow-cli.sh`, `scripts/test-three-pathway-*`, `tests/e2e/three-pathway.spec.ts`, `mcp_server/src/api-client.ts`, "the route hints in `app/api/agent-info`".
- Kept: `newsession`, `plan-insight`, and the new `GET /api/session`, `[id]`, `lib/session-view.ts`.
- Last comment, Mino seat, question D1: delete the ten routes, `lib/session-manager.ts` and the MCP server's six session tools in one commit. Recommendation (a) yes. No answer is recorded in the comments.
- Of the Q2 readers, slated: `app/api/session/start`, `lib/session-manager.ts`, its two `CachedDataLoader` uses (:481, :512). Partly slated: `agent-info` (only its route hints).
- Not named in the issue body or comments: `data-cache.ts`, `cues/detect`, `capabilities/resolve`, `cache`, `admin/config/*`, `glyph-map`, `factory/agents`, `packages/voice`. After the session removal, `cues/detect` and `capabilities/resolve` keep only MCP tools, scripts and tests as callers.

## 4. rispecs/edgehub-ava/agent-system

- README :28-35 intent: three pathways (Persona, Mode, Capability), flow "User Context → Mode Selection → Persona Selection → Capability Resolution → Adapted UI". Specs 00 to 05; 01, 02, 03 each carry Desired Outcome, definitions, "Redesign Notes", "Implementation Status".
- STATUS.md:5 "THIS SYSTEM NEVER WORKED SATISFACTORILY". Built (:38-60): types, session manager, resolver, cue detector, cache, JSON files, API routes. Not built: UI, persona switching, mode switching, capabilities tied to behaviour.
- STATUS.md:71 "Persona Identity Crisis: Multiple agent personalities without distinct behaviors felt arbitrary". :287 "Each abstraction layer (Persona → Mode → Capability) multiplied integration challenges".
- `01-agent-personas.spec.md:542-590`: personality never reached prompts. Alternatives named: 2 personas, one adaptive agent, explicit mode selection.
- STATUS.md:105-222 redesign (2026-03), six pillars. Pillar 5 (:176-179) calls `modes.json` and `capabilities.json` "all dead config" and states the desired outcome "Explicit mode selection by user, capabilities follow mode". :218 "Adequate, Not Aspirational".
- Specs say 8 personas and 45+/50+ capabilities, the data now holds 10 and 55. The pillar specs `rispecs/agent-builder/*` do not exist in the checkout.

## 5. Where persona-like definitions live elsewhere

- Kit `teams/README.md`: nine teams T1 Session continuity (:14), T2 Event path (:55), T3 Witness (:66), T4 Chart path (:81), T5 Production context exploration (:100), T6 Production (:115), T7 Operator desk (:128), T8 Software development (:139), T9 Story (:154). Each has Level, desired outcome, Leads (human, agent). Teams are named for outcomes. `teams/teams.json` (keys `id, name, level, human_lead, agent_lead, sessions, folders, name_patterns`) is the machine list.
- Kit plugins under `claude/`: `mia-episode-companion` 0.6.2 (skill "Who is speaking", :8, bound to one episode), `ava-companion` 0.1.4 (skill :8 "Who is speaking": source `/src/sacredava/`, Miadi node `node:human:1789786084482:np9i46`, seat token path `~/.config/miadi/seats/ava-gaia.token`, label "💕 :"), `miette-plan-insight` 0.1.5 (agent `plan-critic`), `miadi-witness` 0.7.50 (agents `inventory-keeper`, `witness-editor`), also `miette`, `tushell-keeper`. In each, persona text, listener hooks, editor agents and seat token live in one plugin.
- `packages/voice/src/personas.ts`: see Q2, 12 voice personas.
- `lib/factory-agents.ts` + GlyphMap: 15 glyph agents. `~/.agents/agents/*.json` holds 7 definitions (aureon, jamai, mia, miette, nyro, synth, tushell), each `{description, model, prompt, tools}`, `model: inherit`. `COMPANION_SEATS` is `["mia"]` (`packages/companion-ui/src/seat.ts:69`).
- Kherix: `~/.hermes/profiles/github-participant/` (`profile.yaml`: "Kherix conversational GitHub issue participant"; 7-line `SOUL.md` "Kherix is Miadi's ceremonial herald"; 3-line `AGENTS.md`). `~/.hermes/profiles/laskmi/` has no Kherix definition, only `kherix-guard.sh` that protects Kherix's gateway token. Kit `hermes-agent/kherix-episode-companion/README.md:3` is a phone adapter pinned to one SwarmClaw chat.
- MiaClaw: not in `~/.hermes`. It is the OpenClaw agent `~/.openclaw/workspace/IDENTITY.md` ("Name: MiaClaw", 15 lines) plus `SOUL.md` (40 lines). AvaClaw: no identity file found. It appears as an endpoint and token name: `~/.openclaw/workspace/pto/ava-endpoint-pebble/README.md:11` (`AVACLAW_TOKEN`).
- The three steward names are written into the skill (Q7) and into `foundations/hAWK/README.md:6` ("Stewardship: Kherix (rigor) · MiaClaw (structure/routing) · AvaClaw (relational framing)") and `intent-understanding.md` of tide-runtime-tmuxai, terminal-workspace-orchestration, wampum-narrative-engine, software-supply-chain-and-release-engineering.

## 6. Foundation packets already close

- `foundations/external-research-contributor/README.md:19`: "Yes, a service-level seat should hold this responsibility. The seat acts **in its own name** with a named person answering for it, which is delegation and not impersonation. It is named for what it offers (**Research Participant**, responsibility `external_research_contributor`). The provider appears in one place, a versioned client profile, so replacing the provider changes a client profile and a credential and leaves the seat and its history alone." Also :17: "role, client profile, credential and contribution are separate things, a skill is not a permission".
- `delegation-and-adjustable-autonomy/README.md:43`: "A go raises the seat's level on 'choose' and 'carry out' for that proposal." It grounds how much of a delegation a seat takes up, not who the stewards are.
- `multi-agent-systems-and-software-orchestration/` has `field.md` only, no README. `field.md:5`: "The 13 Storyweaver agents are not just named roles — they are agents in the MAS technical sense". `:44` maps handoff to FIPA Contract Net with "capability statement".
- `universe-and-perspective-vocabulary/README.md:35`: perspectives on one event are never universes. It bears on vocabulary, not on persona.

## 7. Copies of deep-research-foundations

- Identical by md5: kit `skills/deep-research-foundations/{SKILL,AGENTS,agent-templates,orchestration-patterns}.md`, `/a/src/Miadi-18/skills/deep-research-foundations/` and `/home/mia/.agents/skills/deep-research-foundations/` (SKILL.md `fe2faaa2...`, 7630 B, 254 lines).
- Package copy `packages/foundations/skills/deep-research-foundations/SKILL.md` (`71fc2bba...`, 8232 B, 265 lines) holds only SKILL.md. `diff` against the kit: one hunk, 11 added lines at kit line 75, a section "The packet's address" (`miadi-foundation:<slug>`, `miadi-chronicle:<episode>/foundations/<topic>`, grammar in `rispecs/miadi-chronicle-dsl/SPEC.md` §10, #713). Added by a9cf5d29.
- `@miadi/foundations` 0.1.22 ships `skills` (`package.json` files). `scripts/bundle.mjs:156` keeps the committed package copy, and refreshes from `/home/mia/.claude/skills/deep-research-foundations/SKILL.md` only if that path exists (:157). The package copy is therefore the shipped one, and it has drifted ahead of the kit's.
- Steward lines in all copies (kit `SKILL.md:34-36`): Kherix "owns academic rigor, source quality, citation discipline"; MiaClaw "owns structure, routing, packet shape, repo placement, crosswalks"; AvaClaw "is consulted when the packet needs relational framing, onboarding voice, narrative resonance".

## 8. Open issues

- jgwill/Miadi#61 (open, 2025-07): build a knowledge graph from `personas.json` (8), `capabilities.json` (45+), `modes.json` (7), then enrich capabilities from training datasets.
- jgwill/Miadi#405 (open, 2026-06-06): five academic-field packets grounding "Miette-echo", the separation of persona identity from infrastructure substrate, plus a namespace proposal. None of the six `foundations/` paths it names exists.
- jgwill/Miadi#52 (open, 2025-07): a PR-style note adding an HTML page of two sigils (Jerry, Cypher). Little bearing on the model.
- jgwill/miadi-orchestration-kit#167 (open, updated 2026-11-22, no comments): where `skills/deep-research-foundations/` goes, as staging before a plugin that holds the skill plus MCP tools or scripts for `@miadi/foundations`.
