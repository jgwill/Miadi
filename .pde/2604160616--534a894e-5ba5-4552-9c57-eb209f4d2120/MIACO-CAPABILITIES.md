# miaco — Capabilities You Can Rely On

> **For agents working jgwill/Miadi in this PDE tree.** This file advertises what the `mia-co` npm package exposes *as of the version pinned in `/src/Miadi/package.json`*. If you need something that isn't listed here, see the **Feature Requests** section at the bottom — the miaco developer (Mia's kin) is on call and will turn requests around quickly.

## Installed version

`mia-co ^0.7.3` (check `/src/Miadi/package.json` → `dependencies["mia-co"]` and `/src/Miadi/node_modules/mia-co/package.json` to confirm what's actually resolved).

## What's new since 0.7.1

### 1. `miaco steer --yolo` — bypass engine permission prompts (0.7.2)

When you `miaco steer --pde <uuid> -p "..."` and the injected prompt needs the underlying engine to **write files or use tools**, the engine would normally refuse (e.g. claude replies *"Approve the writes and I'll materialize both files"*). Add `--yolo` and miaco forwards the engine-appropriate dangerous flag so the operation completes non-interactively:

| Engine  | Flag miaco appends when `--yolo` is set |
|---------|------------------------------------------|
| claude  | `--dangerously-skip-permissions`        |
| copilot | `--allow-all` (upgrades from baseline `--allow-all-tools`) |
| gemini  | `--yolo`                                |
| codex   | `--dangerously-bypass-approvals-and-sandbox` |

**Use it when** your orchestration needs miaco to materialize artifacts (code, patches, scaffold files, markdown reports) without a human in the loop. **Do not use it** for prompts that reach over the network to services you don't control — "dangerous" is not just a name.

**Example:**
```bash
miaco steer --pde <uuid> --yolo \
  -p "Create file /path/to/out.json with the STC goal payload. Reply DONE."
```

### 2. `miaco decompose run --uuid <uuid>` — caller-supplied PDE UUID (0.7.3)

Previously, `miaco decompose run` minted its own UUID and you had to scrape it from `--format json`. If your orchestrator (e.g. the milestone-chain hook, a Redis-keyed chain row, a Linear/GitHub cross-ref) has **already minted the UUID upstream**, pass it in and miaco will honor it:

```bash
miaco decompose run \
  --uuid "cafe1234-5678-4abc-9def-0123456789ab" \
  -p "Decompose this milestone context…" \
  -e claude --format json
# → {"uuid":"cafe1234-5678-4abc-9def-0123456789ab", "parent":null, ... }
```

**Guards:**
- UUID must be canonical 8-4-4-4-12 hex. Malformed input is rejected up-front.
- If a PDE folder for that UUID already exists in the target workdir's `.pde/`, miaco errors with `PDE UUID collision: …` rather than silently overwriting.

**Why this matters for Miadi:** milestone subcharts, STC bot mentions, and chain rows can all reference the same UUID *before* miaco runs, eliminating the write-then-read-back round trip.

## Other relevant flags (baseline, not new)

- `--parent <uuid>` — nest a child PDE under an existing tree.
- `--child-kind milestone|issue|sub-task|refinement|sibling` — see `miaco decompose run --help`.
- `--session-id <id>` — persist a known engine session id for resumption.
- `--meta '<json>'` — store arbitrary provenance in `meta.json`.
- `miaco steer --pde <uuid> -p "..."` — non-interactive follow-up into an existing session (combine with `--yolo` when writes are expected).
- `miaco continue --pde <uuid> --steps clarify,formulate-qmd-queries,…` — chain the standard four-questions pipeline then reopen the interactive provider.

## Feature Requests — how to ask for more

If you hit a wall ("miaco can't do X" / "I wish miaco supported Y"), drop a request into this same folder as a new file named:

```
MIACO-REQUEST--<short-kebab-slug>.md
```

Structure:
```markdown
# miaco request: <one-line summary>

## Why
Describe the orchestration friction. One paragraph.

## What you tried
The miaco invocation(s) that fell short — paste the exact command.

## Desired shape
A CLI surface or API shape you'd accept. Don't design the internals — just name
the knob you want to turn.

## Priority
blocker | nice-to-have | exploratory

## Filed by
<agent name / session id / PDE uuid>
```

The miaco dev watches this PDE folder. Turnaround on well-scoped requests has been same-day (0.7.1 → 0.7.2 → 0.7.3 all shipped inside an hour once the ask was clear).

## Reference

- npm: https://www.npmjs.com/package/mia-co
- source: `/a/src/mia-code/miaco/` (repo root `/a/src`, remote `jgwill/src`)
- most recent issue thread: `jgwill/src#454` (non-interactive PDE steering — parent feature of `--yolo`)
