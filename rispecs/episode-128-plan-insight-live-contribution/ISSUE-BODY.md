# Episode 128: Plan Insight run manifests and live contribution receipts

## Why

Episode 128 is the first Chronicle cycle where Salix dropped evolving files while advancing work with Jerry, then a separate witness reviewed and committed the contribution. The packet also exposes concrete Plan Insight lifecycle gaps: two agent session identities, hook-owned background work, independent plan permission, partial external outcomes, and a manifest/resolver schema mismatch.

## Desired outcome

Implement and publish `@miadi/plan-insight@0.2.0` as a typed run/receipt contract while keeping native capture, durable execution, host integrations, and Chronicle commits outside the core.

## Recommended next slice

- canonical versioned run manifest and validator;
- independent producer, permission, review, and execution states;
- typed partial artifact outcomes;
- explicit Episode 128 legacy-manifest mapper;
- contributor/drop/witness receipt types;
- durable-worker handoff contract for hooks-core adapters.

## Acceptance

- [ ] Main and producer sessions cannot be conflated.
- [ ] Producer completion cannot imply plan approval or execution authority.
- [ ] Perspective-ready can coexist with failed/unverified optional outputs.
- [ ] Schema mismatch fails clearly and requires explicit migration.
- [ ] Contribution credit and witness commit are both retained.
- [ ] Core package has no filesystem, Git, Herdr, Telegram, R2, or credential side effects.
- [ ] Package tests/build/pack and a fresh external-consumer fixture pass before `0.2.0` is published and registry installation is verified.

## Relations

- Chronicle Episode 128 commit: `18fc652`
- G.Music parity issue: `miadisabelle/workspace#59`
- Android fork integration: `miadisabelle/gmtermux#19` (pull Jerry's upstream R2 work when ready; do not duplicate it)
- Parent package issue: `#469`
- Package PR: `#477`
- Native lifecycle issue: `#478`
- Hook/runtime issues: `#390`, `#392`
