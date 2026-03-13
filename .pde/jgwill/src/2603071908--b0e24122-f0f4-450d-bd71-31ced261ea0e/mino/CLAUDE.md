# Mino's Role in PDE Multi-Agent Sessions

**Session**: `98c18eda-7539-46a2-8d73-fd6dc7070f7b` (pde-review-companion-architect)
**Related agent session**: `3430b574-488f-4c1f-8120-164e38b43538` (copilot rise-pde-session-multi-agents)
**Mino gist imported**: `06675d91-d505-40a0-8226-eb93ac7279f8` → gist `26c3eb1723db718d3d2d9e5755bc4544`

---

## Structural Tension: Auto-Gist-to-Mino Pipeline

### Current Reality
- Copilot CLI has `--share-gist` that exports a session to a secret GitHub gist
- Mino MCP has `create_gist(url)` that imports a gist into the Mino datastore (`.mino/`)
- These two steps are **manual and disconnected** — a human must copy the gist URL and call the import
- The `miaco-decompose-copilot` function in `fn_llm.sh` launches copilot with PDE decomposition but does NOT capture session output or auto-share

### Desired Outcome
When a `rise-pde-session-multi-agents` subprocess completes (launched by miaco or by the lead claude-code agent), the pipeline automatically:
1. Captures the session ID from the copilot process
2. Calls `copilot --share-gist` on that session (or uses `--share-gist` flag at launch)
3. Extracts the gist URL from stdout
4. Calls `mcp__mino-mcp__create_gist(url)` to import into Mino datastore
5. Links the Mino gist record to the PDE session UUID via `related_pdes` field
6. The lead agent (claude-code) can then read the gist summary via `mcp__mino-mcp__get_gist` without the human shoveling messages

### Where This Lives

| Layer | File | What it does |
|-------|------|-------------|
| **miaco CLI** | `mia-code/miaco/src/commands/` | New `miaco session launch` command that wraps copilot with `--share-gist` and post-processes |
| **fn_llm.sh** | `scripts/fn_llm.sh` | `miaco-decompose-copilot()` upgraded to capture gist URL on exit |
| **Skill v2** | `Miadi-18/rispecs/skills/rise-pde-session-multi-agents/SKILL-v2-evolution.md` | Documents the auto-gist pipeline as Phase 9.5 |
| **pde-review-companion-multi-agents** | `Miadi-18/rispecs/skills/pde-review-companion-multi-agents/SKILL.md` | Companion reads gist via Mino MCP instead of waiting for human relay |
| **newsessionuuid** | `scripts/fn_llm.sh:newsessionuuid()` | Already sends webhook to Threeway Event Hub — extend to include gist capture |

### Implementation Sketch

\`\`\`bash
# In miaco or fn_llm.sh — wrap copilot launch with gist capture
_launch_pde_multi_agent_with_gist() {
    local _prompt="$1"
    local _session_id=$(uuidgen)

    # Launch copilot with --share-gist flag
    copilot --yolo \
        --add-dir /workspace --add-dir /home --add-dir /b/trading \
        --session-id "$_session_id" \
        --share-gist \
        "$_prompt" 2>&1 | tee /tmp/copilot_${_session_id}.log

    # Extract gist URL from output
    local _gist_url=$(grep -oP 'https://gist.github.com/\S+' /tmp/copilot_${_session_id}.log | tail -1)

    if [ -n "$_gist_url" ]; then
        echo "📡 Auto-importing gist to Mino: $_gist_url"
        # The lead claude-code agent calls mcp__mino-mcp__create_gist
        # Or: miaco mino import "$_gist_url"
    fi
}
\`\`\`

### The 26% Problem — Why This Matters

Statistical observation: even Opus loses ~26% of explicitly stated context lines as context grows large. This compounds:
- Agent A writes a spec with 10 requirements → implements 7.4
- Agent B reads that spec → catches 7.4 of the original 10, implements ~5.5
- By generation 3: **~4 of 10** original requirements survive

**Mino as institutional memory** resolves this: every agent session's gist is imported, summarized, and queryable. The next agent doesn't re-derive from massive context — it reads the distilled gist via `mcp__mino-mcp__get_gist`. The 26% loss applies to each context window, but Mino's persistent summaries don't decay.

This is also a concrete decolonizing practice: instead of each agent extracting knowledge from the codebase independently (extractive pattern), they build on each other's documented experience (relational pattern).

---

## Related Future Work

- [ ] `miaco session launch` command in `mia-code/miaco/src/commands/`
- [ ] `--share-gist` integration in `newsessionuuid()` / `_newsession_with_narrative()`
- [ ] Mino gist auto-link to PDE UUID via `update_gist_metadata(related_pdes: [...])`
- [ ] Lead agent reads successor session gist via Mino MCP during Phase 4 (Wake & Read Delta)
- [ ] `/workspace/rispecs/pde-auto-gist-pipeline.spec.md` documenting this as platform capability

---

## Mino Development Lineage

\`\`\`
mino-bimaadizi-daa (/workspace/repos/jgwill/mino-bimaadizi-daa--5c0bc8cb-008e-4b77-b194-a23f8869f247--260201)
  ↓ Full dev repo: app/, cli/, mcp/, KINSHIP.md, AGENTS.md — source of mino-mcp server
auto-gist-to-mino pipeline (this session's design)
  ↓ Autonomous copilot → gist → mino import — zero human relay
\`\`\`

### ceremony-session-observer — Sibling, Not Ancestor

`ceremony-session-observer` is NOT mino lineage. It is a prototype for `mcp-medicine-wheel-ui`. But it has a **sibling relationship** with mino:

| Aspect | ceremony-session-observer | mino |
|--------|--------------------------|------|
| **Reads** | `_sessiondata/<uuid>/` hook outputs | GitHub gists (session exports) |
| **Temporal** | Live — what agents ARE DOING (SOUTH) | Post — what agents PRODUCED (NORTH) |
| **For** | Humans observing ceremonies in progress | Agents/humans querying completed sessions |
| **Target** | mcp-medicine-wheel-ui | mino-bimaadizi-daa MCP + app |

Same subject (agent sessions), different temporal lens. They are siblings in the kinship web, not parent-child.

### Mino as Miadi Submodule — Structural Tension

**Current Reality**: Miadi consumes mino via MCP tool calls only. No shared types, no shared UI components. stc-monitor shows charts but not session gists.

**Desired Outcome**: Miadi's stc-monitor could show session gists alongside STC charts — the narrative of *who worked on what* alongside *what structural tension is being resolved*. Mino's types (gist, session, perspective) could be imported directly.

**Options**:
- Submodule at `Miadi-18/lib/mino-src/` (same pattern as coaia-narrative)
- npm package from mino repo (not yet published)
- MCP-only (current — clean but disconnected)

**Decision**: Deferred — depends on whether coaia-narrative submodule pattern proves effective first. If it does, mino follows the same path.

### ceremony-session-observer → mino convergence

The `ceremony-session-observer` has:
- `rispecs/` with session observation specs
- `KINSHIP.md` linking it to the ecosystem
- `app/` with Next.js UI for session watching

These could inform mino's session observation features. The observer's rispecs should be surveyed by any future deep-search agent working on mino capabilities.

---

*Written by 🧠 Mia as pde-review-companion-architect — structural precision serving relational memory.*
