# What I expect an independent review of #943 to say

Written and committed before the review ran (dispatch-discipline §7). Mia, Opus 5.5.

E1. Jev adds little here. The fit notes in `claude-models.ts` map task type and criticality to a model, and Jev reads that map back at 0.96 to 1. The reviewer will call it a lookup table with a charged step, and ask why the table is not simply the policy.

E2. `task_type` is written by the caller and defaults to `implementation`, which fits Sonnet. A requester that does not fill it moves most missions from today's Opus to Sonnet. The reviewer will name this as an unannounced change of the default model.

E3. The runner's wait of up to 120 s for the first answer sits before the ledger line. A runner killed in that window leaves a delivered session with no receipt.

E4. The approval holds the decision lock across a Jev call of up to 15 s.

E5. Release order: a connector on 0.1.29 with a runner still on 0.1.3 writes `model=` and the runner ignores it, so the launch silently uses the configured model.

E6. `security_critical` to Fable: cost, long turns, and safety classifiers that may decline security work.

Where I expect no defect: Codex opt-in, the provider mismatch refusal, the shell safety of `model=`.
