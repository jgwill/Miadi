# package `@miadi/foundations-wampum-narrative-engine`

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

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- The canonical foundation lives at `foundations/wampum-narrative-engine/`. To update: `pnpm sync`
  (re-copy the prose), `pnpm build`, bump, publish.
- `NOTICE.md` ships by design and must travel with any presentation.

### Provenance

- **Pull request:** https://github.com/jgwill/Miadi/pull/440
- **Issue lanes:** foundations `jgwill/Miadi#437` · NCP bridge `jgwill/Miadi#438` · package surface `jgwill/Miadi#439`
- **Origin artifact:** the Wampum Narrative Engine Android/Gemini prototype, `pto-wampum-belt-sequencing-non-linear-storytelling2606`
- **Chronicle episode:** Miadi Chronicle Episode 057 — *Miadi Wampum Narrative Engine Foundations*
- **Method:** `deep-research-foundations` (Research Diamond; live-web-verified + local-source-grounded)

