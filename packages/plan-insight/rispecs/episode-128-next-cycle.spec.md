# `@miadi/plan-insight` — Episode 128 Next Implementation Cycle

**Release target:** `@miadi/plan-insight@0.2.0` after the implementation and consumer gates below pass.

## Desired outcome

`@miadi/plan-insight` can describe and validate one complete plan-insight run without confusing producer completion, plan approval, review delivery, or implementation authorization.

## Current evidence

Episode 128 contributes a real Claude/Miette cycle with:

- distinct main-plan and perspective-producer session IDs;
- a content-derived run identity and hashed artifacts;
- a hook child that needs durable supervision;
- producer outputs whose chart, trace, Tash, memory, and delivery states must be verified independently;
- a manifest/resolver version mismatch (`launch_argv_redacted` versus required `launch_argv`);
- the first Salix live drop into a Chronicle episode while work with Jerry was advancing.

## Recommended v0.2 slice

1. **Add a canonical run-manifest type and validator.** Include schema/version, source identity, producer identity, artifact references, declared side effects, and explicit validation errors.
2. **Keep four state axes independent.** Producer phase, plan permission, review delivery, and implementation authorization must never imply one another.
3. **Represent partial outcomes truthfully.** Perspective may be ready while chart, trace, memory, audio, or delivery is failed/unverified; return typed artifact outcomes instead of forcing every provider into one all-or-nothing success.
4. **Define legacy mapping, not silent acceptance.** Map Episode 128's `miette.exit-plan-run/v1` into the canonical contract and retain the original manifest/hash as evidence.
5. **Add a contribution receipt type.** Record contributor, relationship, episode/path, artifact hash/bytes, drop state, and later witness commit. The package validates receipts but does not write or commit Chronicle files.
6. **Keep capture fast.** Native hooks normalize and enqueue; a durable worker invokes the existing interpretation kernel and updates run state idempotently.

Do not bump or publish for the specification alone. The release begins when these contracts exist as tested exports.

## Minimum fixtures

- Episode 128's two session IDs remain distinct.
- `producer.phase = completed` with `plan_permission = requested` is valid and does not authorize execution.
- `perspective = verified` with `trace = unverified` is representable.
- The `launch_argv_redacted` mismatch fails with a schema/version error, then passes only through an explicit legacy mapper.
- A duplicate contribution receipt converges by run/artifact identity.
- No adapter path, token, Herdr command, Telegram client, R2 credential, or Git operation enters the core package.

## Publication gate

- package tests, type-check, build, and `npm pack --dry-run` pass;
- the tarball contains the run/receipt declarations and this RISE spec;
- a fresh external consumer installs the tarball and validates an Episode 128 fixture;
- `0.2.0` release notes credit Jerry and Salix and link Episode 128 plus issue `#484`;
- only then publish with public npm access and verify installation from the registry.

## Relations

- Chronicle Episode 128 commit: `18fc652`
- G.Music parity issue: `miadisabelle/workspace#59`
- Android upstream-first integration: `miadisabelle/gmtermux#19`
- Package lineage: `jgwill/Miadi#469`, PR `#477`, Episode 127 issue `#478`
- Runtime/hook lineage: `jgwill/Miadi#390`, `#392`
- Next-cycle issue: [`jgwill/Miadi#484`](https://github.com/jgwill/Miadi/issues/484)
