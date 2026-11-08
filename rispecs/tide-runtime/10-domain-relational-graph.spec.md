# R10 - Domain Relational Graph RISE Spec
<!-- Ref: jgwill/Miadi#265; PR: jgwill/Miadi#267 -->

**Version:** 0.1
**Status:** Draft / v2 seed, v1 schema-compatible
**Issue:** [jgwill/Miadi#265](https://github.com/jgwill/Miadi/issues/265)
**Parent:** `rispecs/tide-runtime/00-tide-runtime-master.spec.md`
**Framework:** RISE (Reverse-engineer -> Intent-extract -> Specify -> Export)
**Date:** 2026-04-29

---

## Core Creative Intent

The Domain Relational Graph enables William to **create a domain/workspace that can
learn across its own branches**. A domain is not only a directory cluster; it
is a relation-bearing entity that can inherit, mirror, diverge, and teach.

This restores the original creative intent: the fourth domain should learn
from the first three instead of beginning as an isolated silo.

---

## RISE Analysis

### R - Reverse-engineer Current Reality

- Current specs detect and focus domains independently.
- The original domain/workspace spec asked whether "the fourth domain learning from
  three" is queryable relation data or an emergent property of shared context.
- The imported deep-search report recommends explicit domain graph relations
  such as `inherits_from`, `diverges_from`, and `synchronizes_with`.
- Existing Miadi/NCP materials already treat relations, story beats, and
  cross-domain echoes as first-class context, but Tide Runtime does not yet export
  to that layer.

### I - Intent-extract

William wants to **create cross-domain parity memory**: when work begins in a
new domain, Tide Runtime should be able to surface patterns, decisions, risks,
and open threads from related domains.

### S - Specify

See sections below.

---

## Scope Decision

R10 is **schema-compatible in v1** and **queryable in v2**.

v1 must not implement a heavy graph database. It must define fields and event
shapes so that future graph work does not require rewriting `domains.yml`,
session continuation payloads, or context snapshots.

---

## Domain Schema Extensions

`~/.miadi/navigator/domains.yml` gains optional relational fields:

```yaml
domains:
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
        target: fourth-domain
        rationale: "Spec-first runtime boundary lessons"

  - name: fourth-domain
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
class DomainRelation:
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
| `relation.list(domain)` | v1 | Return configured relations |
| `relation.explain(source, target)` | v2 | Summarize why domains relate |
| `relation.parity(source, target)` | v2 | Surface candidate parity gaps |
| `relation.seed(domain)` | v2 | For a new domain, list relevant lessons |

v1 can implement `relation.list` from `domains.yml` without a graph database.
The rest may be backed by SQLite/FTS, QMD, or a future graph store.

---

## NCP Position

Tide Runtime is a sibling operating-level context layer that can **export narrative
events to NCP**, not a replacement for NCP.

Mapping:

| Tide Runtime concept | NCP-aligned concept |
|-------------------|---------------------|
| Context snapshot | Moment / evidence bundle |
| Session resume | Continuity beat |
| Domain relation | Cross-domain edge / thematic thread |
| Approved action | Story beat with actor, intention, and consequence |
| Rejected proposal | MMOT learning beat |

The first integration target is export, not bidirectional control:

```text
Tide Runtime event -> NCP story beat / moment
```

NCP should not be required for `tide detect`, `focus`, or `context` to work.

---

## Creative Advancement Scenarios

### Scenario A - Fourth Domain Seed

**Desired Outcome:** A new domain begins with inherited wisdom.
**Current Reality:** New repositories start as blank mental space.
**Natural Progression:** `relation.seed(fourth-domain)` returns Miadi,
Aureon, and Medicine Wheel lessons tagged by relation type.
**Resolution:** The fourth domain starts with context, not amnesia.

### Scenario B - Parity Review

**Desired Outcome:** Runtime contract changes in Miadi surface related work in
Aureon.
**Current Reality:** Parity depends on memory.
**Natural Progression:** A `synchronizes_with` relation prompts a parity query
after Miadi context changes.
**Resolution:** The agent can propose a cross-domain review session.

### Scenario C - Narrative Export

**Desired Outcome:** Important Tide Runtime events become part of the living
project story.
**Current Reality:** Context snapshots are operational but not narrative.
**Natural Progression:** Approved actions and rejected proposals export as
NCP-aligned beats.
**Resolution:** The technical event trail becomes reviewable memory.

---

## Acceptance Criteria

- `domains.yml` supports optional `direction` and `relations` fields.
- Specs treat R10 as a v2 graph layer with v1 schema compatibility.
- Master spec states that Tide Runtime exports to NCP but does not depend on NCP
  for core terminal functions.
- UI keeps the fourth quadrant visible as an unborn/learning domain.
- Future agents can query configured relations without scanning prose specs.
