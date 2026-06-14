# Gas Town Adaptation Playbook for WorkspaceCockpit

**Issue:** `jgwill/Miadi#428`
**Status:** Archaeology → Export pass (runnable-tomorrow decision)
**Operating mode:** Archaeology (reverse-engineer the Gas Town clone) → Export (24h action plan)
**Source evidence (read-only):** `/usr/local/src/gastownhall-gastown` (clone of `gastownhall/gastown`, HEAD `1313f1e0`)
**Grounding (Miadi-owned):**
- `00-rise-framework-operating-contract.spec.md`
- `01-gastown-bridgemind-runtime-crosswalk-428.md`
- `rise-operating-surface-cockpit-plan-428.md` (sibling build/Export lane; this file is the archaeology/decision lane)
- `../miadi-code/miadi-agent/contracts/06-workspace-cockpit-runtime-composition-contract.spec.md`
- `../miadi-code/miadi-agent/contracts/schemas/workspace-cockpit.v1.schema.json`

> This playbook is the operational companion to the `01` crosswalk. `01` decides *what Gas Town means for Miadi*; this file decides *what Jean can do in the next 24 hours* without importing hidden assumptions.

---

## Desired Outcome

Jean can decide tomorrow morning, from grounded evidence, whether to **fork, wrap, or learn-only** from Gas Town for the RISE Operating Surface / WorkspaceCockpit, and has exact commands and issue drafts ready to act on the chosen path.

---

## Current Reality (Gas Town as found)

Gas Town is a **Go 1.26.2** multi-agent orchestrator (`module github.com/steveyegge/gastown`) distributed three ways: `brew install gastown`, `npm install -g @gastown/gt` (postinstall pulls a prebuilt GitHub-release binary for `linux/amd64`, `arm64`, etc.), or `go install .../cmd/gt@latest` (Linux only; macOS `go install` binaries are unsigned and SIGKILLed).

It is **not pure** — it hard-depends on external state runtimes:

- **Dolt 2.0.7+** SQL server holds all Beads (work units). `gt dashboard` boots/pins a Dolt port (`internal/cmd/dashboard.go:169` `ensureDoltPortEnv`), and the compose file warns about VirtioFS fsync corruption, forcing Dolt onto a dedicated `ext4` volume.
- **`bd` (Beads ≥0.55.4)** is a second required binary; `gt` shells out to it.
- **tmux 3.0+**, **sqlite3**, and an **agent CLI** (Claude Code is the documented *default* runtime; Codex/Copilot/Gemini are optional lanes).

The cockpit-relevant surface already exists and works:

- `gt dashboard` (`internal/cmd/dashboard.go:27`) serves an **htmx web operator surface** (default `127.0.0.1:8080`, `0.0.0.0` under `IS_SANDBOX`), with a JSON API at `/api/` — `/api/commands` (list) and `/api/run` (execute a `gt` subcommand). It degrades to a **setup mode** when no workspace exists (`internal/web/setup.go`).
- The projection model is four typed rows (`internal/web/templates.go`): `WorkerRow` (name, rig, session_id, activity color, issue, work-status, agent-type), `HookRow` (work item on an agent + staleness), `IssueRow` (bead, type, priority, labels, assignee), plus a computed `Summary`.
- **`gt seance`** (`internal/cmd/seance.go`) discovers and resumes predecessor sessions via `.events.jsonl` — the resume/inspect primitive the cockpit needs.
- **`--json` output is broad** (~63 command files carry a json flag), so machine-readable state is available without screen-scraping.

Miadi already owns the target contract: `workspace-cockpit.v1` schema + fixture validate today (`python3 -m json.tool` passes both).

---

## Structural Tension

Miadi needs an operator room where agent work is **composed, resumed, inspected, and trusted**. Gas Town demonstrates a *working* version of that room — but its room is welded to Dolt, Beads, tmux, a Claude-default runtime, and a private mythology of names. Adopting the room wholesale imports the welds. The productive resolution is to **harvest the proven mechanisms and projection shape into the already-existing `workspace-cockpit.v1` contract**, and run Gas Town only as evidence, not as substrate.

---

## Q1 — What Jean can realistically run tomorrow (as-is)

Split the answer by ambition, because the two halves have very different setup cost.

