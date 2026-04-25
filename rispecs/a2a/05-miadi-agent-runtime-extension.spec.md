# Miadi-Agent Runtime Extension Pointer

**Document ID**: `a2a-miadi-agent-runtime-extension-v1.0`
**Status**: Pointer / Navigation Spec

---

## Purpose

This document connects the root A2A specification family to the Miadi-Agent runtime boundary work.

The root `rispecs/a2a/` family describes the implementation-neutral collaboration substrate already present in Miadi.

The Miadi-Agent runtime interpretation now lives at:

- `/src/Miadi/rispecs/miadi-code/miadi-agent/a2a/SPEC.md`
- `/src/Miadi/rispecs/miadi-code/miadi-agent/a2a/STATUS.md`

---

## Why this pointer exists

A2A has two distinct architectural meanings:

1. **Foundation meaning** — broker, tracer, HTTP routes, session inheritance, and observability.
2. **Runtime boundary meaning** — how Miadi hands real work into `runtime/hermes-agent` and receives structured continuation back.

Without this pointer, readers may understand the queue mechanics while missing the runtime-extension intent.

---

## Reading order

1. `00-a2a-master.spec.md` for the foundation
2. `04-session-inheritance-and-agent-handoff.spec.md` for continuation semantics
3. `/src/Miadi/rispecs/miadi-code/miadi-agent/a2a/SPEC.md` for the Miadi-Agent runtime boundary interpretation

---

## Current design stance

- Keep `rispecs/a2a/` implementation-neutral.
- Put Miadi-Agent-specific runtime decisions under `rispecs/miadi-code/miadi-agent/a2a/`.
- Treat `runtime/hermes-agent` as the primary externalized runtime target for this extension path.
