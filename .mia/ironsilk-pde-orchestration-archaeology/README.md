# IronSilk PDE Orchestration Archaeology

## Purpose

This dossier records the experiment around turning Guillaume's IronSilk mission
prompt into a parent PDE, child PDE tree, GitHub issue lineage, and commit-by-step
evolution trail.

The goal is not only to update `AGENTS.md`. The goal is to preserve enough
process evidence that a later pass can decompile the session into:

- a reusable orchestration-kit pattern
- a LangChain/LangGraph-style decomposition example
- a RISE proposal path for QMD personas and human consultation
- reliability improvements for future autonomous Mia workspace sessions

## Current Artifacts

- Parent PDE: `.pde/2605041038--0f14dbde-7621-4dc5-92c1-e67a4ff428b3/`
- Child PDE count: 12 plus 1 QMD-informed follow-up
- Engine: `codex`
- Tooling: `miaco decompose run --engine codex`
- Parent issue: `jgwill/Miadi#296`
- Experiment status: initial tree committed; QMD ambiguity pass in progress

## Working Rule

Canonical PDE artifacts live in `.pde/`. Reflection, recommendations, issue
drafts, and archaeological notes live here in `.mia/`.

Each future content-edit step should be committed with `jgwill/Miadi#296` or a
more specific linked issue reference so the evolution remains reconstructable
from git history and issue comments.

## Issue Comment Reliability

When posting issue comments that contain backticks, code spans, shell snippets,
or GitHub references, write the body to a temporary file and use `gh issue
comment --body-file`. Inline `--body` strings can be corrupted by shell
expansion, which weakens the archaeological trail.
