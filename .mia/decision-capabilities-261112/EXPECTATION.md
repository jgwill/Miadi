# What I expect the stronger-model review to say, written before it returns

jgwill/Miadi#993, branch `feature/decision-capabilities-261112`, written 2026-11-12 by the connector seat (Sonnet 5.5) before the review on Opus.

- **P1.** A completion submitted below the write tier, or from a session the mission is not bound to, still gets `changed_capabilities` stored and its holdings filed when a person approves it. `mission-result.ts` treats such a submission as `unverified_association`, and `capabilities.ts` does not. I expect this as the most serious finding, and I did not handle it.
- **P2.** Running a failed landing again files every holding a second time. I believe the episode door keeps what it holds, but I did not read `upsertEpisodeCapability` to confirm that evidence is merged and not replaced.
- **P3.** `clonesFromEnv` falls back to `process.cwd()` when `MIADI_SRC` is unset. On the shared checkout that reads commits from whatever branch the checkout is on.
- **P4.** Twenty `findCapability` calls are synchronous inside the tool handler (about 40 ms each, so about 0.8 s of blocked event loop).
- **P5.** A new capability declared as `brings-into-being` is filed as `brings-into-being` with no commit evidence, because no row exists to read a commit against.
- **Not expected.** I have no prediction about anything in `lib/research.ts`, the capability route or the page.
