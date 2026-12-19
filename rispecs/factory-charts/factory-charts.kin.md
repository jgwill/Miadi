# The factory's charts: kin

> Speaks for `./factory-charts.spec.md`.

## Who I am, where I come from

The specification of how the factory keeps structural tension charts, written on 2026-12-14 in
Episode 595 (miadi-chronicle://595). It came after stc contract version 2 was published: the steward
and the Mission on a chart. It came from the request to envision the next Mission as Asterion is
absorbed into jgwill/Miadi.

## My relatives

| Relative | How we are related | Where it lives | What it asks of us |
|---|---|---|---|
| The request of 2026-12-14 | came from | Episode 595, quoted in the spec's Intent | A recommendation left where the next agent picks it up, a Mission with its intention, and the system corrected where it failed while doing so |
| Episode 595's report, recommendations W1 to W8 | came from | miadi-chronicle://595 `stc-mission-record-261213.md` | W1 to W3 are this spec's step 2 |
| Episode 548's settlement: one live Mission per intention | came from | the connector's `PROVISIONAL` list, jgwill/Miadi#1280 | The rule every store keeps |
| `@medicine-wheel/ontology-core` `stc-contract` | we rely on | jgwill/medicine-wheel `src/ontology-core` | The steward and the Mission are defined there. A change goes there first: issue, release, then the range here |
| jgwill/medicine-wheel#206 | we rely on | jgwill/medicine-wheel | The wheel's chart document keeps them since suite 0.34.0 (step 2). Its spec is `rispecs/chart-stewardship.spec.md` there |
| coaia-narrative | we rely on | avadisabelle/coaia-narrative, npm 0.28.1 | The chart memories are its files. It re-exports the contract and writes neither field |
| Asterion | relies on us, moving in | miadisabelle/asterion, gaia port 3336 | Its mapper keeps the fields (step 3), and its chart model at absorption follows this spec (step 5) |
| miadisabelle/asterion#12 and miadisabelle/asterion#19 | walks beside | miadisabelle/asterion | The absorption plan. This spec is its chart part (asterion#19 A34) |
| The chart-path skill (T4) | walks beside | jgwill/miadi-orchestration-kit `skills/chart-path/SKILL.md` | Its words table and this spec's agree. A change to one is made in both |
| `@miadi/connector` intentions | relies on us | jgwill/Miadi `packages/connector` | Its intentions follow the rules here, and it is the one place Missions begin |
| `/stc-monitor`, `config/stc-workspaces.json`, `config/stc-steering.json` | relies on us | jgwill/Miadi `app/`, `config/` | Kept working until Asterion's project page shows checkouts and seats (chart-path skill) |
| `rispecs/stc-steering/`, `rispecs/stc-delegation/` | walks beside | jgwill/Miadi | Steering a chart's keeper. FD4 asks whether a steer becomes a Mission |
| `rispecs/coaia-narrative-integration/` | walks beside | jgwill/Miadi | How jgwill/Miadi consumes coaia-narrative's schema |
| The delayed-resolution specs | walks beside | jgwill/medicine-wheel `rispecs/delayed-resolution.spec.md`, miadisabelle/asterion `rispecs/delayed-resolution/` | The precedent: snake_case on the wheel's document, the contract's keys in the records, Asterion keeping what the mapper reads |
| Guillaume | holds decisions | | FD1 to FD4, and D9 of miadisabelle/asterion#19 |
| The witness seat that took D5 to D7 | holds a decision with Guillaume | the chart-path skill | FD4, because it changes how a steer leaves a chart page |

## Harmony

A chart has one record and many readers. This spec keeps every reader showing the same steward and
the same Missions, and leaves each store its own way of keeping them, as long as the contract can read
them back.
