# Proposal — Foundation as a fourth weave identity

**Status:** proposal (not implemented) · **Date:** 2026-07-24 · **Package:** `@miadi/inquiry-weave`
**Companion:** `@miadi/episodic-memory-schema`, `@miadi/foundations`
**Related:** jgwill/Miadi#546 (packet), jgwill/Miadi#547 (`@miadi/foundations`), jgwill/Miadi#483, #506, #507

## Context (current reality)

`inquiry-weave` weaves **three identities** of one inquiry and never generates content:

```
inquiry artefact  ◄──►  GitHub issue  ◄──►  chronicle episode
```

Separately, `foundations/<topic>/` packets (skill `deep-research-foundations`, now bundled by
`@miadi/foundations`) carry the **academic grounding** a decision stands on. Today nothing
relates a packet to the episode/issue/artefact it grounds — the grounding is discoverable only
by prose cross-reference. A chronicle episode cannot answer "what fields does this stand on?"

## Desired state

A **foundation** is a first-class, weavable identity — the *grounding* relation — so an
episode (or issue, or artefact) can declare the packets that legitimize its decisions, and
forgewright/`/chronicle` can render "grounded by …" the same way they render woven inquiries.

```
inquiry artefact ◄──► GitHub issue ◄──► chronicle episode
                          ▲
                          │ grounds
                          ▼
                 foundation packet  (foundations/<slug>/ or @miadi/foundations)
```

## Proposed surface (additive, non-breaking)

### 1. `weave.yaml` gains a `foundations:` block

Episode side (`<episode>/inquiry/weave.yaml`) and artefact side (`.weave.yaml`):

```yaml
foundations:
  - slug: software-supply-chain-and-release-engineering
    source: repo            # repo | package
    packet_path: foundations/software-supply-chain-and-release-engineering   # when source=repo
    package: "@miadi/foundations"                                            # when source=package
    issue: jgwill/Miadi#546
    fields:
      - Software Supply-Chain Security
      - Release Engineering & Continuous Delivery
    grounded_at: 2026-07-24T00:00:00.000Z
```

The package stays true to its mystery boundary: it records the **relation**, never authors the
packet. Resolution is read-only (a repo path or a published `@miadi/foundations` slug).

### 2. New verb `ground` (mirrors `relate`)

```
inquiry-weave ground --episode <ref> --foundation <slug>
                      [--source repo|package] [--issue owner/repo#N] [--dry-run]
```

- Validates the packet exists (repo `foundations/<slug>/` or `@miadi/foundations` manifest).
- Appends to `weave.yaml`/`.weave.yaml` (append-if-missing, never overwrite) and to the
  artefact's `AGENTS.md` back-link (`grounded by foundation <slug>`), matching `relate`.
- `--dry-run` previews with `would ground:` and writes nothing (per the global dry-run contract).

### 3. `register` projects a foundation edge into medicine-wheel

`inquiry-weave register` gains a `miadi.foundation-ref.v1` record + a `grounds` edge from the
foundation node to the episode node (`chronicle:<episode-dir>`), so forgewright renders the
grounding on the episode card. Metadata-only, fail-open — identical guarantees to the existing
inquiry-weave registration (jgwill/Miadi#490).

### 4. Schema companion (`@miadi/episodic-memory-schema`)

`EpisodeManifestEntry` gains an **optional** field so both renderers read groundings identically:

```ts
/** Foundation packets this episode declares as its academic grounding. */
foundations?: FoundationRef[]
```

`FoundationRef = { slug: string; fields?: string[]; issue?: string; source: "repo" | "package" }`.
Optional and additive → backward-compatible; the enumerator (`catalog.ts`) fills it from
`weave.yaml`, keeping the read-side unforked.

## Boundaries / non-goals

- No packet authoring — `ground` records a relation to an existing packet only.
- No IAIP absorption; no change to the three existing identities.
- Whether groundings live on the episode, the issue, or the artefact primarily is settled at
  implementation: this proposal writes them wherever `relate` already writes, keyed by episode.

## Structural tension resolved

Between grounding that is **narratively asserted** (prose says "this stands on field X") and
grounding that is **structurally woven** (machine-readable, renderable, queryable). The `ground`
verb + `foundations:` block turns a claim into a relation the chronicle can show and QMD can index.

## Decision requested

Approve the surface (verb name `ground` vs `relate --foundation`; block shape; schema field), then
implement behind the existing dry-run/register guarantees. Until then this file is proposal-only.
