# Recommendations

## 1. Use the PDE Context Layer as the Traceability Ancestor

The strongest QMD finding is the `mia-code` PDE Context Layer proposal. IronSilk
should not invent a separate flat log for PDE archaeology. It should evolve
toward the same three-layer artifact set:

- raw provenance transcript
- synthesized wiki orientation
- typed state shard for downstream execution

This maps directly to the user's archaeology goal: a future agent should be able
to replay what happened, understand why it happened, and resume from typed state.

## 2. Treat `.mia/` as Reflection, Not Canonical State

`.pde/` should remain the canonical decomposition tree. `.mia/` should carry:

- recommendations
- ambiguity and evidence registers
- issue drafts
- process findings
- study notes that may later become specs

If this dossier becomes a durable feature lane, open a separate `jgwill/Miadi`
issue and relate it back to `jgwill/Miadi#296`.

## 3. Make `GUILLAUME.md` a Governed Source

The `guillaume-md` layer should not be treated as a generic searchable note
bucket. It should have:

- one canonical human-owned source
- explicit consent/provenance rules
- allowed query modes
- rules for quote, summary, and inference
- a revocation/update story

Until those rules exist, agents may use the concept as a proposal but should not
claim an implemented human-consultation platform layer.

## 4. Track QMD and Embeddings With Manual Status First

No exact QMD rebuild/embedding policy surfaced. Start with a lightweight ledger:

| Field | Purpose |
|---|---|
| Source commit | Where the change came from |
| Target repo | Where it should land |
| Issue anchor | Why it is being moved |
| QMD update status | Whether indexed source changed |
| Embedding status | Whether embeddings were rebuilt |
| Validation | Query or review proof |

Automation can follow once the ledger proves stable.

## 5. Keep Hermes Autonomy Draft-Only

The current evidence supports runtime-boundary discussion through
`jgwill/Miadi#250` and `jgwill/Miadi#252`, but not live Mia workspace autonomy.

For now, IronSilk language should say:

- future Hermes runtime autonomy is a desired direction
- current sessions remain human-gated
- launch/orchestration contracts must be accepted before operational claims

## 6. Improve `miaco` Reliability

The `miaco decompose list` crash has a dedicated issue: `jgwill/mia-code#50`.
Fixing it matters because archaeology depends on reliable listing and inspection
of mixed historical PDE records.

