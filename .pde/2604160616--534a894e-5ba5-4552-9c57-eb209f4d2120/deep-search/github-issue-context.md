# S5: GitHub Issue Context — Deep-Search

> **Lane:** S5 — Existing Issue/Discussion Context
> **Date:** 2026-04-16

---

## Issues Reviewed

### jgwill/Miadi#162 — "github-hooks-handlers"

- **Status:** Open
- **Body:** Minimal — about importing hooks from `/src/miette` into Miadi
- **Relevance:** **High** — This is the foundational issue for the hook architecture we're extending. The milestone handler was originally in miette and imported into Miadi's `.github-hooks/` directory. Our work extends this imported handler with milestone-aware PDE routing.
- **Overlap:** Our milestone handler rewrite (N3) is a direct evolution of this issue's scope. Should reference `jgwill/Miadi#162` in commits.

### jgwill/Miadi#163 — "Feature: STI Dashboard (CLI TUI)"

- **Status:** Open (reopened)
- **Body:** STI = Structural Tension Interface. TUI dashboard for visualizing and acting on STC charts in real-time. References `miadi-code/src/stc` and `miadi-code/src/pde`.
- **Relevance:** **Medium** — The STI Dashboard will need to render milestone subcharts. Our chart routing work (N2) affects what the dashboard displays. The parity work (N5) may touch the same `miadi-code/src/stc` and `pde` modules.
- **Overlap:** No blocking dependency, but the dashboard spec should be aware of milestone subcharts as a display target. No commits should reference this issue unless we touch dashboard code.

### miadisabelle/workspace-openclaw#63 — Discussion "Ceremony-disc-260413"

- **Title:** "Ceremony-disc-260413"
- **Body:** "feeding stuff about what is going on today..."
- **Relevance:** **Low for implementation, medium for coordination** — This is a ceremony discussion thread. The seed PDE mentions writing a note here. Our Phase 6 (integration) should add a note about this session's work, but it doesn't affect implementation.

## Coordination Recommendations

1. **Commits touching hooks → reference `jgwill/Miadi#162`**
2. **Commits touching `miadi-code/src/stc` or `miadi-code/src/pde` → consider referencing `jgwill/Miadi#163` if relevant**
3. **Phase 6 → draft a note for `miadisabelle/workspace-openclaw#63`**
4. **New issue creation** → A new issue should be created in `jgwill/Miadi` for the milestone-aware chart routing feature specifically, referencing both `#162` and `#163` as related.

---

*🧠 S5 deep-search — GitHub context analysis*
