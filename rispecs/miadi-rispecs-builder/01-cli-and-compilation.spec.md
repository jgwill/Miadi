# Miadi Rispecs Builder — CLI and Compilation Contract

## Desired Outcome

The builder makes specification context with one short invocation while still
offering precise source, output, and projection choices when a project needs
them.

## Discovery

- The working directory defaults to the invoking process's current directory.
- The source defaults to `<cwd>/rispecs`.
- The output defaults to `<cwd>/.miadi/rispecs`.
- Relative source and output values resolve from the selected working
  directory; absolute values retain their identity.
- Source and output trees do not overlap.
- Discovery includes regular files ending in `.md`, case-insensitively.
- Discovery descends through directories and does not follow symbolic links.
- Source paths use `/` separators in generated Markdown and manifest metadata.
- Paths are ordered lexicographically before any rendering begins.

An absent or non-directory source is an explicit failure naming the resolved
path. An empty source directory is a valid zero-source compilation.

## Projections

### Full

`full` writes `<output>/full/all.md`. It contains every discovered source in
the one deterministic order.

### Per subfolder

`per-subfolder` groups sources by their first path segment beneath the source
root and writes `<output>/per-subfolder/<portable-group-name>.md` for every
group. Nested descendants remain with their immediate top-level ancestor.

Root-level Markdown sources have no subfolder relation. When any exist, the
builder writes them together as `per-subfolder/_root.md`.

Two group names that would become the same portable output name produce an
explicit refusal instead of silently merging relations.

### All

`all` creates both projections through the same discovery result. It is the
default because it leaves whole-system and focused context available after one
invocation.

## Compiled Markdown

Every output begins with:

- the builder identity and version;
- projection and scope;
- source root and source count;
- a complete source index.

Every source body begins after a visible separator and a heading of the form:

```markdown
<!-- miadi-rispecs-source -->
## Source: `relative/path/to/spec.md`
```

The source bytes are otherwise carried as Markdown, with a terminal newline
normalized so adjacent documents cannot collapse into each other. No build
timestamp enters the document.

## Manifest

Every build writes `<output>/manifest.json` with a versioned schema containing:

- builder identity and selected mode;
- resolved working, source, and output paths;
- total and root-level source counts;
- group names, counts, and output names;
- each produced projection, relative output path, and contributing sources.

The manifest describes outputs made by that invocation. Existing unrelated
files are neither deleted nor claimed.

## CLI Surface

```text
miadi-rispecs-builder [build] [options]
miadi-rispecs-builder inspect [options]
miadi-rispecs-builder mcp [--cwd <path>]
```

- `build` performs compilation and is the default command.
- `inspect` performs discovery and returns the planned groups without writing.
- `mcp` starts the sibling MCP surface over stdio.
- `--mode` accepts `full`, `per-subfolder`, or `all`.
- `--cwd`, `--source`, and `--output` select paths.
- `--json` emits the complete machine-readable result.
- help and version invocations perform no discovery or writing.

Unknown commands, options, modes, missing option values, and filesystem
failures return a non-zero status with a concise reason on stderr.

## Creative Advancement Scenarios

### Whole repository parity

**Desired Outcome:** An implementation agent can see every specification as one
traceable context.

**Current Reality:** The corpus is distributed across a directory tree.

**Natural Progression:** The agent invokes the default build and reads
`full/all.md`; source headings identify the contract behind each decision.

**Achieved Outcome:** Whole-system parity work proceeds from one document
without losing source provenance.

### Focused component parity

**Desired Outcome:** An agent can work within one specification domain without
loading the entire corpus.

**Current Reality:** Relevant files may be nested several levels below one
immediate subfolder.

**Natural Progression:** Per-subfolder compilation gathers that whole subtree
under one named Markdown document.

**Achieved Outcome:** The agent receives an adequate focused context whose
nested source relations remain explicit.
