# Hermes Navigator — Status
<!-- Ref: jgwill/Miadi#265 -->

**Issue:** [jgwill/Miadi#265](https://github.com/jgwill/Miadi/issues/265)  
**Branch:** `copilot/develop-multiverse-context-management-hermes-nav-v1`  
**Last Updated:** 2025-01-16  

---

## Current Phase: Phase 1 — R1 + R4 (Universe Detection + Terminal Focus)

Phase 1 goal: William can run `hnavig detect` and `hnavig focus <universe>` today.

---

## Component Status

| Component | Requirement | File | Status |
|-----------|-------------|------|--------|
| Models | All | `hermes_navigator/models.py` | ✅ Scaffolded |
| Config | All | `hermes_navigator/config.py` | ✅ Scaffolded |
| Universe Detector | R1 | `hermes_navigator/universe_detector.py` | ✅ Scaffolded |
| Universe Focus | R4 | `hermes_navigator/focus.py` | ✅ Scaffolded |
| Context Engine | R2 | `hermes_navigator/context_engine.py` | ✅ Scaffolded |
| Session Store | R7 | `hermes_navigator/session_store.py` | ✅ Scaffolded |
| Approval Queue | R5 | `hermes_navigator/approval_queue.py` | ✅ Scaffolded |
| Daemon | — | `hermes_navigator/daemon.py` | ✅ Scaffolded |
| CLI | All | `hermes_navigator/cli.py` | ✅ Scaffolded |
| Skill Manifest | R8 | `skills/navigator.skill.yml` | ✅ Written |
| Example Config | — | `examples/universes.yml` | ✅ Written |
| pyproject.toml | — | `pyproject.toml` | ✅ Written |
| README | — | `README.md` | ✅ Written |

### Spec Status

| Spec | File | Status |
|------|------|--------|
| Master Spec | `rispecs/hermes-navigator/00-hermes-navigator-master.spec.md` | ✅ Draft |
| Universe Detection | `rispecs/hermes-navigator/01-universe-detection.spec.md` | ✅ Draft |
| Context Engine | `rispecs/hermes-navigator/02-context-engine.spec.md` | ✅ Draft |
| Session Store | `rispecs/hermes-navigator/03-session-store.spec.md` | ✅ Draft |
| Skill Contract | `rispecs/hermes-navigator/04-skill-contract.spec.md` | ✅ Draft |

---

## Decision Log (Q1–Q7 Initial Positions)

| # | Question | Decision | Status |
|---|----------|----------|--------|
| Q1 | Single binary or daemon+CLI? | **Daemon + thin CLI client** — CLI queries daemon socket for live state | Decided |
| Q2 | Universe config format? | **Flat YAML at `~/.hermes/universes.yml`** | Decided |
| Q3 | Session storage backend? | **SQLite v1** at `~/.hermes/sessions.db`, Redis option in v2 | Decided |
| Q4 | Observer vs active-controller mode? | **Config flag** stored in `~/.hermes/config.yml`, toggled via `hnavig mode` | Decided |
| Q5 | Telegram integration timing? | **Phase 3** — after core R1+R4+R2+R5 are stable | Decided |
| Q6 | Browser context collection? | **Deferred** — terminal data is higher value and less fragile | Decided |
| Q7 | Confidence threshold for action? | **≥70** for display actions, **≥80** for auto-actions without approval | Decided |

---

## Phase 1 Exit Criteria

- [ ] `pip install -e runtime/hermes-navigator` succeeds
- [ ] `hnavig detect --cwd ~/src/Miadi` returns a universe match
- [ ] `hnavig focus miadi` in OBSERVER mode prints terminal list (or "no tmux" graceful message)
- [ ] `~/.hermes/universes.yml` is the single config source
- [ ] `hnavig context` reads from `~/.hermes/context/latest.json`

---

## Next Actions for Local Agents

1. **Install and smoke-test Phase 1:**
   ```bash
   cd runtime/hermes-navigator
   pip install -e .
   hnavig --help
   hnavig detect --cwd ~/src/Miadi
   ```

2. **Create `~/.hermes/universes.yml`** using `examples/universes.yml` as template

3. **Verify universe detection:** Run against real working directories and tmux panes

4. **Phase 2 kickoff:** Implement `context_engine.py` `start_continuous()`, wire daemon

5. **Reference issue #265** in all commits related to this work

---

## Known Gaps / Future Work

- `BrowserCollector` intentionally deferred — no spec decision yet on approach
- Telegram bridge (`telegram_bridge.py`) is Phase 3, not scaffolded
- `EditorCollector` is Phase 2 — API defined in spec, not implemented
- `inotify`/`fsevents` config reload (Phase 2 improvement over polling)
- Redis session backend (v2 upgrade path)
- Desktop overlay UI (R6) — not specified in detail yet; Telegram is Phase 3 substitute
