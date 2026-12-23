# The factory's charts: one contract, every store

> Kin: `factory-charts.kin.md` · Status: `STATUS.md` · Written 2026-12-14 in Episode 595 (miadi-chronicle://595)
> Intention: `intention:71d4f20b-7c50-4eba-bcd3-5eb50c1cc1c3`, a child of `intention:04d4bb14-975a-49cd-a166-cde8069019b1`
> First part, done 2026-12-19: jgwill/medicine-wheel#206 (the wheel's chart document)

The factory keeps structural tension charts in four places. A person reads them on Asterion, the
wheel, the connector or a checkout's `.coaia/` file. This specification says what each place keeps
of a chart's **steward** and its **Missions**, where those words live in each, and how Asterion moves
into jgwill/Miadi without bringing a third chart model.

## Intent

The request, 2026-12-14:

> given that we have planned to absorb Asterion, which obviously what you worked on. There's a bridge
> in between that prototype and the factory's repository. And knowing that Asterion is implementing
> some form of structural tension chart, and the factory is also implementing some of them, there
> might be some recommendation that you could leave as a brief for the next agent in the most relevant
> place

Wherever a person or an agent reads a chart in the factory, they see who holds it, which Mission is
working on it now and which Missions ended, and how. Every store keeps these where stc contract
version 2 (`@medicine-wheel/ontology-core` 0.32.0, `stc-contract`) puts them, and checks them with the
contract. Asterion arrives in jgwill/Miadi with the contract's records as its chart model.

## Desired state

1. **One set of words** for the people and agents around a chart (§ The words), the same in every store.
2. **Every store keeps them where the contract does**: `metadata.steward`, `metadata.coStewards`,
   `metadata.mission`, `metadata.missionHistory` on the chart entity, or a field its mapper turns into
   exactly those keys (§ Where each store keeps them).
3. **One Mission is one record id everywhere.** A Mission is a factory request (`run_request:<uuid>`
   or `work_proposal:<uuid>`), so the contract's check that no Mission sits on two charts holds across
   stores, not only inside one.
4. **The factory begins and ends Missions. Stores keep them and refuse a second live one** (§ Rules).
5. **Asterion's chart pages, and the jgwill/Miadi routes they become, show the steward beside the
   keeper, the live Mission and the ended ones**, and the connector's intentions appear there,
   private to Miadi's write tier.

## Current reality (2026-12-14)

| store | where | reads charts through | steward | Missions |
|---|---|---|---|---|
| coaia-narrative chart memories | `.jsonl` files in checkouts (`.coaia/`), episodes, `~/workspace/.mino/coaia/` | `coaia-narrative/contract` 0.29.0, which re-exports the contract | kept if present (the file is the record) | kept if present. No coaia-narrative tool writes either |
| the wheel's chart document | `charts.jsonl` under `MW_DATA_DIR`, `/api/charts`, the MCP structural tension tools, the ilex chronicle wheel (0.34.0) | `stc-wheel.ts` maps its snake_case `WheelChart` to the contract's records | kept since 0.34.0 as `steward` and `co_stewards`, set with the MCP tool `set_chart_steward`. A save that does not name them keeps them | kept since 0.34.0 as `mission` and `mission_history`. `begin_mission` and `end_mission` write them, `POST /api/charts` answers a second live Mission with 409, and an ended one is never overwritten (jgwill/medicine-wheel#206) |
| Asterion | Neon `asterion.tensions`, projected from registered chart memories by `app/lib/asterion/coaia-projection.mjs` (mapper version 9) | `coaia-narrative/contract` ^0.21.0, older than contract version 2 | **dropped**: the mapper copies only the metadata fields it names. Its own `tensions.accountable_user_id` points at an Asterion user | **dropped** |
| the connector's intentions | the connector ledger (`/srv/miadi/connector`), `record_intention`, `read_intention`, `revise_intention` | `@medicine-wheel/ontology-core/stc-contract` 0.32.0 | written on the stored chart (`metadata.steward`, the person who recorded it) | derived when read: the requests that name the intention (`intention_id`) are put on the chart by `chartWithMissions`, live one first, ended ones oldest first. Steps can be marked done since connector 0.1.58 |

Two neighbours of the steward already exist in Asterion and are different things:

- **`projects.metadata.seat`** (D5, 2026-10-20, chart-path skill) names the **keeper**: the agent
  that writes a project's chart memory, and the one a steer from a chart page reaches.
- **`tensions.accountable_user_id`** names an Asterion user. Asterion's sign-in goes when it moves
  into jgwill/Miadi (chart-path skill, "Where Asterion goes"), so this column will have nobody to
  point to.

jgwill/Miadi's own `/stc-monitor` reads flat `STCISSUE.md` and `.coaia/*.jsonl`. `config/stc-workspaces.json`
holds checkouts and `config/stc-steering.json` holds seats, and the page names Asterion as its
successor (jgwill/Miadi#679 point 14). Asterion depends on `@medicine-wheel/*` ^0.17.4. jgwill/Miadi is
on ^0.32.0.

## The words

| word | is | lives in the contract at | is not |
|---|---|---|---|
| **steward** | the person who holds the chart and answers for it: a Miadi person id and a name | `metadata.steward` (`StewardRecord`: `personId`, `name`, `since`) | the agent that writes the file |
| **co-steward** | a person who holds it with the steward | `metadata.coStewards` | |
| **keeper** | the agent that writes a chart memory and is reached by a steer (Asterion's seat, D5) | not in the contract. A project's `metadata.seat` in Asterion | the steward. A keeper writes, a steward holds |
| **Mission** | one attempt to carry out the chart, started by a factory request a person approved | `metadata.mission` while live (`MissionRecord`: `missionId`, `startedAt`, `startedBy`, `run`, `session`), then `metadata.missionHistory`, oldest first, with `endedAt`, `endedBy`, `ending` (`closed` or `declined`), `endNote` | a session. A Mission names its session |
| **intention** | what people want carried out together, recorded in the connector as a chart with a steward | a chart whose `metadata.source.system` is `miadi-connector` | every chart. An intention is a chart, and a chart is not always an intention |
| **chart memory** | one coaia-narrative `.jsonl` file of charts | | a project |
| **project** | Asterion's unit: one key, one or more chart memories, public or private | | a repository |

Repository, checkout and workspace keep the meanings the chart-path skill gives them.

## Where each store keeps them

| store | steward and co-stewards | live Mission and history | its check |
|---|---|---|---|
| chart records (the contract) | `metadata.steward`, `metadata.coStewards` | `metadata.mission`, `metadata.missionHistory` | `checkChartStore` (calls `missionProblems`) |
| the wheel's document | `steward`, `co_stewards` in the wheel's snake_case, mapped by `stc-wheel.ts` to the contract's keys, as `delayed_resolution` is | `mission`, `mission_history`, mapped the same way | `/api/charts` answers `409` when `beginMission` or `endMission` refuses |
| Asterion | `tensions.metadata.steward`, `tensions.metadata.coStewards`, copied from the chart entity's metadata as the records hold them. `metadata` is `jsonb`, so no migration is needed | `tensions.metadata.mission`, `tensions.metadata.missionHistory` | the mapper refuses nothing and reports `missionProblems` per chart in its pass |
| the connector | `metadata.steward` on the stored chart | derived when read from the requests that name the intention | `chartProblems` before any version is written |

## Rules

1. **No store invents a parallel field.** A store keeps the contract's keys, or a field its mapper
   turns into them and back without loss. `accountable_user_id` and `metadata.medicineWheel.steward` are
   what this rule forbids for new work (decision FD1 settles the existing column).
2. **A Mission id is a factory record id.** Only the factory issues one, when a person approves a
   request that names an intention. A store never makes up a Mission id.
3. **The factory begins and ends a Mission. A store keeps what it is given.** A store that accepts
   writes (the wheel) refuses a second live Mission and an end with none live, with the contract's own
   refusal. Asterion writes nothing to a chart memory (chart-path skill: the sync would overwrite it,
   and the memory belongs to its keeper), so it only shows Missions.
4. **Steward, keeper and a Mission's session are three fields.** A page that shows one shows it under
   its own name: "Held by" (steward), "Kept by" (keeper), "Mission" (with its session).
5. **Read through `@medicine-wheel/ontology-core/stc-contract`.** jgwill/Miadi consumes the wheel and
   never the reverse (skill `medicine-wheel-upstream-delivery`). `coaia-narrative/contract` re-exports
   the same functions for coaia-narrative's own consumers. A package moving into jgwill/Miadi, such as
   Asterion's mapper, imports from the wheel.
6. **Shared code moves into the wheel.** If Asterion and the connector need the same chart code (for
   example, turning a request into a `MissionRecord`), it goes into `ontology-core` and both import it.

## Creative advancement scenarios

**A person reads a chart on Asterion.** Guillaume opens a chart of Episode 60's memory on
`/tensions/<id>`. The page says *Held by Guillaume*, *Kept by Mia (coaia-ep060)*, and *Mission
run_request:… since 2026-12-15, session …*. Below it are two ended Missions, one declined and one
closed, each with who ended it and when. The same chart read from the wheel or from the file shows
the same three facts.

**An agent tries a second Mission.** An agent working through the wheel's MCP begins a Mission on a
chart that already has one live. The wheel answers `409` with the live Mission's id and stores
nothing. The agent reads that Mission's state with `mission_status` instead.

**A steward follows an intention.** Guillaume records an intention and approves a run that names it.
`read_intention` shows the Mission live. When the run's final report is approved, the Mission moves to
the history as `closed`. Guillaume marks the steps it finished done (`completed_steps`) and writes what
they changed into the current reality. The intention's chart appears on Asterion's private project of
intentions with the same Mission history.

## Path

Each step is an action step of the intention, and a Mission carries out one or two at a time. The
intention has at most one live Mission.

| step | result | where | waits on |
|---|---|---|---|
| 1 | this specification and the chart-path skill name the fields in every store | jgwill/Miadi `rispecs/factory-charts/`, jgwill/miadi-orchestration-kit `skills/chart-path/` | nothing |
| 2 | the wheel's chart document keeps them, refuses a second live Mission, its MCP tools begin and end one, the suite released and the ilex wheel upgraded | jgwill/medicine-wheel#206 | done 2026-12-19, suite 0.34.0 |
| 3 | Asterion's mapper (version 10) reads the contract from the wheel, keeps the steward and the Missions in `tensions.metadata`, and the chart page shows *Held by* and the Missions beside *Kept by* | miadisabelle/asterion | nothing |
| 4 | the connector's intentions reach Asterion as one private project, with their Missions | the connector and Asterion's ingest door | FD2 |
| 5 | Asterion moves into jgwill/Miadi with the contract's records as its chart model, and `/stc-monitor`'s successor reads charts through the contract | jgwill/Miadi `packages/`, `app/` | FD3, and miadisabelle/asterion#19 |

The first Mission carries out steps 2 and 3. They need no decision, and between them they put the
steward and the Missions in front of a person on Asterion and in every reader of the wheel.

## Decisions held

| code | decision | keeper | recommendation |
|---|---|---|---|
| FD1 | What `tensions.accountable_user_id` becomes | Guillaume | Retire it when Asterion's sign-in goes. Until then the page shows `metadata.steward` and leaves the column as it is |
| FD2 | Who sees intentions on Asterion | Guillaume | One project, `factory-intentions`, registered `--private`. Asterion's private projects are shown to signed-in writers, and intentions are read at Miadi's write tier. After absorption both are Miadi's write tier. Before it, the two sets of people may differ, so this step waits. Applied as recommended on 2026-12-22 (STATUS, step 4): Asterion's sign-in already grants writing only to Miadi's write tier, so the two sets are the same today |
| FD3 | D9 of miadisabelle/asterion#19: whether `@miadi/asterion` stays the contract package | Guillaume | It keeps Asterion's own row types (layers, threads, events) and takes its chart content types from `@medicine-wheel/ontology-core/stc-contract`, so the factory has one chart model |
| FD4 | Whether a steer from a chart page becomes a factory request that names the chart's intention | Guillaume, with the witness seat that took D5 to D7 | Yes, after absorption. Today a steer starts `claude -p` in the keeper's folder, and a Mission starts through the factory runner. Two doors for one act. A request is approved, recorded and becomes the chart's Mission |

## What building this showed about the system

Found while writing this specification and its intention, 2026-12-14:

| code | observed | state |
|---|---|---|
| FO1 | `revise_intention` took action steps only as text, and every version wrote each step not done, so no intention could advance | fixed in connector 0.1.58 (jgwill/Miadi#1292): `completed_steps` |
| FO2 | coaia-narrative 0.28.0 re-exported `STC_CONTRACT_VERSION` 2 without its readers, so a consumer of `coaia-narrative/contract` could not read a steward or a Mission | fixed in coaia-narrative 0.28.1 (avadisabelle/coaia-narrative#62) |
| FO3 | `record_intention` and `read_intention` return the chart twice, parsed and as `records`, which doubles what an agent reads for every intention | open. Recommendation: the records only when asked for |
| FO4 | `propose_session_completion` keeps the first proposal for a session, ending and Mission, and ignores a later result. A Mission's result cannot be corrected while it waits for approval | open. Recommendation: revise it as `revise_pending_request` revises a run |
| FO5 | A Mission requested before its intention existed cannot be linked to it afterwards. `run_request:e29207ee-aa7a-4232-bd6b-fce983a018aa` carried out `intention:04d4bb14…`, and that intention's chart shows no Mission | open. Recommendation: a steward may attach a request that names no intention, once, while it is live |
| FO6 | `record_intention` takes a parent intention but not the parent's step that the child carries, so the parent's chart cannot show which of its steps telescopes into the child | open. Recommendation: `parent_step`, written as the contract's `telescopedChartId` on that step |
| FO7 | A client that fetched the connector's tool list before an input existed does not know it and sends it as text. Marking step 1 of this intention done from such a client sent `completed_steps` as `"[1]"`, and the array input refused it | fixed for `completed_steps` in connector 0.1.59 (jgwill/Miadi#1294). Open for every other input added after a client's list: `get_capabilities` says inputs may have changed but not which. Recommendation: read JSON text for every array and object input, and list the inputs added since the client's list in `client_tools` |
| FO8 | A request's draft review lists as running every Mission that shares an issue with it, including one whose work is delivered and whose completion awaits a decision (`run_request:e29207ee…` here) | open. Recommendation: say which of them has a completion proposal waiting, so the drafter does not treat finished work as live |
| FO9 | A request that waits states facts that expire. `run_request:5f38308f…` told its worker to release suite 0.33.0, and 0.33.0 was released for other work three days later, while the request waited. Nothing on the card or in the draft review said so | open. Recommendation: when a request is approved some days after its last version, its card says which of the versions and commits it names have changed since |
| FO10 | A host that goes down while the connector appends leaves a torn line, and the next record was written on that line. The reader skipped it while the tool answered success. Version 3 of this intention was lost this way on 2026-12-19 | fixed in connector 0.1.62 (jgwill/Miadi#1316): every append starts its own line and reaches the disk, and a whole record behind NUL bytes is read |

## Exportation

- **The chart-path skill** (jgwill/miadi-orchestration-kit `skills/chart-path/SKILL.md`) carries § The
  words for every seat that registers, syncs or steers a chart.
- **miadisabelle/asterion#19** asks for an absorption plan (its A34). § Where each store keeps them and
  § Path are its chart part.
- **jgwill/medicine-wheel#206** is the wheel's part. Its spec is `rispecs/chart-stewardship.spec.md` in that
  repository, with its kin.

## Implementation evidence appendix

- Contract: jgwill/medicine-wheel `src/ontology-core/src/stc-records.ts` (`StewardRecord`, `MissionRecord`,
  `beginMission`, `endMission`, `missionProblems`), `src/ontology-core/fixtures/stc/missions.jsonl`, release `71e7fa9`.
- Wheel document: `src/ontology-core/src/stc-wheel.ts` (`settleStewardship`, `beginChartMission`,
  `endChartMission`), `app/api/charts/route.ts`, `mcp/src/tools/structural-tension.ts`, suite 0.34.0.
- Asterion: `app/lib/asterion/coaia-projection.mjs` (`MAPPER_VERSION = 9`, `import … from 'coaia-narrative/contract'`),
  `app/db/schema.sql` (`asterion.tensions`: `accountable_user_id`, `metadata jsonb`), `app/app/tensions/[id]/page.tsx`
  (`KeeperCard`), `app/package.json` (`coaia-narrative` ^0.21.0, `@medicine-wheel/*` ^0.17.4).
- Connector: `packages/connector/src/intentions.ts` (`chartRecords`, `chartWithMissions`, `readStewardship`,
  `carriedCompletedSteps`), `packages/connector/src/tools.ts` (`record_intention`, `revise_intention`,
  `read_intention`), connector 0.1.58.
- coaia-narrative: `src/contract.ts`, 0.29.0.
