# Source ledger

The sources S1 to S14 are listed at the end of `plan.md`. This file says how far each kind can be trusted.

| source | confidence | limit |
|---|---|---|
| git (S3, S5, S6, S8) | high | exact on commit `b0a334ac`. Packed sizes depend on how this checkout is packed |
| Context7's public page (S2) | high for the counts, on that date | read without signing in. Nobody saw the refresh button refuse. The limit comes from the documentation (S7) |
| `index_weight.py`, bytes (S4) | good | 1.6% above Context7 on the same commit, 1,236 files for 1,172 pages |
| `index_weight.py`, tokens (S4) | low, given as a range | two suppositions about HTML. Other libraries give between 0.24 and 0.59 token per byte, so one ratio does not describe all |
| the figure 1,872,007 (jgwill/Miadi#655) | medium | the title of an issue. Where it was read is not said |
| GitHub (S9, S10, S12) | high, on that date | pull requests move every day |
| `docs.miadi.jgwill.com` (S13) | high for the pages tried | one page for each folder |

**Hypotheses of the plan, and what settles each**

1. The two HTML designs give few or many tokens: the next Context7 refresh (A6).
2. `@miadi/connector` and `@miadi/voice-mcp` cover the tools of `mcp_server`: a comparison of the tool lists.
3. Nobody relies on `@miadi/code`: its downloads, and the people who run it.

**Not done:** no refresh was asked of Context7. Three searches were made on the library, and its record was the same afterwards (2026-12-30 21:25). No complete archaeology of the history: three signals for each path, which are its last change, its weight and a successor.
