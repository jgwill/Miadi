# Miadi Rispecs Builder — MCP Surface Contract

## Desired Outcome

An AI agent can inspect, build, discover, read, and act from compiled RISE
specifications without leaving its MCP conversation or learning a second
compiler contract.

## Boundary

The MCP server is a thin stdio front over the same inspect and build operations
used by the CLI and library. It owns protocol schemas, resource addressing, and
the implementation prompt. It does not own Markdown discovery or rendering.

The server roots its resources in the working directory established when it
starts. A tool may select another source or output for a one-off build, but that
does not silently relocate the server's resource identities.

## Operations

### `rispecs_inspect`

A read-only, idempotent tool returning the resolved source/output paths, source
list and counts, root-file count, and per-subfolder plan. Optional source and
output paths follow the compilation path rules.

### `rispecs_build`

An idempotent file-writing tool accepting optional source, output, and mode.
Mode defaults to `all`. Its result is the library build result, including every
written path and its contributing sources.

Tool failures return MCP error content with the concrete filesystem or input
reason. They do not report a successful empty build when discovery failed.

## Resources

| URI | Content |
|---|---|
| `rispecs://manifest` | latest manifest; before a build, a live read-only inspection marked `built: false` |
| `rispecs://compiled/full` | `<output>/full/all.md`; before a build, instructions naming the build tool |
| `rispecs://compiled/per-subfolder/{name}` | one generated per-subfolder Markdown document |

The per-subfolder resource template enumerates all generated Markdown documents
that currently exist in the server's per-subfolder output directory. Resource
content declares `text/markdown`; the manifest declares `application/json`.

## Prompt

`implementation_from_rispecs` creates an implementation-parity instruction with
an optional focus. It guides the agent to:

1. inspect, then build both projections;
2. read the manifest and smallest adequate compilation resource;
3. name Desired Outcome and Current Reality before editing;
4. trace implementation decisions to the source paths in the compilation;
5. verify behavior with the codebase's own tests;
6. state remaining parity explicitly.

The prompt does not claim that compilation proves parity. It establishes the
context and evidence path through which parity can be advanced and verified.

## Protocol Evidence

An in-memory MCP client can initialize the server and prove that:

- both tools are listed and callable;
- a build creates readable full and per-subfolder resources;
- the manifest resource is present;
- the resource template enumerates generated groups;
- the prompt carries its optional focus and the RISE tension language;
- all surfaces announce the same package version.
