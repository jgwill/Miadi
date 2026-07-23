# Requirements Map — Plan F3 → `@miadi/plan-insight`

Refs: jgwill/Miadi#533, parent jgwill/Miadi#532.

## Extracted requirements scaffold

| Video insight | Miadi package implication | Likely surface | Boundary |
|---|---|---|---|
| Great planning is great engineering | Treat plan artifacts as first-class engineering records | docs/types/manifest validators | Does not authorize implementation by itself |
| Raw writing before agent work | Capture raw intent/provenance before normalized plans | source/provenance fields | Avoid storing secrets or huge prompt excerpts by default |
| `/plan F3` as API | Define explicit plan input shape, question mode, workflows | type contract + CLI options | No hidden LLM inside package |
| Rich metadata + HTML | Plan artifacts can have human/model review surfaces | schema + optional artifact refs | HTML is companion, not canonical replacement |
| Closed-loop validation | Validate/update/compare workflows should fail closed | validators + tests | No publish without explicit gate |
| Multi-workflow support | Build/update/validate/review paths need named states | state machine | Adapters own side effects |
| Image/visual generation | Visual artifacts improve planning cognition | artifact refs/adapters | Package records refs; generator is external |

## Next extraction pass
Use the full transcript in Episode 294 to replace this scaffold with timestamp-grounded requirements.
