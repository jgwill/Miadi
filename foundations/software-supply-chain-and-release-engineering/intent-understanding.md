# Intent-Understanding — Software Supply-Chain & Release Engineering

**Date:** 2026-07-24

## Why this packet exists, now

A recurring, painful defect — pnpm's default supply-chain cooldown blocking the team's own
daily package deliveries — was resolved during this session, along with a latent deploy
outage hazard and un-versioned ops scripts. The *fix* is committed (jgwill/Miadi#521). This
packet exists so the **reasoning** does not evaporate into a commit message: it names the
recognized fields the decisions stand on, so the work is defensible to academic, engineering,
and stewardship audiences, and so no future agent silently reverts it (e.g., by reintroducing
a per-version pin).

## Intended audience

- **Engineers** designing dependency-quarantine policy or deploy scripts in Miadi / Mighty Eagle.
- **Stewards** (Kherix) assessing whether the decisions are intellectually sound.
- **Agents** working `scripts/ops/` or `pnpm-workspace.yaml` — the packet is their guardrail.

## Desired outcome

The two contributions — *trust-boundary-aware provenance-policy scoping* and *fail-safe
deployment state ordering* — are citable, grounded principles reusable beyond this repo,
not one-off tricks.

## Current reality (what existed before the packet)

The insight lived only in a commit message and a mission statement. There was no grounded,
citable record, and no guardrail against regression.

## Structural tension this packet resolves

Between an **un-grounded fix** (works, but undefended and forgettable) and a **grounded
principle** (defensible, transferable, regression-resistant). The packet is the tension's
resolution — it converts a local repair into named, sourced knowledge.

## Decisions this packet is expected to support

- Keep scope-glob exclusion; never revert to per-version pins.
- Keep fail-safe build-before-flip ordering in every deploy path.
- Version ops/config with the artifact; protect lockfile integrity.

## What success makes easier downstream

- A one-line citation when the same policy shape recurs (Gaia infra, orchestration-kit).
- Faster onboarding: the "why" is readable, not archaeological.
- A weavable grounding identity for `inquiry-weave` (see the proposed foundation relation).
