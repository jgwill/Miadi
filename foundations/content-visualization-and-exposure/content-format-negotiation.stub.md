# Field: Content Format Negotiation (STUB)

**Tension to Resolve**: HTTP content negotiation (single resource, multiple formats) vs. REST principles vs. custom API patterns (the `?raw=1` mode).

**What This Field Should Cover**:
- REST representational state transfer (Fielding 2000)
- HTTP Accept header negotiation patterns
- MIME type handling and media type registration
- Content transformation pipelines (HTML → Markdown → raw text)
- Caching implications of multi-format serving

**Related Artifact**: `miaco decompose run --strategy=standard|iterative-refinement|adversarial-consensus`  
The view system's three modes (HTML, Markdown, raw) are analogous to decomposition strategy selection—same intent, different representations. This field should explore how intent-to-format mapping relates to intent-to-strategy mapping.

**Sources Needed**:
- Fielding, Architectural Styles (REST / content negotiation)
- RFC 7231 (HTTP semantics and content negotiation)
- MDN Web Docs (Accept header, content negotiation)

**Engineering Question**: Should `/v?raw=1` evolve into proper HTTP Accept header negotiation, or stay as an explicit mode toggle?

---

**Status**: 🌱 Stub — tension identified, sources referenced, future work scoped.
