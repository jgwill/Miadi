# R1 — Domain Detection RISE Spec
<!-- Ref: jgwill/Miadi#265; PR: jgwill/Miadi#267 -->

**Version:** 1.0
**Status:** Draft
**Issue:** [jgwill/Miadi#265](https://github.com/jgwill/Miadi/issues/265)
**PR:** [jgwill/Miadi#267](https://github.com/jgwill/Miadi/pull/267)
**Parent:** `rispecs/tide-runtime/00-tide-runtime-master.spec.md`
**Date:** 2026-04-29

---

## Core Creative Intent

Domain Detection enables William to **create instant orientation** — the ability to know, with quantified confidence, which development domain any terminal, pane, or process belongs to, without remembering or checking manually.

The detector transforms an environment of implicit signals (paths, tmux names, git remotes, env vars) into explicit, scored, queryable domain identities.

---

## RISE Analysis

### R — Reverse-engineer Current Reality

- tmux panes have working directories that carry path-domain relationship (implicit)
- tmux session/window names may follow naming conventions (`miadi-*`) — inconsistently
- git remotes encode repository identity reliably when present
- `HERMES_DOMAIN` env var does not exist yet — must be taught/adopted
- No confidence scoring exists; it's human intuition
- Manual check: `pwd`, read prompt, check git remote — 3-10 seconds per pane

### I — Intent-extract

William wants to **create an always-known identity layer** on top of his terminal environment. The goal is not to fix naming inconsistency but to create a detection engine that works even when conventions aren't followed — falling back gracefully through a priority chain of signals.

### S — Specify

See sections below.

### E — Export

- Python module: `tide_runtime/domain_detector.py`
- Config: `~/.miadi/navigator/domains.yml`
- API surface: `detect_domain(pid|cwd|tmux_pane) → DomainMatch`

---

## Domain Identity Model

```python
@dataclass
class DomainConfig:
    name: str                    # canonical name: "miadi"
    aliases: list[str]           # ["main", "mia"]
    roots: list[str]             # ["~/src/Miadi", "~/work/Miadi"]
    remotes: list[str]           # ["github.com/jgwill/Miadi"]
    env_var: str | None          # "MIADI_DOMAIN" (optional per-domain override)
    tmux_pattern: str | None     # "miadi-*" glob pattern
    direction: str | None        # east | south | west | north | center (UI/R10)
    relations: list[DomainRelation]  # optional R10 learning/parity edges

@dataclass
class DomainMatch:
    domain_id: str             # canonical name matched
    confidence: int              # 0-100
    signal_type: str             # "EXPLICIT" | "TMUX_NAME" | "GIT_REMOTE" | "PATH_PREFIX" | "HEURISTIC"
    source_detail: str           # what exactly matched (e.g., "/home/w/src/Miadi/rispecs/")
```

---

## Detection Signal Priority Chain

Signals are evaluated in priority order. The **highest-confidence match wins**. All signals that match are collected; ties broken by priority order.

| Priority | Signal Type | Confidence | Trigger Condition |
|----------|-------------|------------|-------------------|
| 1 | `EXPLICIT` | 100 | `HERMES_DOMAIN=<name>` set in pane environment |
| 2 | `TMUX_NAME` | 90 | tmux session or window name matches `tmux_pattern` (glob) |
| 3 | `GIT_REMOTE` | 80 | `git remote get-url origin` contains a configured remote string |
| 4 | `PATH_PREFIX` | 70 | pane cwd starts with an expanded `root` path |
| 5 | `HEURISTIC` | 50 | process name or argv[0] contains domain name (last resort) |

### Detection Rules

**EXPLICIT:** Check `HERMES_DOMAIN` in pane environment via `tmux show-environment -t <pane>`.
Fallback for direct CLI detection: check the current process environment. Reading
arbitrary foreground process environments via `/proc/<pid>/environ` (Linux) or
`lsof`/platform equivalents (macOS) is not part of the implemented PR #267
surface and should be treated as a future adapter.

**TMUX_NAME:** Read `tmux display-message -p -t <pane> "#{session_name}:#{window_name}"`.
Match against each domain's `tmux_pattern` using `fnmatch`.

**GIT_REMOTE:** Run `git -C <cwd> remote get-url origin 2>/dev/null`.
Match against each domain's `remotes` list (substring or domain match).

**PATH_PREFIX:** Expand `~` in root paths. Check `cwd.startswith(expanded_root)`.
Use longest-match winner if multiple domains share a path tree.
If two `PATH_PREFIX` matches have the same depth, run `GIT_REMOTE` against the
cwd and prefer the domain whose remote matches. If both path depth and remote
evidence are identical, return an ambiguous low-confidence match instead of
silently choosing one.

**HEURISTIC:** Check process command-line for domain name substrings.
Confidence fixed at 50; used only when no higher-confidence signal is available.

---

## Domain Registry Format

File: `~/.miadi/navigator/domains.yml`

```yaml
domains:
  - name: miadi
    aliases: [main, mia]
    roots:
      - ~/src/Miadi
      - ~/work/Miadi
    remotes:
      - "github.com/jgwill/Miadi"
    env_var: "MIADI_DOMAIN"
    tmux_pattern: "miadi-*"
    direction: "east"
    relations:
      - type: synchronizes_with
        target: aureon
        rationale: "Runtime parity review"

  - name: aureon
    aliases: [aur]
    roots:
      - ~/src/aureon
    remotes:
      - "github.com/jgwill/aureon"
    tmux_pattern: "aureon-*"
```

Registry is loaded at detector init and can be reloaded via SIGHUP or config watch.

`direction` and `relations` are optional v1 fields. The detector does not need
them to compute identity, but it must preserve them for the UI surface and the
R10 relational graph.

---

## Platform And Substrate Policy

**v1 terminal substrate:** tmux only for pane enumeration and focusable terminal
state. Direct path/git detection works outside tmux, but `detect_all_panes()` is
tmux-backed.

Surveyed tools such as tmuxp, Tmuxinator, WezTerm workspaces, Kitty sessions,
Tabby profiles, Zellij, and iTerm2/tmux control mode are future substrate
adapters. They must not alter the v1 detection contract; they should translate
their panes/workspaces into the same `TerminalContext` and `DomainMatch`
models.

---

## Continuous Re-evaluation

- **Polling mode:** daemon calls `detect_all_panes()` every N seconds (default: 5)
- **inotify/fsevents mode (Phase 2):** watch `~/.miadi/navigator/domains.yml` for changes and reload
- Pane-level detection result is cached for 30 seconds; invalidated on cwd change
- Cache key: `(pane_id, cwd)` — cwd change triggers re-detection

---

## API Surface

```python
class DomainDetector:
    def detect(
        self,
        cwd: str | None = None,
        tmux_pane: str | None = None,
        env: dict | None = None,
    ) -> DomainMatch | None:
        """
        Orchestrate all detection signals. Returns highest-confidence match,
        or None if no domain is detected above threshold (default: 40).
        """

    def detect_all_panes(self) -> list[tuple[str, DomainMatch]]:
        """
        Enumerate all tmux panes and detect domain for each.
        Returns list of (pane_id, DomainMatch) tuples.
        """

    def detect_from_env(self, env: dict) -> DomainMatch | None: ...
    def detect_from_tmux(self, pane_id: str) -> DomainMatch | None: ...
    def detect_from_git_remote(self, cwd: str) -> DomainMatch | None: ...
    def detect_from_path(self, cwd: str) -> DomainMatch | None: ...
    def load_domains(self) -> list[DomainConfig]: ...
```

---

## Integration with Context Engine

The Context Engine (R2) calls `detect_all_panes()` on each polling cycle. Detection results are embedded in `TerminalContext.domain_id`. The Context Engine does not perform detection itself — it delegates entirely to `DomainDetector`.

---

## Creative Advancement Scenarios

### Scenario A — Adopting the Env Var

William adds `export HERMES_DOMAIN=miadi` to his Miadi tmux session startup. Now every pane in that session returns `EXPLICIT/100`. Other domains fall back to path/git detection. He gets maximum confidence where conventions hold and graceful degradation where they don't.

### Scenario B — Path-Only Minimal Config

William has no tmux naming convention and no env vars set. He creates `~/.miadi/navigator/domains.yml` with just the `roots` fields. `tide detect --cwd ~/src/Miadi/lib` returns `miadi (PATH_PREFIX/70)`. Enough to work with. He can improve confidence later without changing the spec.

### Scenario C — Ambiguity Resolution

Two domains share a parent path (`~/src/`). Detection uses longest-prefix-match: `~/src/Miadi/` beats `~/src/`. If both match at the same depth, GIT_REMOTE breaks the tie. The winning match is returned; no silent ambiguity.

---

## Threshold Policy

| Use case | Minimum confidence |
|----------|--------------------|
| Display in context view | >= 40 |
| `tide focus` (OBSERVER mode, list only) | >= 50 |
| `tide focus` (ACTIVE mode, tmux switch) | >= 70 |
| Auto-action without approval | >= 80 |

Below threshold, result is returned with `confidence < threshold` flag; callers decide how to surface.

---

## Regression Requirements

- Explicit env beats tmux name, git remote, and path.
- Tmux name beats git remote and path.
- Git remote breaks equal-depth path ambiguity.
- Longest path prefix wins when two roots match.
- Unknown or below-threshold panes appear as unknown in context views rather than
  disappearing.
- Optional `direction` and `relations` fields round-trip through config loading.
