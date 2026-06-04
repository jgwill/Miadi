# Content Visualization & Exposure Foundation Packet

**Related GitHub Issue**: jgwill/Miadi#388 (View System Refactoring)  
**Related RISE Spec**: `rispecs/view-system/view-system.spec.md`  
**Date Created**: 2026-06-01  
**Packet Status**: 🌱 Initial — three academic fields grounding the refactoring

---

## Purpose

This packet provides academic grounding for the view system refactoring (SiteChrome, ViewFilePage, raw API). The refactoring enables **three-mode content exposure** (rendered HTML, rendered Markdown, raw API) with **audience-aware UI** (distraction-free reading). This packet names the research traditions that justify these choices and explains engineering implications.

---

## Quick Reference: Fields Covered

| Field | Why It Matters | Key Concept |
|-------|---|---|
| **Information Visualization** | How to present file content to humans effectively | Progressive disclosure + visual hierarchy |
| **Content Format Negotiation** | Serving the same content in multiple formats to different consumers | Content negotiation (HTTP Accept header pattern) + API-first design |
| **Reading Interfaces & Cognitive Load** | How distraction-free UI supports comprehension and retention | Minimize extraneous load; hide chrome when reading |

---

## Packet Contents

- **`context-layer.md`** — Shared framing, MECE field decomposition, canonical terms
- **`intent-understanding.md`** — Why the view system refactoring exists, desired outcomes, structural tension
- **`information-visualization.md`** — Progressive disclosure, visual hierarchy, Shneiderman's mantra
- **`content-format-negotiation.md`** — Multiple rendering paths, API design, format handling
- **`reading-interfaces.md`** — Distraction-free design, cognitive load, screen real estate allocation
- **`source-ledger.yaml`** — Complete source list with DOIs, URLs, verification status

---

## For Quick Implementation Reference

Engineers implementing the view system should focus on:
1. **Distraction-free chrome** (SiteChrome hiding navbar on `/v` routes) — supported by cognitive load research
2. **Three rendering modes** (HTML iframe, Markdown component, raw API) — content negotiation pattern
3. **Safe path handling** — extension whitelist as a security gate
4. **Audience awareness** — different UI for different consumption contexts

See `intent-understanding.md` and field documents for full reasoning.

---

## Next Steps

- [ ] Live-verify sources (URLs, DOIs) — currently training-knowledge
- [ ] Add additional field if API design depth becomes critical: "API Design & HTTP Semantics"
- [ ] Cross-index with `foundations/knowledge-organization-archives-and-provenance/` if archival becomes relevant
