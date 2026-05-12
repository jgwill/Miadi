<img src="https://r2cdn.perplexity.ai/pplx-full-logo-primary-dark%402x.png" style="height:64px;margin-right:32px"/>

# miadi-pr-267/rispecs/hermes-navigator/

Produce a review with recommendations on these specs that were written by the preparation of the jgwill/Miadi\#267 PR

Here is a spec-review with ranked recommendations across all five files.

***

## Hermes Navigator Spec Review — PR jgwill/Miadi\#267

### Overall Assessment

The spec suite is well-structured. The RISE framework is consistently applied, the phase gating is sensible, and the decision log (Q1–Q7) is unusually good for a v1 draft — most teams skip that entirely. The gaps below are fixable before implementation starts on Phase 2 without rewriting what is already solid.[^1][^2]

***

## 🔴 Blockers — Must Fix Before Phase 2

### B1 — Issue Reference Mismatch (All files)

Every spec file references `jgwill/Miadi#265`, but this PR is `#267`.  Either the specs were authored under \#265 and are being promoted into \#267, or the refs are stale. This matters because a future agent instructed to re-implement from these specs will query the wrong issue for context. Confirm which issue is the canonical home and update all `<!-- Ref: ... -->` headers.[^3][^4][^2][^5][^6]

### B2 — Daemon IPC Protocol is Unspecified (Master + Context Engine)

The Decision Log Q1 records *"CLI queries daemon socket for live state"*, but no spec defines what that socket looks like. Unix domain socket? Named pipe? Local HTTP? What is the wire format — JSON-RPC, raw JSON, protobuf? The `ContextEngine.get_context()` and `SessionStore.resume_session()` APIs are defined as Python async methods, but there is no transport spec bridging the daemon process to the CLI process. This is the most likely point of Phase 2 integration friction. A `05-daemon-ipc.spec.md` (or a protocol section in the master spec) is needed before `daemon.py` is implemented.[^2][^1]

### B3 — R6 Desktop Overlay Has No Spec (Master)

The architecture diagram shows `Universe Focus (R4/libt.)`, and R4 is listed in Phase 1, but there is no spec for how "focus activation" actually works at the window-manager level on KUbuntu or macOS.  The STATUS.md acknowledges: *"Desktop overlay UI (R6) — not specified in detail yet."*  Does `focus.activate` call `libtmux` to switch the active pane inside the terminal emulator, or does it use `wmctrl`/`xdotool` to raise the Konsole window? These are different implementations with different failure modes. Since this is gated behind `ACTIVE_CONTROLLER` mode and is safety-adjacent, it needs at minimum a paragraph in `00-` or a stub spec before any code is written for it.[^1][^2]

***

## 🟡 Significant Gaps — Fix Before Phase 2 Merges

### G1 — NDJSON Log + SQLite Cross-Reference Has No Index (Context Engine + Session Store)

`context_refs` in `NamedSession` is a `list[str]` of snapshot UUIDs.  The `/resume` flow (step 2) says: *"Load the most recent context_ref snapshot from `~/.hermes/context/log.ndjson`."* That requires a **linear scan** of an append-only NDJSON file to find a UUID. At 120 panes polling every 5 seconds, the log exceeds 1,000 entries in under 90 minutes, triggering rotation — and the UUID might be in a rotated file.  Recommend one of: (a) co-locate an indexed `context_snapshots` table in the same SQLite DB, or (b) specify that the daemon maintains an in-memory UUID→byte-offset index for the current log file and documents the fallback behavior when the snapshot has been rotated out.[^4][^3]

### G2 — `propose.list` and `propose.reject` Are Missing from Skill Manifest (Skill Contract)

Scenario C in `04-skill-contract.spec.md` describes: *"William reviews with `hnavig propose list`, approves 3 and rejects 2."*  But neither `propose.list` nor `propose.reject` appear as defined skill actions in the manifest. The `propose.approve` action is defined, yet an agent cannot discover or reject pending actions through the skill interface. This breaks the stated goal of *"any Hermes-class agent can call without knowing the implementation details."* Add both actions with their input/output/error contracts.[^6]

### G3 — Tie-Breaking Rule Missing from Detection Spec (Universe Detection)

Scenario C in `01-universe-detection.spec.md` says *"GIT_REMOTE breaks the tie"* when two universes share the same path depth.  But this resolution rule lives only in the scenario narrative, not in the Detection Rules table. An implementer reading only the Detection Rules section — which says "highest-confidence match wins, ties broken by priority order" — would not know to invoke GIT_REMOTE for PATH_PREFIX ties. Add an explicit tie-breaking rule in the Detection Rules section, and cover the edge case where both PATH_PREFIX depth and GIT_REMOTE are identical (currently unspecified).[^5]

