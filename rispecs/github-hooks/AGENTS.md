# AGENTS.md - rispecs/github-hooks

## Status: MIGRATING → OpenClaw (2026-03-29)

This webhook pipeline is migrating to OpenClaw's hooks system.

**Read `MIGRATION.md` in this folder** — it inventories every hook, what worked, what didn't, and the exact OpenClaw equivalents.

**Read the OpenClaw-side spec**: `/workspace/repos/miadisabelle/mia-openclaw/rispecs/webhook-narrative-intelligence-migration.spec.md`

These two documents are a **cross-pollination pair** — written on the same day from both sides of the migration.

## Original Context

Based on `/.github-hooks/*` and what they do along with `app/api/workflow/webhook/route.ts` (the receiver), `lib/github-webhook-etl.ts` (the transform), and `lib/stc-bot-detector.ts` (STC mention detection).

The 'newsessionuuid' flow connects to `app/api/pde/decompose/route.ts` and what 'miadi-code/pde' offers.

## Ref
- miadisabelle/workspace-openclaw#48
- jgwill/Miadi#226
