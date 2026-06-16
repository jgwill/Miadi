# @miadi/foundations-wampum-narrative-engine

A **beacon** package: a travelling copy of the Wampum Narrative Engine academic
foundation that consumers install to access the fields/sources/governance
without depending on the studio team.

## How to work here

- This package **mirrors**, it does not author. The canonical foundation is
  `foundations/wampum-narrative-engine/` at the repo root. Edit the foundation
  there; re-bundle here with `pnpm sync`.
- `src/manifest.ts` is the single source of truth for the curated index and the
  **governance block**. `manifest/fields.json` is its JSON mirror for non-JS
  consumers — keep them identical when you change the framing.
- `NOTICE.md` and the `governance` payload are **load-bearing**. Never drop them
  to "simplify" the API. A consumer presenting belt meanings without the notice
  is the failure mode this package exists to prevent.
- Zero runtime dependencies. Data is embedded so it works in an Android app, a
  web studio, or a node agent without filesystem access.

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Editing `foundations/*.md` here directly | Edit the canonical foundation, then `pnpm sync` |
| Changing `fields.json` but not `manifest.ts` (or vice-versa) | Update both; they must match |
| Asserting/"correcting" a belt meaning | Cite only; see `NOTICE.md` and OCAP/CARE |
