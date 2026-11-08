# KINSHIP - `jgwill/Miadi`

## `jgwill/mino-bimaadizi-daa--5c0bc8cb-008e-4b77-b194-a23f8869f247--260201` -cloned-> `/workspace/repos/jgwill/mino-bimaadizi-daa--5c0bc8cb-008e-4b77-b194-a23f8869f247--260201/`

* Potential source of conceptual integration in here

### mcp : `/src/.mcp.mino.json`


* The MCP for that tool for copilot gist sessions (for now)


## `MISSION_251231.md`

* Precede what would go into this file, in time, that file content would migrate in this file and because other agents relate to that file, we would simply write to come in this file for working on it.

## `avadisabelle/coaia-narrative` -submodule-> `/src/Miadi-18/lib/coaia-narrative/`

* Authoritative source for Structural Tension Chart schema (entities, relations, JSONL storage)
* Local type mirrors at `lib/coaia/` provide runtime independence
* STC bots (.github-hooks/stc/) consume coaia-narrative schema through local mirrors
* stc-monitor (app/stc-monitor/) displays charts via API endpoints that use coaia-narrative tools
* Related rispecs: `rispecs/coaia-narrative-integration/coaia-narrative-integration.spec.md`, `rispecs/coaia-narrative-integration/coaia-narrative-integration.kin.md`

## Coordination ground — `/workspace/JGWILL.md` (`jgwill/workspace`)

Guillaume's master coordination document. It consumes Miadi (narrative APIs,
A2A, MCP — JGWILL.md "Lineage") and Miadi does not depend on it in code.
This entry is kinship, not dependency: it names the circle this factory
sits in — companions (Mia/Miette/Ava/Tushell), Medicine Wheel circular
development, and the three spec layers (mia-code-server 71 rispecs,
medicine-wheel 21 packages, platform layer 9 rispecs).

## `miadisabelle/asterion` -born-from-> `packages/asterion` (proposed)

* Relation: **born-from** — the factory's event-driven surface (structural
  tension charts and state machines rendered as routes), grown inside this repo
  and proposed to stand as its own repository.
* Current reality (verified 2026-08-03): `packages/asterion` is untracked in
  `jgwill/Miadi`; its `package.json` names it `asterion@0.1.0`; the root
  `tsconfig.json` excludes it.
* Status: **pending William's consent** — the split and the public name are his
  to confirm; a new public name is a vote in a contested vocabulary.