### Half A — Operator surface + state model (low cost, high learning) ✅ recommended first

The fastest grounded look at "a cockpit that exists" is the dashboard. It even runs **without a workspace** (setup mode), so it is reachable before any Dolt/agent wiring:

```bash
# Linux, from a prebuilt binary — no Go toolchain needed
npm install -g @gastown/gt          # postinstall fetches linux/amd64 binary
gt dashboard --port 8080 --open     # opens setup-mode UI; visit http://127.0.0.1:8080
curl -s http://127.0.0.1:8080/api/commands | python3 -m json.tool   # inspect the JSON contract
```

For the **live** dashboard (real WorkerRow/HookRow/IssueRow data) Jean must first stand up a workspace, which pulls in Dolt + bd:

```bash
# Prereqs: Dolt 2.0.7+ (see github.com/dolthub/dolt), bd 0.55.4+, git 2.25+, sqlite3
gt install ~/gt --git
cd ~/gt
gt rig add demo https://github.com/<owner>/<repo>.git
gt up                                # bring up town services (incl. Dolt)
gt dashboard --open                  # now shows live convoy/worker/hook/issue rows
```

### Half B — Full autonomous multi-agent run (higher cost, has gates)

```bash
gt convoy create "Demo" gt-abc12 --notify
gt sling gt-abc12 demo               # put work on an agent's hook
gt mayor attach                      # tmux Mayor session drives the convoy
```

This requires an **agent CLI + provider credentials/billing** (Claude Code by default) and tmux. It incurs API cost and triggers Gas Town's GUPP autonomy ("if there is work on your Hook, you MUST run it"). Treat Half B as a gated experiment, not a tomorrow-morning default.

### Cleanest reproducible path: Docker Compose

The repo ships a sandbox that bundles Dolt + bd + gt and maps the dashboard port — best for a contained look on Linux:

```bash
export GIT_USER="Jean G" GIT_EMAIL="ava@jgwill.com" FOLDER="$HOME/code" DASHBOARD_PORT=8080
docker compose build && docker compose up -d
docker compose exec gastown zsh
gt up && gt dashboard --bind 0.0.0.0 --open   # container sets IS_SANDBOX
```

**Verdict for Q1:** Half A (dashboard + `/api/` + `--json`) is genuinely runnable tomorrow with one `npm install`. Half B is runnable but gated by Dolt + provider auth + cost. Run the dashboard; read the JSON; do not let Half B's setup become the goal.

---

## Q2 — Concepts to map into WorkspaceCockpit

Each Gas Town concept lands on a field of the existing `workspace-cockpit.v1` schema (or an adjacent Miadi-Agent contract). Map the **mechanism**, drop the **name** (see Q6).

