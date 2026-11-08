# Claude Code memory → continuing shared memory

Tracking: [jgwill/Miadi#844](https://github.com/jgwill/Miadi/issues/844). Evidence: [miadisabelle/home#47](https://github.com/miadisabelle/home/issues/47), baseline [`7efa556`](https://github.com/miadisabelle/home/commit/7efa556859b8953b3eaca07327d38dbc100f042a).

People and agents retain useful corrections, project understanding, and source relationships when the next session runs in a different tool.

## Reading order

| File | RISE role |
|---|---|
| [01-reverse-engineer.md](./01-reverse-engineer.md) | R: observed corpus, documented Claude behavior, existing integrations, source ledger |
| [SPEC.md](./SPEC.md) | I/S/E: intent, desired state, current reality, composed behavior, evaluation and export |
| [02-honcho-integration.spec.md](./02-honcho-integration.spec.md) | S: project boundaries, capture/recall and revision contracts, P1–P7 recommendations |
| [claude-code-reverse-engineering.kin.md](./claude-code-reverse-engineering.kin.md) | I: relationships, responsibilities, Q1–Q4 held decisions |
| [STATUS.md](./STATUS.md) | Return: what exists, verification limits, remaining implementation |

**Status:** specification and recommendations only. No import, workspace mutation, service change, or deployment is delivered here. Requirements describe proposed behavior unless explicitly identified as existing. Source ledger entries S1–S8 distinguish observation, vendor documentation, source inspection, and live checks.

**Scope:** reverse-engineer the useful file-level behavior and its intent, not Claude's proprietary reasoning algorithm. This packet does not copy the private memory corpus into Miadi or turn remembered text into higher-priority instructions.
