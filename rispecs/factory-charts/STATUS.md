# The factory's charts: status

**Specification**: `factory-charts.spec.md` · **Kin**: `factory-charts.kin.md`
**Intention**: `intention:71d4f20b-7c50-4eba-bcd3-5eb50c1cc1c3` · **Episode**: miadi-chronicle://595
**As of**: 2026-12-14

Each step is stated separately. A step is done when its proof can be read back, not when its code
is merged. The Mission carrying a step writes its proof here, and the steward marks the intention's
step done with `revise_intention` `completed_steps`.

| step | state | proof |
|---|---|---|
| 1. The fields named in every store | done | this folder. The chart-path skill's words table, jgwill/miadi-orchestration-kit |
| 2. The wheel's chart document keeps them | not started | jgwill/medicine-wheel#206 |
| 3. Asterion's mapper and chart page | not started | |
| 4. Intentions on Asterion | waits on FD2 | |
| 5. Asterion in jgwill/Miadi on the contract | waits on FD3 and miadisabelle/asterion#19 | |

## Missions

| Mission | steps | state |
|---|---|---|
| (requested 2026-12-14, see the intention) | 2, 3 | awaiting approval |

## Fixed while writing the specification

- Connector 0.1.58 (jgwill/Miadi#1292): an intention's steps can be marked done (FO1). Deployed on gaia 2026-12-14 14:39 EST.
- coaia-narrative 0.28.1 (avadisabelle/coaia-narrative#62): `coaia-narrative/contract` re-exports the steward and Mission readers (FO2).
