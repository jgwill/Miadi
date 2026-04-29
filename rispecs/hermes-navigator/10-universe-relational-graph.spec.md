# R10 - Universe Relational Graph RISE Spec
<!-- Ref: jgwill/Miadi#265; PR: jgwill/Miadi#267 -->

**Version:** 0.1
**Status:** Draft / v2 seed, v1 schema-compatible
**Issue:** [jgwill/Miadi#265](https://github.com/jgwill/Miadi/issues/265)
**Parent:** `rispecs/hermes-navigator/00-hermes-navigator-master.spec.md`
**Framework:** RISE (Reverse-engineer -> Intent-extract -> Specify -> Export)
**Date:** 2026-04-29

---

## Core Creative Intent

The Universe Relational Graph enables William to **create a multiverse that can
learn across its own branches**. A universe is not only a directory cluster; it
is a relation-bearing entity that can inherit, mirror, diverge, and teach.

This restores the original creative intent: the fourth universe should learn
from the first three instead of beginning as an isolated silo.

---

## RISE Analysis

### R - Reverse-engineer Current Reality

- Current specs detect and focus universes independently.
- The original multiverse spec asked whether "the fourth universe learning from
  three" is queryable relation data or an emergent property of shared context.
- The imported deep-search report recommends explicit universe graph relations
  such as `inherits_from`, `diverges_from`, and `synchronizes_with`.
- Existing Miadi/NCP materials already treat relations, story beats, and
  cross-universe echoes as first-class context, but Navigator does not yet export
  to that layer.

### I - Intent-extract

William wants to **create cross-universe parity memory**: when work begins in a
new universe, Navigator should be able to surface patterns, decisions, risks,
and open threads from related universes.

### S - Specify

See sections below.

---

## Scope Decision

R10 is **schema-compatible in v1** and **queryable in v2**.

v1 must not implement a heavy graph database. It must define fields and event
shapes so that future graph work does not require rewriting `universes.yml`,
session continuation payloads, or context snapshots.

---

## Universe Schema Extensions

`~/.hermes/universes.yml` gains optional relational fields:

```yaml
universes:
  - name: miadi
    aliases: [main, mia]
    roots: [~/src/Miadi]
    remotes: ["github.com/jgwill/Miadi"]
    direction: east
    relations:
      - type: synchronizes_with
        target: aureon
        rationale: "Runtime contract parity"
      - type: teaches
        target: fourth-universe
        rationale: "Spec-first runtime boundary lessons"

  - name: fourth-universe
    roots: [~/src/fourth]
    direction: south
    relations:
      - type: learns_from
        target: miadi
      - type: learns_from
        target: aureon
      - type: learns_from
        target: medicine-wheel
```

### Relation Types

| Type | Meaning |
|------|---------|
| `learns_from` | Target provides patterns to inspect before new work |
| `teaches` | Source exports lessons to target |
| `inherits_from` | Source derives implementation/spec lineage from target |
| `mirrors` | Source should preserve capability parity with target |
| `diverges_from` | Source intentionally differs from target |
| `synchronizes_with` | Source and target require periodic parity review |

Relations are directional. A UI may render reciprocal edges, but storage remains
explicit.

---

## Data Model

```python
@dataclass
class UniverseRelation:
    source: str
    target: str
    relation_type: str
    rationale: str | None
    confidence: int = 100
    created_at: str | None = None
    evidence_refs: list[str] = field(default_factory=list)
```

`evidence_refs` may point at:

- context snapshot IDs
- session IDs
- PR URLs
- rispec paths
- NCP story beat IDs

---

## Query Surface

| Query | v1/v2 | Purpose |
|-------|-------|---------|
| `relation.list(universe)` | v1 | Return configured relations |
| `relation.explain(source, target)` | v2 | Summarize why universes relate |
| `relation.parity(source, target)` | v2 | Surface candidate parity gaps |
| `relation.seed(universe)` | v2 | For a new universe, list relevant lessons |

v1 can implement `relation.list` from `universes.yml` without a graph database.
The rest may be backed by SQLite/FTS, QMD, or a future graph store.

---

## NCP Position

Navigator is a sibling operating-level context layer that can **export narrative
events to NCP**, not a replacement for NCP.

Mapping:

| Navigator concept | NCP-aligned concept |
|-------------------|---------------------|
| Context snapshot | Moment / evidence bundle |
| Session resume | Continuity beat |
| Universe relation | Cross-universe edge / thematic thread |
| Approved action | Story beat with actor, intention, and consequence |
| Rejected proposal | MMOT learning beat |

The first integration target is export, not bidirectional control:

```text
Navigator event -> NCP story beat / moment
```

NCP should not be required for `hnavig detect`, `focus`, or `context` to work.

---

## Creative Advancement Scenarios

### Scenario A - Fourth Universe Seed

**Desired Outcome:** A new universe begins with inherited wisdom.
**Current Reality:** New repositories start as blank mental space.
**Natural Progression:** `relation.seed(fourth-universe)` returns Miadi,
Aureon, and Medicine Wheel lessons tagged by relation type.
**Resolution:** The fourth universe starts with context, not amnesia.

### Scenario B - Parity Review

**Desired Outcome:** Runtime contract changes in Miadi surface related work in
Aureon.
**Current Reality:** Parity depends on memory.
**Natural Progression:** A `synchronizes_with` relation prompts a parity query
after Miadi context changes.
**Resolution:** The agent can propose a cross-universe review session.

### Scenario C - Narrative Export

**Desired Outcome:** Important Navigator events become part of the living
project story.
**Current Reality:** Context snapshots are operational but not narrative.
**Natural Progression:** Approved actions and rejected proposals export as
NCP-aligned beats.
**Resolution:** The technical event trail becomes reviewable memory.

---

## Acceptance Criteria

- `universes.yml` supports optional `direction` and `relations` fields.
- Specs treat R10 as a v2 graph layer with v1 schema compatibility.
- Master spec states that Navigator exports to NCP but does not depend on NCP
  for core terminal functions.
- UI keeps the fourth quadrant visible as an unborn/learning universe.
- Future agents can query configured relations without scanning prose specs.
