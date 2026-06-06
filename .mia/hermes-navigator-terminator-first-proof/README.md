# Hermes Navigator Terminator-First Proof

Tracking issue: `jgwill/Miadi#300`

## Current Reality

Guillaume is already using GNOME Terminator for multi-pane terminal work. The
Hermes Navigator problem is immediate: too many terminal sessions exist across
repositories, and they are not visibly grouped into a usable operator scene.

Local IronSilk smoke tests show this is not only conceptual:

```bash
python -m pytest runtime/hermes-navigator/tests -q
```

Result on 2026-05-08: `132 passed`.

From `runtime/hermes-navigator`:

```bash
python -m hermes_navigator.cli ecf observe --format json
python -m hermes_navigator.cli focus miadi --desktop --format json
```

Observed result: desktop window observation works against the current terminal
environment, including Terminator/Konsole windows. The `focus miadi --desktop`
path grouped nine Miadi-related windows with confidence data.

## Recommendation

Use Terminator as the first proof target because it is the terminal Guillaume
already works in. Keep WezTerm as a future adapter candidate for stronger
cross-platform scripted launch and mux control. Do not block the first visible
Navigator proof on a terminal migration.

## Workspace Recipe Vocabulary

A workspace recipe is a saved launch or recognition plan: name, universe,
repository roots, expected terminal windows or panes, commands, tags, and local
overrides. It is not the same thing as an `<owner>/workspace` repository.

"Both" means repo-local templates plus user-local overrides:

- repo-local recipes document the intended shared scene for agents and humans;
- `~/.hermes/workspaces/` can hold machine-specific paths, preferences, and
  private launch details;
- shared recipes must remain usable without relying on private home-directory
  permissions.

## First Proof Slice

The next Navigator slice should produce a human-readable consolidation report
from the live desktop:

1. detect IronSilk, Miadi, and Mighty Eagle terminal windows from title/cwd;
2. group by universe/repository;
3. show focused, stale, duplicate, and unmapped terminal sessions;
4. print a short suggested action list;
5. keep JSON output available for agents.

This gives Guillaume something visible now while preserving the later WezTerm
adapter path.

## Mighty Eagle Contract Relation

The Mighty Eagle miadi-agent contract is the staged spec bundle that defines how
Miadi-Agent launches, orchestrates sessions, separates responsibilities, and
hands work between runtime and platform surfaces.

It matters because Navigator should prepare or observe the workstation while
miadi-agent governs the runtime session once work begins. Terminal adapters are
substrates; they should not become hidden runtime policy.
