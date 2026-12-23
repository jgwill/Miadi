# The factory's charts: status

**Specification**: `factory-charts.spec.md` · **Kin**: `factory-charts.kin.md`
**Intention**: `intention:71d4f20b-7c50-4eba-bcd3-5eb50c1cc1c3` · **Episode**: miadi-chronicle://595
**As of**: 2026-12-22 (22:05 EST)

Each step is stated separately. A step is done when its proof can be read back, not when its code
is merged. The Mission carrying a step writes its proof here, and the steward marks the intention's
step done with `revise_intention` `completed_steps`.

| step | state | proof |
|---|---|---|
| 1. The fields named in every store | done, 2026-12-14 | this folder (jgwill/Miadi#1293, 881de588). The chart-path skill's words table (jgwill/miadi-orchestration-kit@faa7009). Marked done on the intention, its version 2 |
| 2. The wheel's chart document keeps them | done, 2026-12-19 | jgwill/medicine-wheel@f181fe9, suite 0.34.0 (release a9192af, `@medicine-wheel/mcp` 4.34.0), 1364 tests pass, all 37 packages read back from npm. The ilex chronicle wheel reports `Medicine Wheel: 0.34.0 @ a9192af` and answers a malformed steward with 400. Spec: jgwill/medicine-wheel `rispecs/chart-stewardship.spec.md`. Marked done on the intention, its version 3 |
| 3. Asterion's mapper and chart page | done, 2026-12-22 | miadisabelle/asterion#25 (`0c3afa6`, merged `ad706e1`): mapper 10 reads the contract from `@medicine-wheel/ontology-core/stc-contract` 0.34.1 and keeps the steward, co-stewards and Missions in `tensions.metadata`; the chart page shows *Held by* above *Kept by*. 42 tests pass. Deployed on gaia 3336 (BUILD_ID `g-eTuTNyqdUjxNlkhY8dv`), and the 21:10 EST sync pass re-projected all 34 projects with no failure. Checked on the contract's fixture (screenshots on the PR) and on a real chart with no steward. Evidence: miadisabelle/asterion#24. Marked done on the intention, its version 4 |
| 4. Intentions on Asterion | done on Asterion, 2026-12-22. Its jgwill/Miadi routes come with step 5 | jgwill/Miadi#1341. `@miadi/connector` 0.1.64 (jgwill/Miadi#1342, merged `480a1ed8`) writes every intention's chart, steward and Missions to `/srv/miadi/connector/intentions.coaia-narrative.jsonl` (mode 0600, rewritten within a minute of a change), running on gaia. Asterion projects it as the private project `factory-intentions`: 3 charts, each naming Guillaume as steward, and `intention_71d4f20b…` with the live Mission `run_request:5f38308f…`. The deployed *Held by* card, rendered over that row, reads "Held by Guillaume · Mission run_request:5f38308f-2472-4cd6-bbc9-94610e3ed2bc since 2026-12-14". An anonymous reader gets 404 from `/api/tensions/<id>` and a page without the chart. 654 connector tests pass |
| 5. Asterion in jgwill/Miadi on the contract | waits on FD3 and miadisabelle/asterion#19 | |

## Missions

| Mission | steps | state |
|---|---|---|
| `run_request:5f38308f-2472-4cd6-bbc9-94610e3ed2bc` (requested 2026-12-14) | none left. The session that drafted it did step 2 on 2026-12-19 and step 3 on 2026-12-22, each at Guillaume's request, before its approval | still awaiting a decision on 2026-12-22, with nothing left to run: https://mcp.sanctuaireagentique.com/approve/run_request%3A5f38308f-2472-4cd6-bbc9-94610e3ed2bc. Version 5 held step 3 only, which is now done, so approving it would run nothing new. Since connector 0.1.65 (jgwill/Miadi#1344) its page and card offer *Done outside this request*: nothing runs, `mission_status` reports it closed, and the intention's chart moves it to its history with `ending: closed`. `get_request_history` holds every version |

## Step 3, as built

- A Mission's session is not on the chart page. Asterion keeps it out of tension rows and removes it from
  entity metadata for a reader who is not a signed-in writer, as it does for a delay's session. Rule 4's
  "Mission (with its session)" holds for a writer reading the chart's entity, not for the card.
- Asterion no longer depends on coaia-narrative: its mapper was the only importer.
- Asterion's `@medicine-wheel/*` moved from 0.17.4 to 0.34.1.
- The deploy found that `rebuild.sh --pull` stops at its install step on gaia (pnpm 10 on PATH against a tree
  installed by pnpm 11): miadisabelle/asterion#26.

## Step 4, as built

- The connector writes one file beside its ledger, and Asterion's registry reads it as a plain file (`register factory-intentions --file … --private`).
  No Asterion code changed. `MIADI_INTENTIONS_STORE` moves the file or turns it `off`. Unregistering the project ends the projection.
- FD2 is applied as its recommendation reads. Its reason to wait does not hold today: Asterion signs a person in as a writer only when
  Miadi answers that their API tier is `write` (`app/lib/asterion/writer.ts`), so the people who see `factory-intentions` are Miadi's
  write tier, plus whoever holds the host's writer token, a script credential.
- A Mission's `startedBy` is a person id, and the card prints it as given ("asked by node:human:…"). Asterion looks no one up (W5, jgwill/medicine-wheel#190).

## Fixed while writing the specification

- Connector 0.1.58 (jgwill/Miadi#1292): an intention's steps can be marked done (FO1). Deployed on gaia 2026-12-14 14:39 EST.
- coaia-narrative 0.28.1 (avadisabelle/coaia-narrative#62): `coaia-narrative/contract` re-exports the steward and Mission readers (FO2).
- Connector 0.1.59 (jgwill/Miadi#1294): `completed_steps` sent as JSON text by a client holding an older tool list is read as the list it spells (FO7). Deployed on gaia 2026-12-14 14:51 EST, and used to mark step 1 done.
- Connector 0.1.62 (jgwill/Miadi#1317): a record written after a crash is read back (FO10). Deployed on gaia 2026-12-19 16:45 EST, where it brought back version 3 of this intention.

## Moved with step 2

Each reader of the contract installs one `@medicine-wheel/ontology-core`, 0.34.0.

- coaia-narrative 0.29.0 (avadisabelle/coaia-narrative#63).
- jgwill/Miadi (jgwill/Miadi#1314): the root, `@miadi/connector` 0.1.61, `@miadi/pde-core` 0.1.1 and
  `@miadi/relational-git-repository-mapper` 0.10.1. The connector and 3335 run them on gaia since 2026-12-19.
- `@miadi/hooks-interpreter` 0.17.0 was on main since 2026-12-13 and not on npm. The mapper's published range
  names it, so it was published too (jgwill/Miadi#1277). `npm install @miadi/connector@0.1.61` in an empty
  folder installs and loads.
- The kit's wheel pin: jgwill/miadi-orchestration-kit@18699f4.
- `miadi-code` still asks for coaia-narrative `^0.28.1`. It is its own install and moves with its next release.
