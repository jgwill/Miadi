# Hermes-Agent Submodule and Fork Policy

**Framework**: RISE v1.0
**Status**: Adopted (ep141, 2026-07-18 — see Resolution Record below)
**Scope**: How `runtime/hermes-agent` is brought into Mighty Eagle — submodule mechanics, fork decision, and pin policy
**Tracking**: `jgwill/Miadi#254`
**Parent spec**: `00-hermes-agent-runtime-master.spec.md`

---

## Desired Outcome

When the decision to add `runtime/hermes-agent` is taken, there is a clear, agreed policy for:
- whether to point at upstream Hermes-agent or a Miadi fork
- how to pin the submodule to a known-good commit
- how to upgrade the pin without breaking the adapter layer
- what git operations are safe on this boundary

---

## Current Reality

- `runtime/hermes-agent` does not yet exist in this repo.
- The reference implementation lives at `/workspace/repos/miadisabelle/hermes-vscode`.
- No fork of upstream Hermes-agent has been registered under the Miadi org.
- The ACP preset contract (`contracts/04-acp-session-preset-contract.spec.md`) is the most concrete coupling point currently defined.

---

## Structural Tension

### Tension A: Upstream vs. Fork
- Pointing at upstream gives free upgrades and no maintenance burden.
- Forking gives control over Miadi-specific patches but creates a divergence surface.

**Resolution signal**: fork only if a Miadi-specific patch cannot live in the adapter layer.

### Tension B: Pinned SHA vs. Pinned Tag
- A SHA pin is maximally reproducible but opaque — no human-readable intent.
- A tag pin communicates intent but can be moved upstream (force-push).

**Resolution signal**: prefer signed tags or verified SHAs; document the reason for the pin in a `runtime/hermes-agent/.miadi-pin` file.

### Tension C: Submodule vs. Vendored Copy
- A submodule preserves the upstream identity and makes `git log` on the boundary legible.
- A vendored copy removes git complexity but silently diverges.

**Resolution signal**: submodule is the default; vendor only if the runtime must be patched heavily and upstream is inactive.

---

## Proposed Shape

### Step 1 — Decide: upstream or fork

| Condition | Action |
|---|---|
| No Miadi-specific patches needed in runtime internals | point submodule at upstream |
| One or more patches needed that cannot live in the adapter | create a Miadi fork, register it, point submodule there |

### Step 2 — Add the submodule

```bash
git submodule add <repo-url> runtime/hermes-agent
git submodule update --init --recursive
```

Create `runtime/hermes-agent/.miadi-pin`:
```
pinned: <SHA or tag>
reason: <one sentence>
issue: jgwill/Miadi#254
date: <YYYY-MM-DD>
```

### Step 3 — Adapter isolation check

Before committing, verify:
- no import of runtime internals from outside `runtime/hermes-agent/`
- adapter entry points are documented in `runtime/hermes-agent/adapter/README.md`
- ACP session surface matches the contract in `contracts/04-acp-session-preset-contract.spec.md`

### Step 4 — Pin upgrade path

To upgrade:
```bash
cd runtime/hermes-agent && git fetch && git checkout <new-SHA-or-tag>
cd ../.. && git add runtime/hermes-agent && git commit -m "chore(runtime): upgrade hermes-agent pin to <tag> #254"
```

Update `.miadi-pin` with new SHA, reason, and date.

---

## Acceptance Criteria

- `runtime/hermes-agent` is present as a git submodule (not a loose directory).
- `.miadi-pin` exists and is committed alongside the submodule pointer.
- No upstream internals are imported directly from Miadi application code.
- The adapter layer translates all Miadi-to-runtime calls.
- Upgrading the pin does not require changes outside `runtime/hermes-agent/` and `runtime/hermes-agent/adapter/`.

---

## Resolution Record (ep141 — jgwill/Miadi#493)

The open questions closed when the boundary became real:

- **Upstream URL**: `https://github.com/NousResearch/hermes-agent.git` — the
  submodule points at upstream directly. Per Tension A's resolution signal,
  no fork: every Miadi-specific behavior lives in the adapter layer
  (`runtime/hermes-plugins/miadi/`, `.github-hooks/handlers/mightyeagle_dispatch.sh`).
  The old `miadisabelle/hermes-agent` fork is historical reference only.
- **Fork registration**: not needed for landing; revisit only if a patch
  cannot live in the adapter layer.
- **Pin file location**: **parent repo**, at `runtime/hermes-agent.miadi-pin`
  (sibling of the submodule path). A parent repo cannot track a file inside
  a submodule it does not own; the sibling file travels with the submodule
  pointer in the same commits.
- **First pin**: `06c72970` (v0.18.2) — the SHA the eury MightyEagle daemon
  runs and Ilex's Yaupon is checked out to. One verified runtime across
  submodule, service, and devices.
