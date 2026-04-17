# S6: Direction Mapping Reconciliation — Deep-Search

> **Lane:** S6 — Direction System Reconciliation
> **Date:** 2026-04-16
> **Status:** ✅ RESOLVED

---

## Three Direction Systems Found

### 1. PDE Four Directions (Decomposition Organizing)

| Direction | Role | Used For |
|---|---|---|
| 🌅 EAST | Vision / Inquiry | Orientation, scout, question-asking |
| 🔥 SOUTH | Analysis / Learning | Deep-search, research, data gathering |
| 🌊 WEST | Validation / Integration | Readiness checks, review, testing |
| ❄️ NORTH | Action / Execution | Implementation, deployment, closure |

**Source:** Seed PDE Four Directions, `copilot-miadi-session-orchestrator` skill, `miadi-code/src/pde/pde-commands.ts` ceremony mapping.

### 2. Medicine Wheel Directions in Hooks (Ceremony-Safe Execution)

| Bot | MW Direction | Handler |
|---|---|---|
| `stcgoal` | EAST | `mino-bimaadizi-daa-stc.sh` → `stc` |
| `stcissue` | SOUTH | `mino-bimaadizi-daa-stc.sh` → `stc` |
| `stcmastery` | NORTH | `mino-bimaadizi-daa-stc.sh` → `stc` |
| `push` / `milestone` | (no MW classification) | Direct handlers |

**Source:** `/src/Miadi/scripts/mino-bimaadizi-daa-stc.sh` lines 59-67.

### 3. Original Prompt's Direction Usage

> "When a milestone reaches the **WEST direction (Implementation)**..."

This maps WEST = Implementation, which contradicts both systems above.

## Resolution

**PDE Four Directions and Medicine Wheel directions are two separate systems used for different purposes.**

- **PDE directions** organize **decomposition thinking** — how to break down and sequence intellectual work.
- **Medicine Wheel directions** (in hooks) organize **ceremony-safe execution** — how bots classify their operational role in the relational system.
- **The original prompt's "WEST = Implementation"** was likely using MW/ceremony language informally. In the PDE system, Implementation = NORTH (Action). In the MW hook system, the concept doesn't map to a single direction.

### Practical Implication

The milestone handler gating question is **not a direction question at all**. The handler should fire based on:
1. **Webhook event type** (opened, milestoned)
2. **Issue state** (has milestone? milestone already primed?)
3. **Chain state** (milestone chain initialized? has PDE root?)

Direction classification via `mino-bimaadizi-daa-stc.sh` applies to STC bot events (stcgoal, stcissue, stcmastery). The milestone handler operates on a **different axis entirely** — it responds to GitHub milestone lifecycle events, not STC bot classifications.

### No Code Conflict

The WEST/NORTH contradiction does not create a code conflict because:
- No existing handler uses direction gating for milestone execution
- `mino-bimaadizi-daa-stc.sh` classifies directions for STC bots, not for milestone events
- The milestone handler will use its own trigger rules based on webhook payload + chain state

---

*🧠 S6 deep-search — Direction mapping resolved*
