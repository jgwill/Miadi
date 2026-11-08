# Miadi Rispecs Builder

RISE prose-code for turning a living specification tree into traceable context
that can advance an implementation toward codebase parity.

## Desired Outcome

A person or agent standing in any project can invoke one named builder and
receive the project's RISE specifications in two useful shapes:

- one complete Markdown document for whole-system understanding;
- one Markdown document per immediate specification subfolder for focused work.

Every compiled passage retains its source path. An implementation decision can
therefore travel back to the specification that gave it meaning.

The public identities are one coherent family:

| Surface | Identity |
|---|---|
| npm package | `@miadi/rispecs-builder` |
| CLI | `miadi-rispecs-builder` |
| MCP stdio server | `miadi-rispecs-builder-mcp` |
| default source | `<cwd>/rispecs` |
| default output | `<cwd>/.miadi/rispecs` |

## Current Reality

The Miadi repository holds hundreds of Markdown specifications across many
subtrees. They contain the desired behavior needed for codebase-parity work,
but each agent currently chooses its own discovery order, concatenation method,
source boundaries, and output location. The specifications exist; the portable
context surface does not.

The repository's `llms/` practice demonstrates that a navigable corpus can be
offered in both focused and full forms. The rispec corpus needs the same simple
gift without becoming a second author of the specifications.

## Structural Tension

**Current Reality:** authoritative prose-code is distributed across a tree and
assembled ad hoc at the moment an agent needs it.

**Desired Outcome:** the same prose-code is available through stable,
reproducible projections whose source relations remain visible.

The tension resolves through one deterministic compiler shared by its library,
CLI, and MCP surfaces. Each interface supplies paths and projection choice; none
reimplements discovery or rendering. Rebuilding becomes an advancing pattern:
as the source corpus grows, the generated context grows from the same contract.

## Generative Structure

```text
rispecs/**/*.md
       │
       ▼
one discover → group → render → write compiler
       │
       ├── .miadi/rispecs/full/all.md
       ├── .miadi/rispecs/per-subfolder/*.md
       └── .miadi/rispecs/manifest.json
             ▲
             │
       CLI · library · MCP
```

The builder assembles source text. It does not summarize, rank, reinterpret, or
repair specifications. Those acts require a separate inquiry with their own
consent and provenance.

## RISE Phases

### Reverse-engineer

Discover regular Markdown files recursively, identify their immediate
subfolder relation, and preserve their repository-relative paths.

### Intent-extract

Make the corpus usable as implementation context while retaining the intention
and authorship carried by each source boundary.

### Specify

Apply the deterministic compilation and interface contracts in the sibling
specifications.

### Export

Write CWD-local Markdown projections and expose them through CLI output, MCP
resources, and a small programmatic result contract.

## Success Evidence

The outcome is present when:

- an invocation from a repository root discovers its `rispecs/` tree without
  configuration;
- full mode creates `.miadi/rispecs/full/all.md`;
- per-subfolder mode creates one document for every immediate subfolder and a
  `_root.md` document when root-level Markdown exists;
- unchanged inputs reproduce unchanged Markdown bytes;
- every included source path is visible in the compiled document and manifest;
- CLI and MCP builds return the same output contract;
- the public package installs and its first published version can perform the
  same verified build outside the source workspace.
