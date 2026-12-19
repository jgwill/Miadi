# The factory's charts: status

**Specification**: `factory-charts.spec.md` · **Kin**: `factory-charts.kin.md`
**Intention**: `intention:71d4f20b-7c50-4eba-bcd3-5eb50c1cc1c3` · **Episode**: miadi-chronicle://595
**As of**: 2026-12-19

Each step is stated separately. A step is done when its proof can be read back, not when its code
is merged. The Mission carrying a step writes its proof here, and the steward marks the intention's
step done with `revise_intention` `completed_steps`.

| step | state | proof |
|---|---|---|
| 1. The fields named in every store | done, 2026-12-14 | this folder (jgwill/Miadi#1293, 881de588). The chart-path skill's words table (jgwill/miadi-orchestration-kit@faa7009). Marked done on the intention, its version 2 |
| 2. The wheel's chart document keeps them | done, 2026-12-19 | jgwill/medicine-wheel@f181fe9, suite 0.34.0 (release a9192af, `@medicine-wheel/mcp` 4.34.0), 1364 tests pass, all 37 packages read back from npm. The ilex chronicle wheel reports `Medicine Wheel: 0.34.0 @ a9192af` and answers a malformed steward with 400. Spec: jgwill/medicine-wheel `rispecs/chart-stewardship.spec.md`. Marked done on the intention, its version 3 |
| 3. Asterion's mapper and chart page | not started | Tracked in miadisabelle/asterion#24 |
| 4. Intentions on Asterion | waits on FD2 | |
| 5. Asterion in jgwill/Miadi on the contract | waits on FD3 and miadisabelle/asterion#19 | |

## Missions

| Mission | steps | state |
|---|---|---|
| `run_request:5f38308f-2472-4cd6-bbc9-94610e3ed2bc` (requested 2026-12-14) | 3. The session that drafted it did step 2 on 2026-12-19, at Guillaume's request, before its approval | awaiting approval: https://mcp.sanctuaireagentique.com/approve/run_request%3A5f38308f-2472-4cd6-bbc9-94610e3ed2bc. Since version 5 it holds step 3 only. `get_request_history` holds every version |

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
