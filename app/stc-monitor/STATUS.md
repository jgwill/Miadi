# stc-monitor — superseded, and by what

**Status as of 2026-09-28: this page is an early manifestation of work that now
continues in `miadisabelle/asterion`.** Do not build on it. Do not delete it
yet either: it is still the only surface rendering the charts this repository
writes.

## What it does today

`app/api/workflow/webhook` receives GitHub issue events and writes
coaia-narrative JSONL into `.coaia/` — `jgwill-Miadi.jsonl` (101 KB, last
written 2026-09-20), `charts.jsonl`, the `milestone-*` files — plus the flat
`STCISSUE.md`. This page reads them through `lib/stc/` and renders a list.

Named for replacement in jgwill/Miadi#679, point 14.

## What replaces it

Asterion (`miadisabelle/asterion`, live at asterion.jgwill.com) holds the same
records as structural tension charts with action steps, narrative beats,
telescoping, a graph and an append-only event log, and renders them.

Since 2026-09-22 it can import any coaia-narrative JSONL:
`app/scripts/import-coaia-jsonl.mjs`. Every projected row carries
`external_source` and `external_id`, so re-importing updates rows instead of
duplicating them.

The proposal for keeping it in sync without a person running that script —
one mapper, an HTTP door plus a scheduled read, and a registry keyed by
project — is in `miadi-chronicle` episode 060, as
`asterion-bridge-proposal.html` in that vessel. Open decisions are coded D3,
D4 and D5 in that page.

## The work in flight

- miadisabelle/asterion#9 — what this surface is and how it relates to
  `coaia-narrative` and to this page
- Episode 060 of the chronicle carries its own chart for this work,
  `chart_1790628203493`, visible on asterion.jgwill.com
- `.coaia/jgwill-Miadi.jsonl` is **not** published to Asterion (William,
  2026-09-28): it holds the titles of this private repository's issues, one
  webhook line each, and Asterion's sites are public. This page retires once
  the webhook writes one chart per issue into a file fit to publish.

🌸: A page nobody should extend still deserves a note saying where its work went.
