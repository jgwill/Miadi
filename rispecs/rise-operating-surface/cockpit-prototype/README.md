# RISE Operating Surface — Cockpit Prototype (spike, `jgwill/Miadi#428`)

A small, runnable projection of the **WorkspaceCockpit** contract. It exists so the
RISE Operating Surface is something you can *open and read* — a viewport over runtime
truth, not another isolated pane or provider wrapper.

This is a **spike**, not a placement decision. It does not decide whether the real
cockpit lives in `packages/tide`, a Miadi-Agent adapter, or a Hermes Navigator surface
(that is the open question in
`../../miadi-code/miadi-agent/contracts/06-workspace-cockpit-runtime-composition-contract.spec.md`).
It only proves the contract reads as an operating surface.

## What it shows

It renders the canonical fixture
`../../miadi-code/miadi-agent/contracts/fixtures/workspace-cockpit.v1.example.json`
as six lanes:

| Lane | WorkspaceCockpit field |
| --- | --- |
| 🧭 Runtime Truth & Session | `runtime_truth` + `operator_projection.layout` + `workspace_id` |
| 🎯 Focus & Breadcrumbs | `operator_projection.focus` / `.breadcrumbs` |
| 🚦 Provider Boundary & Human Gates | `runtime_truth.provider`, `operator_projection.visible_boundaries`, `gates` |
| 🧬 Lineage & Evidence | `lineage.issues / pde_paths / chronicle_refs / artifacts` |
| ✅ Tomorrow Test | acceptance criteria from contract `06`, as a saved checklist |

The header strip shows the contract identity (`workspace_id`, `schema_version`, `source`).

## Open it (the tomorrow test)

No server, no build, no network:

```bash
# from this directory
xdg-open index.html      # Linux
# open index.html        # macOS
```

Or just double-click `index.html`. The fixture is embedded in the file, so it works
straight off `file://`. Checklist ticks are remembered in the browser (`localStorage`).

## Keep it honest (re-sync + validate)

`index.html` carries a *mirror* of the canonical fixture. `render.mjs` is the only thing
that writes that mirror, and it refuses to write a fixture that does not validate against
the canonical schema:

```bash
node render.mjs          # validate fixture vs schema, then re-embed it into index.html
node render.mjs --check   # validate + assert the embedded copy is already in sync (CI / pre-commit)
```

`render.mjs` is zero-dependency (Node ≥ 16). The validator covers the subset of
JSON Schema that `workspace-cockpit.v1` uses (`const`, `enum`, `type`, `required`,
`pattern`, `minItems`, `minLength`, `additionalProperties:false`).

## Validate the contract sources directly

The verification path from contract `06` still holds:

```bash
# from repo root
python3 -m json.tool rispecs/miadi-code/miadi-agent/contracts/schemas/workspace-cockpit.v1.schema.json >/dev/null
python3 -m json.tool rispecs/miadi-code/miadi-agent/contracts/fixtures/workspace-cockpit.v1.example.json >/dev/null
git diff --check -- rispecs/rise-operating-surface
```

## Boundaries this prototype respects

- **Miadi owns the vocabulary.** Gas Town / BridgeMind (`#428`) are inspiration and
  limitation evidence only — never imported as canon.
- **The provider is a lane, not the product.** Provider identity is shown as a bounded
  lane, visibly separate from Miadi-Agent identity.
- **Truth has a source.** Runtime state is shown with its `truth_source`; the cockpit is
  a projection of that source, not screen-scraped vibes.
- **Gates cannot be hidden by a pretty UI.** The human gate is rendered as an explicit
  hold/clear state with its reason.

## To project a different workspace

Point the canonical fixture at real runtime truth (or add a sibling fixture and swap the
path in `render.mjs`), then run `node render.mjs`. Anything that validates against
`workspace-cockpit.v1.schema.json` will render.