***

## 🟠 Notable Issues — Should Fix Before Phase 3

### N1 — `lsof` macOS Fallback is Wrong (Universe Detection)

```
The EXPLICIT signal detection spec says: *"Fallback: check subprocess environment via `/proc/<pid>/environ` (Linux) or `lsof` (macOS)."*  `lsof` does not expose environment variables on macOS. The correct tool is `ps -E -p <pid>` or a `proc_pidinfo` / `libproc` call. Since you are planning a Mac migration, this will silently fail at `EXPLICIT` signal detection on macOS and fall through to lower-confidence signals. Fix before the Mac migration is in scope.[^5]
```


### N2 — `create_session` Blocks Re-Use of Archived Names (Session Store)

The schema has `name TEXT NOT NULL UNIQUE` with no scope on `status`.  The spec says `create_session` raises `ValueError` if the name already exists (active) — but an archived session with the same name also blocks creation due to the UNIQUE constraint. A user who archives `miadi-spec-sprint` and later wants to start a fresh `miadi-spec-sprint` will get an error. Either scope the UNIQUE constraint to `(name, status)` where `status = 'active'`, or explicitly document that archived sessions must be renamed before their name is reusable.[^3]

### N3 — `channel_history` Loses Temporal Information (Session Store)

`channel_history: list[str]` stores `["desktop", "telegram", "desktop"]` with no timestamps per entry.  When William runs `hnavig session list`, seeing that a session was last accessed via Telegram conveys no information about *when* that happened — `last_active` tells the time of the most recent access but not the per-channel timing. This limits session archaeology (Scenario C). Consider changing the element type to `{channel: str, timestamp: str}` or document this as an accepted limitation so it does not get implemented inconsistently.[^3]

### N4 — Rotation Policy Was Not Calibrated for 120 Panes (Context Engine)

The rotation policy triggers at 10 MB or 1,000 entries.  At 120 panes × 5-second polling, a `ContextSnapshot` with 120 `TerminalContext` objects (each carrying 20 recent commands) is generated every 5 seconds. 1,000 entries is reached in roughly 83 minutes at full pane count. The three-file rotation (`log.ndjson.1`, `.2`, `.3`) means only ~4 hours of history is retained. The spec's Scenario B assumes 30-minute lookback — that works. But the stated goal *"what was happening in Miadi 30 minutes ago?"* becomes tight against rotation windows if the pane count grows. Document the calibration assumptions explicitly or add a retention target (e.g., "retain at least 6 hours of snapshots") and let the rotation policy derive from it.[^4]

***

## 🔵 Minor / Polish

| \# | File | Issue |
| :-- | :-- | :-- |
| M1 | `01` | `signal_type` and `ProposedAction.status` are plain `str` in dataclasses but have enumerated values — type as `Literal[...]` or `Enum` to prevent silent drift by implementing agents [^5][^6] |
| M2 | `02` | Scrollback prompt-prefix heuristic has no noise-rejection spec — no filter for lines that start with `$` but are actually command output (e.g., `$HOME` in a config echo); a max-line-length or min-whitespace guard would narrow false positives [^4] |
| M3 | `04` | `propose.send` accepts `target_universe` but lists no `universe_not_found` error — an agent can queue an action targeting a non-existent universe silently [^6] |
| M4 | `04` | Action expiry (10-minute configurable) has no skill surface — no `propose.expire_info` action and no `action_expired` error code on `propose.approve`; an agent polling for its queued action has no way to distinguish "not yet approved" from "already expired" [^6] |
| M5 | `00` | `EditorCollector` API is defined in `02-context-engine.spec.md` but has no corresponding entry in the Related Specs table of the master spec — easy miss for an agent that reads only the master [^2] |

<span style="display:none">[^7][^8]</span>

<div align="center">⁂</div>

[^1]: STATUS.md

[^2]: 00-hermes-navigator-master.spec.md

[^3]: 03-session-store.spec.md

[^4]: 02-context-engine.spec.md

[^5]: 01-universe-detection.spec.md

[^6]: 04-skill-contract.spec.md

[^7]: 260117-st-rcv-8fw-praise-7ce6f-ahAGVf6QTPG06BHPnAvXYw.md

[^8]: 260117-rcv-8fw-praise-7ce6f2b1-7Wj3CHWKQnWjmp6GY_WKOA.md