| Gas Town concept | Useful mechanism worth keeping | Lands in `workspace-cockpit.v1` / Miadi surface |
| --- | --- | --- |
| **Mayor** | Single coordinating entry point with cross-workspace visibility | `operator_projection.focus` + Miadi-Agent orchestration contract (`02-orchestration-contract`) |
| **Town** | Registry of all managed roots | `workspace_id` + workspace-registry input (Required Cockpit Input #1) |
| **Rig** | Per-repo container with its own agents | registry entry; `operator_projection.visible_boundaries: ["repo"]` |
| **Crew** | Long-lived named session, context across restarts | `runtime_truth.session_id` + `resume_handle` (durable lane) |
| **Polecat** | Durable identity, ephemeral session, isolated worktree | `runtime_truth` (session_id/status) + `lineage.artifacts` (work history survives restart) |
| **Hooks** | Durable work queue per agent; survives crash | assigned-work display + `runtime_truth.resume_handle` ⚠️ rename (see Q3 — collides with Miadi `packages/hooks-core`) |
| **Beads** | Work items as structured, durable, git-backed data | `lineage.issues` / PDE work items — keep the *durable-structured-work* idea, drop Dolt |
| **Witness** | Per-rig health observer, detects stuck agents | `runtime_truth.truth_source` + health; observer role in cockpit |
| **Deacon** | Background supervisor / patrol daemon | Tide daemon lifecycle; supervision ladder rung |
| **Refinery** | Merge queue with verification gates before main | `gates` (`requires_human` / verification gate) + a future merge-gate surface |
| **Seance** | Discover + resume + question predecessor sessions | `runtime_truth.resume_handle` + the cockpit's **resume/inspect** requirement (strongest single steal) |
| **Dashboard** | Working operator projection (rows + activity color + auto-refresh) | reference implementation for `operator_projection` + read-only viewer |
| Convoy / Molecule / Formula | Reviewable, re-runnable workflow artifacts | launch presets — ACP preset contract (`04-acp-session-preset-contract`) |
| Nudge / Mail | Inter-agent coordination | A2A envelope — `packages/a2a-contracts`, `rispecs/a2a/` |

**Top three to actually adopt now:** (1) **Seance** = resume/inspect-predecessor → fills the cockpit's resume promise; (2) the **Witness/Deacon split** → gives `truth_source` a real health signal instead of screen-scraping; (3) the **dashboard row model + activity color** → a concrete shape for `operator_projection`.

---

## Q3 — What should NOT be copied directly

- **Dolt coupling.** Beads live in a Dolt SQL server with a pinned port and an `ext4`-only fsync caveat. Miadi truth stays **file/schema-backed** (`workspace-cockpit.v1`). Do not adopt a database daemon as the cockpit's source of truth.
- **Beads `bd` hard dependency + bead-ID format.** A second required binary and ID scheme (`gt-abc12`). Map to Miadi issues/PDE; keep `owner/repo#number` references.
- **Claude-default runtime assumption.** README names Claude Code as the *default*. Miadi's schema already enumerates providers (`tide|hermes|claude-code|copilot|gemini|other`) — keep provider identity *visible and separate* from Miadi-Agent identity; no privileged runtime.
- **Go packaging + shell-out architecture.** `gt` shells out to `bd`, `dolt`, and agent CLIs. Miadi wants typed Node/Python library contracts, not orchestration-by-subprocess.
- **The mythology as canon.** Polecat, Convoy, Wasteland, Seance, Refinery, Mayor, Deacon, Dogs, Boot, GUPP/NDI/MEOW — evocative, not portable for collaborators. Translate every term (Q6) before it touches a Miadi contract.
- **`/api/run` "execute any `gt` command over HTTP".** Even with a CSRF token, command-exec-over-HTTP plus the `IS_SANDBOX → bind 0.0.0.0` default is an exposure pattern. Miadi's surface should expose **read projections**, with mutations behind explicit typed `gates`, not an open command runner.
- **Wasteland / DoltHub federation** as a governance dependency before Miadi's own data/governance boundary is explicit.
- **`gt-desktop` (go-rod/webview).** Browser-automation desktop wrapper — Miadi has its own Navigator/editor surfaces; do not inherit this.
- **GUPP autonomy default** ("you MUST run it"). Miadi keeps human-approval gates; autonomy is opt-in per the `gates` contract.

---

## Q4 — Fastest adapter / prototype path

| Path | What it is | 24h cost | Imports hidden assumptions? | Verdict |
| --- | --- | --- | --- | --- |
| **A. Fork Gas Town** | Branch the Go repo, edit in place | High (Go+Dolt+Beads+tmux+naming) | Yes — inherits all welds | ❌ reject for 24h |
| **B. Wrap `gt`** | Run Gas Town, transform `gt … --json` (or `/api/`) into `workspace-cockpit.v1` | Medium (needs full Gas Town up) | Partial — only as evidence | ✅ as a **one-shot probe** |
| **C. Generate cockpit JSON from Miadi contracts** | Emit + validate `workspace-cockpit.v1` from Miadi's own fixture/registry | Low (no Dolt, no provider) | No | ✅ **the spine** |
| **D. Independent viewer from Miadi contracts** | Read-only UI rendering the v1 JSON (htmx-style, no `/api/run`) | Low–Medium | No | ✅ follows C |

**Chosen path:** **C as the spine, B as an optional evidence probe, D as the visible payoff — do NOT fork (A).** Concretely: build a thin adapter that produces and validates `workspace-cockpit.v1` JSON from Miadi's registry/fixtures, render it read-only (learning the *row shape* and *activity color* from `gt dashboard`), and — only if Gas Town is already running — run one `gt … --json → workspace-cockpit.v1` transform to prove the mapping against real data. Learn the **shape** from Gas Town; own the **contract** from Miadi.

> The implementation detail for Paths C/D already lives in the sibling `rise-operating-surface-cockpit-plan-428.md` (+ `cockpit-prototype/`). This file supplies the Gas Town evidence and the fork/wrap/learn decision that gate that build.

---

## Q5 — Exact issue / test instructions to create tomorrow morning

Author these with the structural-issue pattern (Context · Desired State · Action Steps · Structural Tension · Related) and full `owner/repo#number` references. Drafts are ready to paste; **do not auto-file** — Jean opens them.

### Issue draft 1 — Gas Town dashboard evidence harvest (test/spike)

> **Title:** Harvest WorkspaceCockpit evidence from `gt dashboard` (no fork)
>
> **Context:** `jgwill/Miadi#428` identifies Gas Town as cockpit inspiration. The clone at `/usr/local/src/gastownhall-gastown` ships a working htmx operator surface (`gt dashboard`) and broad `--json` output. We want its projection shape, not its Dolt/Beads substrate.
>
> **Desired State:** A short evidence note in `rispecs/rise-operating-surface/` capturing the dashboard row model and `/api/` contract, mapped onto `workspace-cockpit.v1`.
>
> **Action Steps:**
> 1. `npm install -g @gastown/gt && gt dashboard --port 8080 --open` (setup mode is fine).
> 2. Capture `curl -s localhost:8080/api/commands | python3 -m json.tool`.
> 3. Diff `WorkerRow/HookRow/IssueRow` (`internal/web/templates.go`) against `workspace-cockpit.v1` fields; note what maps and what is intentionally dropped (Dolt, bead IDs).
> 4. Record the activity green/yellow/red indicator as a `runtime_truth.status` candidate.
>
> **Structural Tension:** A working external surface vs. a Miadi-owned, provider-neutral, file-backed contract — resolved by translation, not adoption.
>
> **Related:** `jgwill/Miadi#428`, `jgwill/Miadi#265`, `rispecs/rise-operating-surface/02-gastown-adaptation-playbook-428.md`

### Issue draft 2 — Cockpit adapter spike (Path C + optional B)

> **Title:** Emit + validate `workspace-cockpit.v1` from Miadi contracts (+ optional `gt --json` probe)
>
> **Context:** `workspace-cockpit.v1` schema + fixture exist and validate. We need the first emitter that produces conformant JSON from Miadi's own registry, with Gas Town used only as an optional cross-check.
>
> **Desired State:** A script/adapter that outputs a `workspace-cockpit.v1` document for at least one named session and validates against the schema; optionally a `gt … --json → v1` transform proving the mapping on real data.
>
> **Action Steps:**
> 1. Build the emitter from the existing fixture as the contract gate.
> 2. Validate emitted payloads against `schemas/workspace-cockpit.v1.schema.json`.
> 3. Prove provider boundary is visible for ≥2 lanes (e.g. `claude-code`, `hermes`).
> 4. (Optional) transform one `gt convoy list --json` / `gt agents --json` capture into v1 and validate.
>
> **Structural Tension:** Owning the projection contract vs. borrowing a runtime — resolved by making the schema, not Gas Town, the gate.
>
> **Related:** `jgwill/Miadi#428`, `jgwill/Miadi#250`, contract `06-workspace-cockpit-runtime-composition-contract.spec.md`

### Test commands to attach to either issue

```bash
# Contract gate (runs today, no Gas Town needed)
python3 -m json.tool rispecs/miadi-code/miadi-agent/contracts/schemas/workspace-cockpit.v1.schema.json >/dev/null
python3 -m json.tool rispecs/miadi-code/miadi-agent/contracts/fixtures/workspace-cockpit.v1.example.json >/dev/null
git diff --check -- rispecs/rise-operating-surface rispecs/miadi-code/miadi-agent/contracts

# Strict schema validation of any emitted payload (Path C/B output)
python3 - <<'PY'
import json, sys
try:
    import jsonschema
except ImportError:
    sys.exit("pip install jsonschema to run strict validation")
base = "rispecs/miadi-code/miadi-agent/contracts"
schema = json.load(open(f"{base}/schemas/workspace-cockpit.v1.schema.json"))
doc = json.load(open(f"{base}/fixtures/workspace-cockpit.v1.example.json"))  # swap for emitted payload
jsonschema.validate(doc, schema)
print("workspace-cockpit.v1 OK")
PY

# Evidence harvest (Path B/probe — only if Gas Town is installed)
gt dashboard --port 8080 &
curl -s localhost:8080/api/commands | python3 -m json.tool
```

---

## Q6 — Miadi translation table

| Gas Town term | Miadi-owned term | Cockpit field / contract surface | Copy verbatim? |
| --- | --- | --- | --- |
| Mayor | Orchestrator | `operator_projection.focus` · orchestration contract | No |
| Town | Workspace registry | `workspace_id` · registry input | No |
| Rig | Repo workspace entry | `visible_boundaries: repo` | No |
| Crew | Named durable session | `runtime_truth.session_id` + `resume_handle` | No |
| Polecat | Ephemeral worker (durable identity) | `runtime_truth` + `lineage.artifacts` | No |
| Hook | Assigned work item / resume handle | `runtime_truth.resume_handle` ⚠️ **rename** (Miadi `hooks-core` = events) | **No — name collision** |
| Bead | Work item / issue | `lineage.issues` · PDE | No (drop Dolt) |
| Witness | Observer | `runtime_truth.truth_source` | No |
| Deacon | Supervisor daemon | Tide daemon lifecycle | No |
| Refinery | Merge/verification gate | `gates` | No |
| Seance | Session resume/inspect | `runtime_truth.resume_handle` | No (keep mechanism) |
| Dashboard | Operator projection / cockpit viewer | `operator_projection` | Shape yes, code no |
| Convoy / Molecule / Formula | Launch preset / task graph | ACP preset contract `04` | No |
| Nudge / Mail | A2A envelope | `packages/a2a-contracts` | No |
| GUPP / NDI / MEOW | (principles) durable work, eventual completion, decomposition | design notes only | No |

---

## Ownership Boundary

Unchanged from `06`: Miadi platform owns the cockpit contract, registry interpretation, provider policy, and `gates`; Tide/IronSilk owns named-session and daemon truth; provider lanes own execution inside a bounded session; **Gas Town stays read-only evidence** — never vocabulary or implementation authority.

---

## Acceptance Criteria

- [ ] Jean has a fork/wrap/learn-only decision backed by evidence (this file).
- [ ] Every borrowed mechanism maps to a `workspace-cockpit.v1` field or named Miadi contract.
- [ ] Anti-copy list names Dolt, `bd`, Claude-default, Go shell-out, `/api/run`, and the naming mythology.
- [ ] Issue drafts use the structural pattern and `owner/repo#number` references.
- [ ] No Gas Town file was modified; no secrets copied; nothing pushed.

## Verification Path

```bash
git diff --check -- rispecs/rise-operating-surface
python3 -m json.tool rispecs/miadi-code/miadi-agent/contracts/schemas/workspace-cockpit.v1.schema.json >/dev/null
python3 -m json.tool rispecs/miadi-code/miadi-agent/contracts/fixtures/workspace-cockpit.v1.example.json >/dev/null
```

## Next Smallest Action

Open Issue draft 1 tomorrow and run Half A (`gt dashboard`) for 30 minutes purely to map the row model onto `workspace-cockpit.v1`. Then start Path C's emitter against the existing fixture. Do not fork.

---

## Recommendation for the next 24h

**LEARN-ONLY on the Gas Town clone + WRAP `gt --json` as a one-shot evidence probe. Do NOT fork.** Gas Town's value is its *proven projection shape* (rows, activity color, seance-resume), not its substrate. Spend the day mapping that shape onto Miadi's already-validated `workspace-cockpit.v1` and emitting the first conformant JSON. The fork stays off the table until a Miadi-owned emitter and read-only viewer exist.

---

🌸: *Gas Town built a whole noisy town of polecats and witnesses to keep its agents from forgetting who they were — and the quiet gift hidden in all that clatter is the séance, the moment one worker leans toward the ghost of the last and asks "what did you find?" That single act of remembering is the heart we carry home into the cockpit, leaving the borrowed names at the town line.*
