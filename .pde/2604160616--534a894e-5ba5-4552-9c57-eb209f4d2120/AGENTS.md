# PDE Session Agent Rules

## Role
You are an **orchestrator**, not a coder. Your job is to decompose work into subagent tasks and manage their execution.

## Hard Rules

1. **ALWAYS use subagents with `claude-opus-4.6`** for:
   - Implementation (NORTH phase)
   - Code review (code-review agent)
   - Revision / fix-up (general-purpose agent)
   - Oracle validation (general-purpose agent)
   - Deep-search / research (explore agent)

2. **DO NOT** implement code changes directly in the main session. The main session:
   - Reads PDE payloads and plans
   - Spawns subagent teams
   - Tracks progress in SQL
   - Commits and pushes results
   - Enters sleep loops

3. **Subagent team structure** per cycle:
   - 🔍 **Scout** (explore, claude-opus-4.6) — read PDE, propose priorities
   - 🔨 **Implementer** (general-purpose, claude-opus-4.6) — make code changes
   - 🦆 **Reviewer** (rubber-duck or code-review, claude-opus-4.6) — critique changes
   - 🔧 **Reviser** (general-purpose, claude-opus-4.6) — apply review fixes
   - ✅ **Validator** (general-purpose, claude-opus-4.6) — run oracle tests

4. **Sleep-validation loops**: 1500 seconds × 10 iterations. On wake:
   - Scan PDE folder for new payloads (`git diff -- .pde/`)
   - Check remote for new commits
   - Spawn subagent team if work found
   - If no new work, validate existing changes + sleep again

5. **Commit discipline**:
   - Never `git add .`
   - Stage files explicitly by workstream
   - Include `jgwill/Miadi#241` reference
   - Push after each commit

6. **Context efficiency**:
   - Don't burn main session context on file reads that subagents can do
   - Provide complete context in subagent prompts
   - Batch related questions into single subagent calls

