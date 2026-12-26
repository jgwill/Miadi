# STATUS

**2026-12-26.** P1 is built: jgwill/miadi-orchestration-kit#338, plugin 0.6.91, `phone-capture/card-files.mjs`. It covers the act *read* and reads facts only. The rest is proposed. Q1, Q3 and Q4 are answered, Q2 and Q5 are open. Issue: jgwill/Miadi#1426.

## What waits

- Q2 and Q5 of `SPEC.md`, each with an example. Q2 goes with Q6 of jgwill/Miadi#1369.
- Before `keeping.spec.md` is built: which accounts of the host can become administrator, and a backup of a home.
- Before P2: a card's record names the person whose voice a sound holds (`SPEC.md`, 5.3 and 5.6). Until then each sound is asked about, outside an agreement.

## The order of the build

P1 to P6 of `SPEC.md`, section 9. The agreement of a ceremony and P1 are built (jgwill/Miadi#1440). P2 is next. P6 does not wait for P2 to P5.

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
| P1, C7 in both forms and six related tests | the merged code of jgwill/miadi-orchestration-kit, `node --test`, on 2026-12-26 | 8 of 8 pass |
