# STATUS

**2026-12-25.** Proposed. Nothing is built. Issue: jgwill/Miadi#1426.

## What waits

- Guillaume opens the page and answers Q1 to Q5 of `SPEC.md`. Q2 goes with Q6 of jgwill/Miadi#1369.
- jgwill/Miadi#1427 builds the answer about a companion's conversations, `companionAccess` and `GET /api/companion/access`, and the permissions of companions. P1 uses that answer. It is not merged on 2026-12-25.

## The order of the build

P1 to P5 of `SPEC.md`, section 9. P1 needs no answer to Q3, Q4 or Q5. It needs Q1 only to confirm that a touch is enough, which every version of Q1 says.

## What was checked

| what | how | result |
|---|---|---|
| the decision model | `smcx decide` 0.1.11, `jev-1.14.0`: 17 cases, three rounds | 51 of 51 as expected. One reading is on its bar: a spoken yes to a letter, 0.85 to 0.87 against 0.85 |
| the same, first run | one round, with the act of the letter written *read* | 16 of 17. The letter was asked about again after a real yes. A letter that is sent is a *copy*, and the case was corrected |
| the drawings | `check_system` | 0 errors, 0 warnings |
| the page | Chrome, at 400 and 1280 px, seven states each | no sideways scroll, no control under 40 px, lowest contrast 5.1 to 1, no request, no script error. Its first state reads without script |
| the UI gate | `ui-gate.mjs --files` | it does not read a page of `rispecs/`, so it says nothing about this one |
| no test of code | | no code changes |
