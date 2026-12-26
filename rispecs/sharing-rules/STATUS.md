# STATUS

**2026-12-25.** Proposed. Nothing is built. Q1, Q3 and Q4 are answered, Q2 and Q5 are open. Issue: jgwill/Miadi#1426.

## What waits

- Q2 and Q5 of `SPEC.md`, each with an example. Q2 goes with Q6 of jgwill/Miadi#1369.
- Before `keeping.spec.md` is built: which accounts of the host can become administrator, and a backup of a home.
- jgwill/Miadi#1440 builds the agreement of a ceremony, then P1. If the text of the agreement comes to include what a person put there before their touch, `SPEC.md` 5.8 and the fact `agreed` change with it.

## The order of the build

P1 to P6 of `SPEC.md`, section 9. The agreement of a ceremony comes first, then P1, both in jgwill/Miadi#1440. They use the answer about a companion's conversations of jgwill/Miadi#1427, merged on 2026-12-25. P6 does not wait for P2 to P5.

## What was checked

| what | how | result |
|---|---|---|
| the decision model, 0.4.0 (the agreement of a ceremony) | 4 new cases, three rounds, then the 60 runs of 0.3.0 replayed with no engine, with the new fact set to *no* | 12 of 12, and 60 of 60 unchanged |
| the same, 0.3.0 | `smcx decide` 0.1.11, `jev-1.14.0`: 20 cases, three rounds | 59 of 60 as expected. The other asked again after a spoken yes to a letter, read at 0.84 against a bar of 0.85 |
| the same, 0.2.0 (publishing left out of a spoken yes) | the 51 kept runs replayed with no engine, then 4 cases, three rounds | 51 of 51 unchanged. 9 of 12 on the new runs: that same letter once, and a touch to publish twice, because a touch was still read as words. 0.3.0 makes it a fact |
| the same, 0.1.0 | 17 cases, three rounds | 51 of 51 |
| the same, first run | one round, with the act of the letter written *read* | 16 of 17. The letter was asked about again after a real yes. A letter that is sent is a *copy*, and the case was corrected |
| the drawings | `check_system` | 0 errors, 0 warnings |
| the page | Chrome, at 400 and 1280 px, seven states each | no sideways scroll, no control under 40 px, lowest contrast 5.1 to 1, no request, no script error. Its first state reads without script |
| the UI gate | `ui-gate.mjs --files` | it does not read a page of `rispecs/`, so it says nothing about this one |
| no test of code | | no code changes |
