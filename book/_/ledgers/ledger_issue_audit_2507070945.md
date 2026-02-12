# Ledger – GitHub Issue Audit (250707 09:45)

## Context
This session reviews the current state of open and recently closed issues in the `jgwill/Miadi` repository to align next-step implementation priorities with project goals captured in CLAUDE & ROADMAP docs.

## Open Issues Snapshot (key points)
| # | Title (abridged) | Labels | Status/Notes |
|---|------------------|--------|--------------|
| 54 | Claude Edits 250705 | _multi-task_ | 🔴 Many subtasks (session API fixes, persona match, admin UI). Top priority. |
| 55 | CURSOR.md | housekeeping | 🟢 Being addressed now – will close once merged. |
| 53 | Story::Genesis of Narrative Intelligence | story | ⚪ Narrative content – low urgency code-wise. |
| 52 | Add jerry & cypher sigils page | enhancement | 🟡 Frontend UX polish. Low risk. |
| 51 | Interactive storytelling platform | epic | 🔴 Requires backend + UI integration. Medium-high effort. |
| 50 | ThreeWays DB change | data | 🟡 Needs follow-up after recent Redis fixes. |
| 49 | JSON key enhanced display | ui | 🟢 Implementation mostly in place, polish needed. |
| 48 | Invalid auissue_add error in cluster view | bug | 🔴 Reproduce & patch cluster key loader. |
| 46 | Core Model Review (Three-Pathways) | design | 🔴 Align code+docs to new model; touches personas/modes/capabilities JSON + APIs. |
| 45,44,42… | Docs / env / webhook fixes | closed | ✅ confirm merged; no action. |

## Recently Closed Highlights (stability baseline)
- #47 Mode/Session data introduced → verify serialization in `/app/api/session/*`.
- #45 Docs sync, #44 env, #42 webhook build – environment now stable.
- Workflow/Redis scan fixes (#37–#38) merged; memory API healthier.

## Observations
1. **Three-Pathways alignment (#46)** underpins persona & session endpoints – must precede other feature work.
2. **Admin & docs backlog (#54)** aggregates multiple smaller tasks; treat as umbrella epic once #46 lands.
3. Remaining UI/UX polish (#49, #52) can be parallel after backend stabilizes.
4. Bug #48 might block cluster page usage; quick fix recommended.

## Immediate Action Plan (next 2-3 working blocks)
1. Implement Three-Pathways data model in codebase:
   - Update `data/*.json`, type definitions, and session load logic.
   - Extend OpenAPI specs accordingly.
2. Patch cluster view bug (#48); add regression test in `tests/api-parity.test.js`.
3. Break down #54 into atomic issues/Pull Requests (session API, persona lookup, admin page, docs).
4. Update `ROADMAP.md` & `README.md` to reflect new priorities.

## Follow-Up
Progress will be logged in CURSOR.md Evolution section. Each completed PR will close/ reference issues above.
