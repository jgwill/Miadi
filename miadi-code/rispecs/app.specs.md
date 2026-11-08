# Miadi-Code "Mighty Eagle" — Application Specifications

> Master specification index for miadi-code next-generation refactoring
> Codename: Mighty Eagle
> Lineage: IAIP/lib/pde → mcp-pde → miadi-code/src/mcp-pde → Mighty Eagle

## Creative Intent

Miadi-Code enables developers to create multi-perspective prompt analysis where every interaction passes through three interpretive perspectives (Mia/Engineer, Miette/Story, Ava/Ceremony), and decompositions naturally generate inquiries enriched by each perspective's lens.

## Specification Index

| # | File | Component | Status |
|---|------|-----------|--------|
| 1 | `pde-inquiry-routing.spec.md` | PDE + Inquiry-Routing with Three-Perspective enrichment | PROPOSED |
| 2 | `core.spec.md` | Three-Perspective processor (Mia/Miette/Ava) | PLANNED |
| 3 | `pde-integration.spec.md` | Embedded mcp-pde engine + webhook dispatch | PLANNED |
| 4 | `coaia-jsonl.spec.md` | STC conversion using CoaiaEntity/CoaiaRelation types | PLANNED |
| 5 | `engines.spec.md` | Multi-engine support (Claude, Gemini, Ollama) | PLANNED |
| 6 | `dashboard.spec.md` | Terminal dashboard for session state | PLANNED |

## Lineage Map

\`\`\`
IAIP/lib/pde/types.ts (canonical DecompositionResult)
  │
  ├── mcp-pde v2.0.1 (MCP server, CLI)
  │     ├── coaia-pde v0.1.1 (StcMapper → JSONL)
  │     │     └── coaia-narrative v0.7.0 (storage, MCP API)
  │     │           └── coaia-visualizer v1.5.5 (Next.js render)
  │     │
  │     ├── mia-code/miaco (CLI: decompose + stc + chart + inquire[planned])
  │     │     └── widget/mia-tools (Pi extension: pde_decompose, stc_*)
  │     │
  │     └── miadi-code [THIS REPO] (embedded PDE + Three-Perspective + webhook)
  │           └── Mighty Eagle: + inquiry-routing with perspective enrichment
  │
  ├── ava-langchain-prompt-decomposition (chain primitives)
  │     └── ava-langchain-inquiry-routing (InquiryGenerator/Router/Enricher/Formatter)
  │           └── ava-langgraph-inquiry-routing-engine (StateGraph with ceremony_hold)
  │
  └── workspace-openclaw (origin of inquiry-routing concept, .mw/ pattern)
\`\`\`

## Sibling Relationships

- **mia-code/miaco**: CLI-native sibling. miaco does decompose → inquire → stc convert as CLI commands. Mighty Eagle does the same through Three-Perspective lenses with webhook dispatch.
- **ava-langchain-inquiry-routing**: Chain primitive sibling. Provides InquiryGenerator/Router/Enricher/Formatter that Mighty Eagle can consume or parallel.
- **ava-langgraph-inquiry-routing-engine**: Graph orchestration sibling. Its ceremony_hold pattern maps to Ava's ceremony perspective's relational gate.

## How to Use These Specs

1. Read `pde-inquiry-routing.spec.md` for the primary new capability
2. Each PLANNED spec will follow RISE framework format
3. Another LLM can implement any component from its spec alone (codebase-agnostic)
4. Specs reference each other by filename, not by file path

## Advancement Targets

These specs serve mia-pi-mono and mia-openclaw advancement:
- **mia-pi-mono**: Mighty Eagle patterns inform how pi coding-agent gains PDE-first workflow
- **mia-openclaw**: Three-Perspective inquiry enrichment informs extension architecture for relational accountability
