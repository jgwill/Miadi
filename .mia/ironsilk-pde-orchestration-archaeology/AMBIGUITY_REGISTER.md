# Ambiguity Register

## Initial Ambiguities

| Area | Ambiguity | Proposed Next Move |
|---|---|---|
| `GUILLAUME.md` ownership | Should the canonical file live in IronSilk, Mia workspace, or both? | Treat it as a governed source with one canonical home and mirrored indexes only after consent/provenance rules exist. |
| Instruction boundary | What belongs in `/etc/claude-code/CLAUDE.md` versus `./AGENTS.md`? | System-wide behavior stays in `/etc`; repo-local mission, runtime boundaries, and issue anchors stay in `AGENTS.md`. |
| Cherry-pick tracker | Markdown ledger, structured JSON/YAML, or issue checklist? | Start with Markdown table plus issue references; add structured export only when automation needs it. |
| QMD rebuild policy | Rebuild on every collection change or selected commits? | Gate by tracked entry: query evidence, QMD update status, embedding status, validation status. |
| Graph traceability | Conceptual spec or implementation artifact? | Start as spec/schema in `.mia`; later promote to RISE spec if accepted. |
| Parent PDE issue | Create immediately or draft first? | Create parent issue before first PDE commit so commit history has a durable anchor. |
| `.mia` dossier issue | Same parent issue or separate reflective issue? | Relate it to the parent issue; create a separate issue only if the reflection becomes its own workstream. |
| `miaco` bug | File now or fold into experiment notes? | File in `jgwill/mia-code` after capturing the reproduction and expected behavior. |

## Clarification After QMD Pass

| Area | Status | Clarification |
|---|---|---|
| PDE context artifacts | Partially resolved | Align IronSilk with the `mia-code` PDE Context Layer shape: raw provenance, synthesized wiki, typed state shard. |
| Human consultation | Open | QMD did not find a specific `GUILLAUME.md` consultation contract; this must be drafted with consent/provenance rather than inferred. |
| Persona platform layer | Open | QMD found adjacent context-layer/orchestration material, not a finished QMD persona layer. Treat this as proposal work. |
| QMD rebuild policy | Open | No exact QMD rebuild/embedding policy found. Start with manual status fields and promote later if automation emerges. |
| Hermes autonomy | Open | No exact Mia-workspace autonomous session spec found. Keep future language draft-only and relate it to `jgwill/Miadi#250` and `jgwill/Miadi#252`. |
| `miaco` list crash | Resolved as external issue | Filed `jgwill/mia-code#50`; track remediation outside this IronSilk commit stream. |

## Evolution Rule

Ambiguities should be resolved by:

1. naming the ambiguity in this register
2. querying QMD when repository memory may already contain context
3. recording QMD evidence in `QMD_EVIDENCE.md`
4. updating the relevant PDE child or follow-up note
5. committing the change with the PDE issue reference
